import { createHash } from "node:crypto";

import type { IContentLocalizer } from "@/modules/content-translation/protocols/content-localizer";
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
import type {
  TranslatableContent,
  TranslatableFields,
} from "@/modules/content-translation/types/translatable-content";
import { logger, type InterviewLocale } from "@/shared";

export type ContentTranslationServiceOptions = {
  /**
   * How long a request waits for missing translations before it answers with
   * the original text. The LLM call keeps running and its result is cached,
   * so a later request gets the translation.
   */
  requestBudgetMs: number;
  /** Most segments (strings) sent in one LLM call. */
  maxSegmentsPerCall: number;
  /** Most source characters sent in one LLM call. */
  maxCharsPerCall: number;
};

const DEFAULT_OPTIONS: ContentTranslationServiceOptions = {
  requestBudgetMs: 10_000,
  maxSegmentsPerCall: 60,
  maxCharsPerCall: 6_000,
};

/**
 * Bump to invalidate every cached translation (e.g. after a prompt change
 * that should re-translate stored content).
 */
const TRANSLATION_VERSION = "1";

type PendingContent = {
  key: string;
  content: TranslatableContent;
  sourceHash: string;
};

type SegmentRef = {
  pendingIndex: number;
  field: string;
  /** Position in a list field; `null` for a plain string field. */
  position: number | null;
};

function entityKey(key: ContentTranslationKey): string {
  return `${key.entityType}:${key.entityId}`;
}

function hasText(fields: TranslatableFields): boolean {
  return Object.values(fields).some((value) =>
    typeof value === "string"
      ? value.trim().length > 0
      : value.some((item) => item.trim().length > 0),
  );
}

function fieldChars(fields: TranslatableFields): number {
  return Object.values(fields).reduce(
    (total, value) =>
      total +
      (typeof value === "string"
        ? value.length
        : value.reduce((sum, item) => sum + item.length, 0)),
    0,
  );
}

function fieldSegmentCount(fields: TranslatableFields): number {
  return Object.values(fields).reduce(
    (total, value) => total + (typeof value === "string" ? 1 : value.length),
    0,
  );
}

/** Stable hash of the source text, so an edited source is re-translated. */
export function hashTranslatableFields(fields: TranslatableFields): string {
  const ordered = Object.keys(fields)
    .sort()
    .map((name) => [name, fields[name]]);
  return createHash("sha256")
    .update(TRANSLATION_VERSION)
    .update(JSON.stringify(ordered))
    .digest("hex");
}

