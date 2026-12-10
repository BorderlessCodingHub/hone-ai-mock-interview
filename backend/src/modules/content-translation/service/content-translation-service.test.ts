import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  CachedContentTranslation,
  ContentTranslationEntry,
  ContentTranslationKey,
  IContentTranslationCache,
} from "@/modules/content-translation/protocols/content-translation-cache";
import type {
  IContentTranslator,
  TranslationSegment,
} from "@/modules/content-translation/protocols/content-translator";
import type { TranslatableContent } from "@/modules/content-translation/types/translatable-content";
import type { InterviewLocale } from "@/shared";

import {
  ContentTranslationService,
  hashTranslatableFields,
} from "./content-translation-service";

/** In-memory cache keyed like the database unique constraint. */
class FakeCache implements IContentTranslationCache {
  rows = new Map<
    string,
    CachedContentTranslation & { locale: InterviewLocale }
  >();
  findMany = vi.fn(
    async (locale: InterviewLocale, keys: ContentTranslationKey[]) =>
      keys.flatMap((key) => {
        const row = this.rows.get(this.key(locale, key));
        return row ? [row] : [];
      }),
  );
  saveMany = vi.fn(
    async (locale: InterviewLocale, entries: ContentTranslationEntry[]) => {
      for (const entry of entries) {
        this.rows.set(this.key(locale, entry), { ...entry, locale });
      }
    },
  );

  seed(locale: InterviewLocale, row: CachedContentTranslation): void {
    this.rows.set(this.key(locale, row), { ...row, locale });
  }

  private key(locale: InterviewLocale, key: ContentTranslationKey): string {
    return `${locale}:${key.entityType}:${key.entityId}`;
  }
}

/** Translates by prefixing the target locale, e.g. "pt:rate limiting". */
class FakeTranslator implements IContentTranslator {
  translate = vi.fn(
    async (segments: TranslationSegment[], targetLocale: InterviewLocale) =>
      new Map(
        segments.map((segment) => [
          segment.id,
          `${targetLocale}:${segment.text}`,
        ]),
      ),
  );
}

type ItemFields = { topic: string; angle: string; description: string };

function reviewItem(
  id: string,
  sourceLocale: InterviewLocale | null,
  overrides: Partial<ItemFields> = {},
): TranslatableContent<ItemFields> {
  return {
    entityType: "review_item",
    entityId: id,
    sourceLocale,
    fields: {
      topic: "ai feedback",
      angle: "evaluating usefulness",
      description: "Practice explaining **how** you measure usefulness.",
      ...overrides,
    },
    kinds: { topic: "label", angle: "label" },
  };
}

function translated(fields: ItemFields, locale: InterviewLocale): ItemFields {
  return {
    topic: `${locale}:${fields.topic}`,
    angle: `${locale}:${fields.angle}`,
    description: `${locale}:${fields.description}`,
  };
}

