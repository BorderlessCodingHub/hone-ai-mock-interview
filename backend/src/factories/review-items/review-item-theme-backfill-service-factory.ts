import { createReviewItemThemeClassifierNode } from "@/infrastructure/ai/langgraph/nodes/review-item-theme-classifier-node";
import { ReviewItemThemeClassifierAdapter } from "@/infrastructure/ai/langgraph/review-item-theme-classifier-adapter";
import { ReviewRepository } from "@/modules/interview/repository/review-repository";
import { ReviewItemThemeBackfillService } from "@/modules/review-items/service/review-item-theme-backfill-service";

export function makeReviewItemThemeBackfillService(): ReviewItemThemeBackfillService {
  return new ReviewItemThemeBackfillService(
    new ReviewRepository(),
    new ReviewItemThemeClassifierAdapter(createReviewItemThemeClassifierNode()),
  );
}