/** True when a cached payload has the same fields (and list lengths) as the source. */
function matchesShape(
  source: TranslatableFields,
  payload: unknown,
): payload is TranslatableFields {
  if (
    typeof payload !== "object" ||
    payload === null ||
    Array.isArray(payload)
  ) {
    return false;
  }

  const record = payload as Record<string, unknown>;
  const sourceKeys = Object.keys(source);

  if (Object.keys(record).length !== sourceKeys.length) {
    return false;
  }

  return sourceKeys.every((name) => {
    const sourceValue = source[name]!;
    const value = record[name];

    if (typeof sourceValue === "string") {
      return typeof value === "string";
    }

    return (
      Array.isArray(value) &&
      value.length === sourceValue.length &&
      value.every((item) => typeof item === "string")
    );
  });
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Returns AI-generated content in the UI language: content already in that
 * language is returned as is, cached translations are reused, and the rest is
 * translated in batch and cached. Never throws: on any failure the original
 * text is returned.
 */
export class ContentTranslationService implements IContentLocalizer {
  private readonly options: ContentTranslationServiceOptions;

  /** Translations running in this process, so concurrent requests share them. */
  private readonly inflight = new Map<
    string,
    Promise<TranslatableFields | null>
  >();

  constructor(
    private readonly cache: IContentTranslationCache,
    private readonly translator: IContentTranslator,
    options: Partial<ContentTranslationServiceOptions> = {},
  ) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
  }

  /**
   * Fields of each content in `targetLocale`, in the same order. With no
   * target locale (header absent/invalid) the original fields are returned.
   */
  async localize<F extends TranslatableFields>(
    targetLocale: InterviewLocale | null,
    contents: TranslatableContent<F>[],
  ): Promise<F[]> {
    const result: F[] = contents.map((content) => content.fields);

    if (!targetLocale) {
      return result;
    }

    // index in `contents` → pending translation
    const pendingByIndex = new Map<number, PendingContent>();
    contents.forEach((content, index) => {
      if (content.sourceLocale === targetLocale || !hasText(content.fields)) {
        return;
      }

      pendingByIndex.set(index, {
        key: entityKey(content),
        content,
        sourceHash: hashTranslatableFields(content.fields),
      });
    });

    if (pendingByIndex.size === 0) {
      return result;
    }

    let cached: CachedContentTranslation[];
    try {
      const keys = new Map<string, ContentTranslationKey>();
      for (const pending of pendingByIndex.values()) {
        keys.set(pending.key, {
          entityType: pending.content.entityType,
          entityId: pending.content.entityId,
        });
      }
      cached = await this.cache.findMany(targetLocale, [...keys.values()]);
    } catch (error) {
      logger.warn("Content translation cache read failed", {
        locale: targetLocale,
        error: errorMessage(error),
      });
      return result;
    }

    const cachedByKey = new Map(cached.map((row) => [entityKey(row), row]));
    const misses = new Map<number, PendingContent>();

    for (const [index, pending] of pendingByIndex) {
      const hit = cachedByKey.get(pending.key);

      if (
        hit &&
        hit.sourceHash === pending.sourceHash &&
        matchesShape(pending.content.fields, hit.payload)
      ) {
        result[index] = hit.payload as F;
      } else {
        misses.set(index, pending);
      }
    }

    if (misses.size === 0) {
      return result;
    }

    const translated = await this.translateMisses(targetLocale, misses);
    for (const [index, fields] of translated) {
      result[index] = fields as F;
    }

    return result;
  }

  private async translateMisses(
    locale: InterviewLocale,
    misses: Map<number, PendingContent>,
  ): Promise<Map<number, TranslatableFields>> {
    const promiseByInflightKey = new Map<
      string,
      Promise<TranslatableFields | null>
    >();
    const fresh = new Map<string, PendingContent>();

    for (const pending of misses.values()) {
      const inflightKey = `${locale}:${pending.key}:${pending.sourceHash}`;
      const running = this.inflight.get(inflightKey);

      if (running) {
        promiseByInflightKey.set(inflightKey, running);
      } else if (!fresh.has(inflightKey)) {
        fresh.set(inflightKey, pending);
      }
    }

    for (const chunk of this.chunk([...fresh.entries()])) {
      const chunkPromise = this.translateChunk(
        locale,
        chunk.map(([, pending]) => pending),
      );

      for (const [inflightKey, pending] of chunk) {
        const promise = chunkPromise
          .then((byKey) => byKey.get(pending.key) ?? null)
          .finally(() => {
            this.inflight.delete(inflightKey);
          });
        this.inflight.set(inflightKey, promise);
        promiseByInflightKey.set(inflightKey, promise);
      }
    }

    let timer: ReturnType<typeof setTimeout> | undefined;
    const budget = new Promise<"timeout">((resolve) => {
      timer = setTimeout(
        () => resolve("timeout"),
        this.options.requestBudgetMs,
      );
    });

    const settled = await Promise.all(
      [...misses.entries()].map(async ([index, pending]) => {
        const inflightKey = `${locale}:${pending.key}:${pending.sourceHash}`;
        const outcome = await Promise.race([
          promiseByInflightKey.get(inflightKey)!,
          budget,
        ]);
        return [index, outcome] as const;
      }),
    );
    clearTimeout(timer);

    const translated = new Map<number, TranslatableFields>();
    let timedOut = 0;

    for (const [index, outcome] of settled) {
      if (outcome === "timeout") {
        timedOut += 1;
      } else if (outcome) {
        translated.set(index, outcome);
      }
    }

    if (timedOut > 0) {
      logger.warn("Content translation exceeded request budget", {
        locale,
        timedOut,
        budgetMs: this.options.requestBudgetMs,
      });
    }

    return translated;
  }

  /** Groups contents so each LLM call stays under the segment/char limits. */
  private chunk<T extends [string, PendingContent]>(entries: T[]): T[][] {
    const chunks: T[][] = [];
    let current: T[] = [];
    let segments = 0;
    let chars = 0;

    for (const entry of entries) {
      const fields = entry[1].content.fields;
      const entrySegments = fieldSegmentCount(fields);
      const entryChars = fieldChars(fields);

      if (
        current.length > 0 &&
        (segments + entrySegments > this.options.maxSegmentsPerCall ||
          chars + entryChars > this.options.maxCharsPerCall)
      ) {
        chunks.push(current);
        current = [];
        segments = 0;
        chars = 0;
      }

      current.push(entry);
      segments += entrySegments;
      chars += entryChars;
    }

    if (current.length > 0) {
      chunks.push(current);
    }

    return chunks;
  }

  /**
   * Translates one batch in a single LLM call and caches what succeeded.
   * Never rejects: a failed call resolves every content to `null`.
   */
  private async translateChunk(
    locale: InterviewLocale,
    chunk: PendingContent[],
  ): Promise<Map<string, TranslatableFields | null>> {
    const segments: TranslationSegment[] = [];
    const refs: SegmentRef[] = [];

    chunk.forEach((pending, pendingIndex) => {
      const { fields, kinds } = pending.content;

      for (const [field, value] of Object.entries(fields)) {
        const kind = kinds?.[field] ?? "text";
        const items = typeof value === "string" ? [value] : value;

        items.forEach((text, position) => {
          if (text.trim().length === 0) {
            return;
          }
          refs.push({
            pendingIndex,
            field,
            position: typeof value === "string" ? null : position,
          });
          segments.push({ id: String(segments.length + 1), kind, text });
        });
      }
    });

    const byKey = new Map<string, TranslatableFields | null>(
      chunk.map((pending) => [pending.key, null]),
    );

    let translatedById: Map<string, string>;
    try {
      translatedById = await this.translator.translate(segments, locale);
    } catch (error) {
      logger.warn("Content translation failed; serving original text", {
        locale,
        contents: chunk.length,
        segments: segments.length,
        error: errorMessage(error),
      });
      return byKey;
    }

    // Start from copies of the source; segments overwrite them in place.
    const drafts = chunk.map((pending) => {
      const copy: TranslatableFields = {};
      for (const [field, value] of Object.entries(pending.content.fields)) {
        copy[field] = typeof value === "string" ? value : [...value];
      }
      return copy;
    });
    const incomplete = new Set<number>();

    refs.forEach((ref, segmentIndex) => {
      const text = translatedById.get(segments[segmentIndex]!.id);

      if (text === undefined || text.trim().length === 0) {
        incomplete.add(ref.pendingIndex);
        return;
      }

      const draft = drafts[ref.pendingIndex]!;
      if (ref.position === null) {
        draft[ref.field] = text;
      } else {
        (draft[ref.field] as string[])[ref.position] = text;
      }
    });

    const entries: ContentTranslationEntry[] = [];

    chunk.forEach((pending, pendingIndex) => {
      if (incomplete.has(pendingIndex)) {
        return;
      }
      const payload = drafts[pendingIndex]!;
      byKey.set(pending.key, payload);
      entries.push({
        entityType: pending.content.entityType,
        entityId: pending.content.entityId,
        sourceHash: pending.sourceHash,
        payload,
      });
    });

    if (incomplete.size > 0) {
      logger.warn("Content translation returned incomplete items", {
        locale,
        incomplete: incomplete.size,
        contents: chunk.length,
      });
    }

    if (entries.length > 0) {
      try {
        await this.cache.saveMany(locale, entries);
      } catch (error) {
        logger.warn("Content translation cache write failed", {
          locale,
          entries: entries.length,
          error: errorMessage(error),
        });
      }
    }

    return byKey;
  }
}