describe("ContentTranslationService", () => {
  let cache: FakeCache;
  let translator: FakeTranslator;
  let service: ContentTranslationService;

  beforeEach(() => {
    cache = new FakeCache();
    translator = new FakeTranslator();
    service = new ContentTranslationService(cache, translator, {
      requestBudgetMs: 1_000,
    });
  });

  it("returns the original fields when no locale was requested", async () => {
    const item = reviewItem("a", "en");

    const [result] = await service.localize(null, [item]);

    expect(result).toEqual(item.fields);
    expect(cache.findMany).not.toHaveBeenCalled();
    expect(translator.translate).not.toHaveBeenCalled();
  });

  it("passes content through when it is already in the requested locale", async () => {
    const item = reviewItem("a", "pt");

    const [result] = await service.localize("pt", [item]);

    expect(result).toEqual(item.fields);
    expect(cache.findMany).not.toHaveBeenCalled();
    expect(translator.translate).not.toHaveBeenCalled();
  });

  it("serves a cache hit without calling the translator", async () => {
    const item = reviewItem("a", "en");
    const cachedFields = {
      topic: "feedback de ia",
      angle: "avaliando utilidade",
      description: "Pratique explicar **como** você mede utilidade.",
    };
    cache.seed("pt", {
      entityType: "review_item",
      entityId: "a",
      sourceHash: hashTranslatableFields(item.fields),
      payload: cachedFields,
    });

    const [result] = await service.localize("pt", [item]);

    expect(result).toEqual(cachedFields);
    expect(translator.translate).not.toHaveBeenCalled();
    expect(cache.saveMany).not.toHaveBeenCalled();
  });

  it("translates a cache miss in one call and stores it", async () => {
    const item = reviewItem("a", "en");

    const [result] = await service.localize("pt", [item]);

    expect(result).toEqual(translated(item.fields, "pt"));
    expect(translator.translate).toHaveBeenCalledTimes(1);
    const [segments, locale] = translator.translate.mock.calls[0]!;
    expect(locale).toBe("pt");
    expect(segments.map((segment) => segment.kind)).toEqual([
      "label",
      "label",
      "text",
    ]);
    expect(cache.saveMany).toHaveBeenCalledWith("pt", [
      {
        entityType: "review_item",
        entityId: "a",
        sourceHash: hashTranslatableFields(item.fields),
        payload: translated(item.fields, "pt"),
      },
    ]);
  });

  it("translates only the misses when part of the page is cached", async () => {
    const cachedItem = reviewItem("cached", "en");
    const missingItem = reviewItem("missing", "en", { topic: "idempotency" });
    const samLocaleItem = reviewItem("same", "pt", { topic: "cache" });
    cache.seed("pt", {
      entityType: "review_item",
      entityId: "cached",
      sourceHash: hashTranslatableFields(cachedItem.fields),
      payload: translated(cachedItem.fields, "pt"),
    });

    const results = await service.localize("pt", [
      cachedItem,
      missingItem,
      samLocaleItem,
    ]);

    expect(results).toEqual([
      translated(cachedItem.fields, "pt"),
      translated(missingItem.fields, "pt"),
      samLocaleItem.fields,
    ]);
    expect(cache.findMany).toHaveBeenCalledTimes(1);
    expect(cache.findMany).toHaveBeenCalledWith("pt", [
      { entityType: "review_item", entityId: "cached" },
      { entityType: "review_item", entityId: "missing" },
    ]);
    expect(translator.translate).toHaveBeenCalledTimes(1);
    expect(translator.translate.mock.calls[0]![0]).toHaveLength(3);
    expect(cache.saveMany.mock.calls[0]![1].map((e) => e.entityId)).toEqual([
      "missing",
    ]);
  });

  it("re-translates when the cached source hash is stale", async () => {
    const item = reviewItem("a", "en", { description: "Updated description." });
    cache.seed("pt", {
      entityType: "review_item",
      entityId: "a",
      sourceHash: "hash-of-the-old-description",
      payload: { topic: "x", angle: "y", description: "velho" },
    });

    const [result] = await service.localize("pt", [item]);

    expect(result).toEqual(translated(item.fields, "pt"));
    expect(translator.translate).toHaveBeenCalledTimes(1);
    expect(cache.rows.get("pt:review_item:a")?.sourceHash).toBe(
      hashTranslatableFields(item.fields),
    );
  });

  it("re-translates when the cached payload does not match the source shape", async () => {
    const item = reviewItem("a", "en");
    cache.seed("pt", {
      entityType: "review_item",
      entityId: "a",
      sourceHash: hashTranslatableFields(item.fields),
      payload: { topic: "só o tópico" },
    });

    const [result] = await service.localize("pt", [item]);

    expect(result).toEqual(translated(item.fields, "pt"));
  });

  it("returns the original text and caches nothing when the LLM call fails", async () => {
    translator.translate.mockRejectedValueOnce(new Error("OpenAI 500"));
    const item = reviewItem("a", "en");

    const [result] = await service.localize("pt", [item]);

    expect(result).toEqual(item.fields);
    expect(cache.saveMany).not.toHaveBeenCalled();
  });

  it("returns the original text when the cache read fails", async () => {
    cache.findMany.mockRejectedValueOnce(new Error("db down"));
    const item = reviewItem("a", "en");

    const [result] = await service.localize("pt", [item]);

    expect(result).toEqual(item.fields);
    expect(translator.translate).not.toHaveBeenCalled();
  });

  it("still returns the translation when the cache write fails", async () => {
    cache.saveMany.mockRejectedValueOnce(new Error("unique violation"));
    const item = reviewItem("a", "en");

    const [result] = await service.localize("pt", [item]);

    expect(result).toEqual(translated(item.fields, "pt"));
  });

  it("keeps the original and caches nothing for an item the LLM left incomplete", async () => {
    translator.translate.mockImplementationOnce(async (segments) => {
      // Drop the first segment (item "a" topic).
      return new Map(segments.slice(1).map((s) => [s.id, `pt:${s.text}`]));
    });
    const a = reviewItem("a", "en");
    const b = reviewItem("b", "en", { topic: "sse" });

    const results = await service.localize("pt", [a, b]);

    expect(results).toEqual([a.fields, translated(b.fields, "pt")]);
    expect(cache.saveMany.mock.calls[0]![1].map((e) => e.entityId)).toEqual([
      "b",
    ]);
  });

  it("translates list fields element by element and keeps empty strings", async () => {
    const recap: TranslatableContent<{ wentWell: string[]; workOn: string[] }> =
      {
        entityType: "review_session_item_recap",
        entityId: "r",
        sourceLocale: "en",
        fields: { wentWell: ["Clear trade-offs", ""], workOn: [] },
      };

    const [result] = await service.localize("pt", [recap]);

    expect(result).toEqual({
      wentWell: ["pt:Clear trade-offs", ""],
      workOn: [],
    });
    expect(translator.translate.mock.calls[0]![0]).toHaveLength(1);
  });

  it("skips content with no text at all", async () => {
    const empty: TranslatableContent<{ wentWell: string[] }> = {
      entityType: "review_session_item_recap",
      entityId: "r",
      sourceLocale: "en",
      fields: { wentWell: [] },
    };

    await service.localize("pt", [empty]);

    expect(cache.findMany).not.toHaveBeenCalled();
  });

  it("sends content of unknown source locale to the translator", async () => {
    const item = reviewItem("a", null);

    const [result] = await service.localize("en", [item]);

    expect(result).toEqual(translated(item.fields, "en"));
  });

  it("splits a large page into several calls", async () => {
    service = new ContentTranslationService(cache, translator, {
      requestBudgetMs: 1_000,
      maxSegmentsPerCall: 3,
    });
    const items = ["a", "b", "c"].map((id) => reviewItem(id, "en"));

    const results = await service.localize("pt", items);

    expect(translator.translate).toHaveBeenCalledTimes(3);
    expect(results).toEqual(items.map((i) => translated(i.fields, "pt")));
  });

  it("answers with the original when the translation exceeds the request budget, and caches it once it finishes", async () => {
    let release!: () => void;
    translator.translate.mockImplementationOnce(
      (segments) =>
        new Promise((resolve) => {
          release = () =>
            resolve(new Map(segments.map((s) => [s.id, `pt:${s.text}`])));
        }),
    );
    service = new ContentTranslationService(cache, translator, {
      requestBudgetMs: 10,
    });
    const item = reviewItem("a", "en");

    const [result] = await service.localize("pt", [item]);
    expect(result).toEqual(item.fields);
    expect(cache.saveMany).not.toHaveBeenCalled();

    release();
    await vi.waitFor(() => expect(cache.saveMany).toHaveBeenCalledTimes(1));

    const [later] = await service.localize("pt", [item]);
    expect(later).toEqual(translated(item.fields, "pt"));
    expect(translator.translate).toHaveBeenCalledTimes(1);
  });

  it("shares one in-flight translation between concurrent requests", async () => {
    const item = reviewItem("a", "en");

    const [first, second] = await Promise.all([
      service.localize("pt", [item]),
      service.localize("pt", [item]),
    ]);

    expect(first).toEqual([translated(item.fields, "pt")]);
    expect(second).toEqual([translated(item.fields, "pt")]);
    expect(translator.translate).toHaveBeenCalledTimes(1);
  });
});
