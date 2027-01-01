import { afterEach, describe, expect, it, vi } from "vitest";

import type { ReviewItemForThemeClassification } from "@/modules/review-items/prompts/review-item-theme-classifier-prompt";
import type {
  IReviewItemThemeClassifier,
  ThemeClassification,
} from "@/modules/review-items/protocols/review-item-theme-classifier";
import type {
  IReviewItemThemeStore,
  ListWithoutThemeParams,
} from "@/modules/review-items/protocols/review-item-theme-store";
import type { Theme } from "@/shared/interview-themes/interview-themes";
import { logger } from "@/shared/logger";

import { ReviewItemThemeBackfillService } from "./review-item-theme-backfill-service";

type StoredItem = ReviewItemForThemeClassification & { theme: Theme | null };

function item(id: string, theme: Theme | null = null): StoredItem {
  return {
    id,
    topic: `secret topic ${id}`,
    angle: `secret angle ${id}`,
    description: `secret description ${id}`,
    theme,
  };
}

/** In-memory store with the same contract as the repository. */
class FakeStore implements IReviewItemThemeStore {
  readonly writes: string[] = [];

  constructor(readonly items: StoredItem[]) {}

  async listWithoutTheme({ afterId, limit }: ListWithoutThemeParams) {
    return this.items
      .filter((row) => row.theme === null && (!afterId || row.id > afterId))
      .sort((a, b) => a.id.localeCompare(b.id))
      .slice(0, limit)
      .map(({ id, topic, angle, description }) => ({
        id,
        topic,
        angle,
        description,
      }));
  }

  async setThemeIfMissing(id: string, theme: Theme) {
    const row = this.items.find((candidate) => candidate.id === id);
    if (!row || row.theme !== null) return false;
    row.theme = theme;
    this.writes.push(id);
    return true;
  }

  themeOf(id: string) {
    return this.items.find((row) => row.id === id)?.theme;
  }
}

function classifierReturning(
  answer: (items: ReviewItemForThemeClassification[]) => ThemeClassification,
) {
  const classify = vi.fn(async (items: ReviewItemForThemeClassification[]) =>
    answer(items),
  );
  const classifier: IReviewItemThemeClassifier = { classify };
  return { classifier, classify };
}

const allTesting = (items: ReviewItemForThemeClassification[]) => ({
  themes: new Map<string, Theme>(items.map((row) => [row.id, "testing"])),
  usage: { promptTokens: 100, completionTokens: 10 },
});

