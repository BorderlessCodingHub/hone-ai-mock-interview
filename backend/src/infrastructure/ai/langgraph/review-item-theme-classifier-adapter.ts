import type { createReviewItemThemeClassifierNode } from "@/infrastructure/ai/langgraph/nodes/review-item-theme-classifier-node";
import type { ReviewItemForThemeClassification } from "@/modules/review-items/prompts/review-item-theme-classifier-prompt";
import type {
  IReviewItemThemeClassifier,
  ThemeClassification,
} from "@/modules/review-items/protocols/review-item-theme-classifier";
import { createUsageCaptureCallback } from "@/modules/token-usage/callbacks/token-usage-callback";
import {
  isTheme,
  type Theme,
} from "@/shared/interview-themes/interview-themes";

export class ReviewItemThemeClassifierAdapter implements IReviewItemThemeClassifier {
  constructor(
    private readonly classifyItems: ReturnType<
      typeof createReviewItemThemeClassifierNode
    >,
  ) {}

  async classify(
    items: ReviewItemForThemeClassification[],
  ): Promise<ThemeClassification> {
    if (items.length === 0) {
      return { themes: new Map() };
    }

    const usageCapture = createUsageCaptureCallback();
    const output = await this.classifyItems(items, [usageCapture.callback]);
    const knownIds = new Set(items.map((item) => item.id));
    const themes = new Map<string, Theme>();

    for (const answer of output.items) {
      // Unknown ids, invented themes and repeated ids (first answer wins)
      // are dropped; those items stay without a theme.
      if (
        knownIds.has(answer.id) &&
        !themes.has(answer.id) &&
        isTheme(answer.theme)
      ) {
        themes.set(answer.id, answer.theme);
      }
    }

    const usage = usageCapture.getUsage();
    return usage ? { themes, usage } : { themes };
  }
}
