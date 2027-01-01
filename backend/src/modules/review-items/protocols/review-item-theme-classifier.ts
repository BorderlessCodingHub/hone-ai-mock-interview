import type { ReviewItemForThemeClassification } from "@/modules/review-items/prompts/review-item-theme-classifier-prompt";
import type { LlmUsage } from "@/modules/token-usage/types/llm-usage";
import type { Theme } from "@/shared/interview-themes/interview-themes";

export type ThemeClassification = {
  /** Theme per item id; items without a valid answer are left out. */
  themes: Map<string, Theme>;
  /** Tokens the call used, when the provider reported them. */
  usage?: LlmUsage;
};

/**
 * Tags a batch of review items with one theme each in a single LLM call.
 * Rejects when the whole call fails.
 */
export interface IReviewItemThemeClassifier {
  classify(
    items: ReviewItemForThemeClassification[],
  ): Promise<ThemeClassification>;
}
