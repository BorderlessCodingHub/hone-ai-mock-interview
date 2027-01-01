import type { IReviewItemThemeClassifier } from "@/modules/review-items/protocols/review-item-theme-classifier";
import type { IReviewItemThemeStore } from "@/modules/review-items/protocols/review-item-theme-store";
import { logger } from "@/shared/logger";

/** Items per classification call (one LLM call per batch). */
export const THEME_BACKFILL_BATCH_SIZE = 25;
/** Most items one run reads; the rest wait for the next deploy. */
export const THEME_BACKFILL_MAX_ITEMS_PER_RUN = 500;

export type ThemeBackfillOptions = {
  batchSize: number;
  maxItemsPerRun: number;
};

export type ThemeBackfillResult = {
  /**
   * done: nothing left to read; capped: stopped at maxItemsPerRun;
   * failed: stopped at the first error.
   */
  status: "done" | "capped" | "failed";
  batches: number;
  /** Items read without a theme. */
  scanned: number;
  /** Items this run gave a theme. */
  themed: number;
  /** Items left without a theme (no valid answer, or themed meanwhile). */
  unresolved: number;
  promptTokens: number;
  completionTokens: number;
};

const LOG_PREFIX = "Review item theme backfill";

/**
 * Gives a theme to review items created before themes existed. Reads items
 * with `theme IS NULL` in batches (keyset by id, so an item left unresolved
 * is not read again in the same run), classifies each batch with one LLM call
 * and writes only while the theme is still null. Safe to re-run or run
 * concurrently; never throws.
 *
 * Token usage is logged, not charged to users: this is a system job, and the
 * per-user monthly quota covers the user's own interviews and sessions.
 */
export class ReviewItemThemeBackfillService {
  private readonly options: ThemeBackfillOptions;

  constructor(
    private readonly store: IReviewItemThemeStore,
    private readonly classifier: IReviewItemThemeClassifier,
    options: Partial<ThemeBackfillOptions> = {},
  ) {
    this.options = {
      batchSize: options.batchSize ?? THEME_BACKFILL_BATCH_SIZE,
      maxItemsPerRun:
        options.maxItemsPerRun ?? THEME_BACKFILL_MAX_ITEMS_PER_RUN,
    };
  }

  async run(): Promise<ThemeBackfillResult> {
    const { batchSize, maxItemsPerRun } = this.options;
    const result: ThemeBackfillResult = {
      status: "done",
      batches: 0,
      scanned: 0,
      themed: 0,
      unresolved: 0,
      promptTokens: 0,
      completionTokens: 0,
    };
    let afterId: string | null = null;

    logger.info(`${LOG_PREFIX} started`, { batchSize, maxItemsPerRun });

    try {
      while (true) {
        const remaining = maxItemsPerRun - result.scanned;
        if (remaining <= 0) {
          result.status = "capped";
          break;
        }

        const limit = Math.min(batchSize, remaining);
        const items = await this.store.listWithoutTheme({ afterId, limit });
        if (items.length === 0) {
          break;
        }

        afterId = items[items.length - 1]!.id;
        result.batches += 1;
        result.scanned += items.length;

        const { themes, usage } = await this.classifier.classify(items);
        result.promptTokens += usage?.promptTokens ?? 0;
        result.completionTokens += usage?.completionTokens ?? 0;

        let themed = 0;
        for (const item of items) {
          const theme = themes.get(item.id);
          if (theme && (await this.store.setThemeIfMissing(item.id, theme))) {
            themed += 1;
          }
        }
        result.themed += themed;
        result.unresolved += items.length - themed;

        logger.info(`${LOG_PREFIX} batch ${result.batches}`, {
          items: items.length,
          themed,
          totalScanned: result.scanned,
        });

        if (items.length < limit) {
          break;
        }
      }
    } catch (error) {
      result.status = "failed";
      logger.error(`${LOG_PREFIX} stopped on error`, {
        ...result,
        error: describeError(error),
      });
      return result;
    }

    logger.info(`${LOG_PREFIX} finished`, { ...result });
    return result;
  }
}

/** Error name and a short message only: never item content. */
function describeError(error: unknown): string {
  if (error instanceof Error) {
    return `${error.name}: ${error.message.slice(0, 200)}`;
  }
  return "Unknown error";
}