describe("ReviewItemThemeBackfillService", () => {
  afterEach(() => vi.restoreAllMocks());

  it("themes every item without a theme, batch by batch, then stops", async () => {
    const store = new FakeStore(
      ["a", "b", "c", "d", "e"].map((id) => item(id)),
    );
    const { classifier, classify } = classifierReturning(allTesting);

    const result = await new ReviewItemThemeBackfillService(store, classifier, {
      batchSize: 2,
    }).run();

    expect(classify).toHaveBeenCalledTimes(3);
    expect(classify.mock.calls.map(([batch]) => batch.length)).toEqual([
      2, 2, 1,
    ]);
    expect(result).toEqual({
      status: "done",
      batches: 3,
      scanned: 5,
      themed: 5,
      unresolved: 0,
      promptTokens: 300,
      completionTokens: 30,
    });
    expect(store.items.every((row) => row.theme === "testing")).toBe(true);
  });

  it("makes no call when nothing is left", async () => {
    const store = new FakeStore([item("a", "caching")]);
    const { classifier, classify } = classifierReturning(allTesting);

    const result = await new ReviewItemThemeBackfillService(
      store,
      classifier,
    ).run();

    expect(classify).not.toHaveBeenCalled();
    expect(result).toMatchObject({ status: "done", batches: 0, scanned: 0 });
  });

  it("leaves items null when the answer is missing or the theme is invalid", async () => {
    const store = new FakeStore([item("a"), item("b"), item("c")]);
    // The adapter already drops invalid themes; "b" has none, "c" is missing.
    const { classifier } = classifierReturning(() => ({
      themes: new Map<string, Theme>([["a", "caching"]]),
    }));

    const result = await new ReviewItemThemeBackfillService(
      store,
      classifier,
    ).run();

    expect(result).toMatchObject({
      status: "done",
      scanned: 3,
      themed: 1,
      unresolved: 2,
    });
    expect(store.themeOf("a")).toBe("caching");
    expect(store.themeOf("b")).toBeNull();
    expect(store.themeOf("c")).toBeNull();
  });

  it("does not read an unresolved item again in the same run", async () => {
    const store = new FakeStore([item("a"), item("b"), item("c")]);
    const { classifier, classify } = classifierReturning(() => ({
      themes: new Map(),
    }));

    const result = await new ReviewItemThemeBackfillService(store, classifier, {
      batchSize: 1,
    }).run();

    expect(classify).toHaveBeenCalledTimes(3);
    expect(result).toMatchObject({ status: "done", scanned: 3, themed: 0 });
  });

  it("never touches items that already have a theme", async () => {
    const store = new FakeStore([item("a", "caching"), item("b")]);
    const { classifier, classify } = classifierReturning(allTesting);

    await new ReviewItemThemeBackfillService(store, classifier).run();

    expect(classify.mock.calls[0]![0].map((row) => row.id)).toEqual(["b"]);
    expect(store.themeOf("a")).toBe("caching");
    expect(store.writes).toEqual(["b"]);
  });

  it("does not count an item themed meanwhile by another run", async () => {
    const store = new FakeStore([item("a"), item("b")]);
    const { classifier } = classifierReturning((items) => {
      // A concurrent run themes "a" between the read and the write.
      store.items[0]!.theme = "caching";
      return allTesting(items);
    });

    const result = await new ReviewItemThemeBackfillService(
      store,
      classifier,
    ).run();

    expect(store.themeOf("a")).toBe("caching");
    expect(store.themeOf("b")).toBe("testing");
    expect(result).toMatchObject({ themed: 1, unresolved: 1 });
  });

  it("stops at the per-run cap", async () => {
    const store = new FakeStore(
      ["a", "b", "c", "d", "e"].map((id) => item(id)),
    );
    const { classifier, classify } = classifierReturning(allTesting);

    const result = await new ReviewItemThemeBackfillService(store, classifier, {
      batchSize: 2,
      maxItemsPerRun: 3,
    }).run();

    expect(classify.mock.calls.map(([batch]) => batch.length)).toEqual([2, 1]);
    expect(result).toMatchObject({ status: "capped", scanned: 3, themed: 3 });
    expect(store.themeOf("d")).toBeNull();
  });

  it("stops on the first error without throwing and keeps earlier writes", async () => {
    const store = new FakeStore(["a", "b", "c"].map((id) => item(id)));
    const classify = vi
      .fn<IReviewItemThemeClassifier["classify"]>()
      .mockImplementationOnce(async (items) => allTesting(items))
      .mockRejectedValueOnce(new Error("Request timed out."));
    const errorSpy = vi.spyOn(logger, "error").mockImplementation(() => {});

    const result = await new ReviewItemThemeBackfillService(
      store,
      { classify },
      { batchSize: 1 },
    ).run();

    expect(classify).toHaveBeenCalledTimes(2);
    expect(result).toMatchObject({
      status: "failed",
      batches: 2,
      scanned: 2,
      themed: 1,
    });
    expect(store.themeOf("a")).toBe("testing");
    expect(store.themeOf("c")).toBeNull();
    expect(errorSpy).toHaveBeenCalledWith(
      "Review item theme backfill stopped on error",
      expect.objectContaining({ error: "Error: Request timed out." }),
    );
  });

  it("stops when reading fails", async () => {
    const store = new FakeStore([item("a")]);
    vi.spyOn(store, "listWithoutTheme").mockRejectedValue(new Error("db down"));
    vi.spyOn(logger, "error").mockImplementation(() => {});
    const { classifier, classify } = classifierReturning(allTesting);

    const result = await new ReviewItemThemeBackfillService(
      store,
      classifier,
    ).run();

    expect(result.status).toBe("failed");
    expect(classify).not.toHaveBeenCalled();
  });

  it("logs counts only, never item content", async () => {
    const store = new FakeStore([item("a"), item("b")]);
    const { classifier } = classifierReturning(allTesting);
    const infoSpy = vi.spyOn(logger, "info").mockImplementation(() => {});

    await new ReviewItemThemeBackfillService(store, classifier).run();

    const logged = JSON.stringify(infoSpy.mock.calls);
    expect(infoSpy).toHaveBeenCalledWith(
      "Review item theme backfill started",
      expect.any(Object),
    );
    expect(infoSpy).toHaveBeenCalledWith(
      "Review item theme backfill finished",
      expect.objectContaining({ status: "done", themed: 2 }),
    );
    expect(logged).not.toContain("secret");
  });
});
