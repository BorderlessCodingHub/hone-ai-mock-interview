import type { ReviewItemForThemeClassification } from "@/modules/review-items/prompts/review-item-theme-classifier-prompt";
import type { Theme } from "@/shared/interview-themes/interview-themes";

export type ListWithoutThemeParams = {
  /** Only items whose id sorts after this one (keyset cursor); null = start. */
  afterId: string | null;
  limit: number;
};

/** Review items without a theme, across all users (theme backfill). */
export interface IReviewItemThemeStore {
  /** Items with `theme IS NULL`, ordered by id. */
  listWithoutTheme(
    params: ListWithoutThemeParams,
  ): Promise<ReviewItemForThemeClassification[]>;
  /**
   * Sets the theme only while it is still null, so a stored theme is never
   * overwritten. Resolves to false when the item has a theme or is gone.
   */
  setThemeIfMissing(id: string, theme: Theme): Promise<boolean>;
}
