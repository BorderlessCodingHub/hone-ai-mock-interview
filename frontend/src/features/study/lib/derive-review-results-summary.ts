import type { ReviewSessionItemReport } from "@/types/review-sessions";

import { isApplicableReviewItem } from "./review-item-coverage";

export type ReviewResultsSummary = {
  topicCount: number;
  learnedCount: number;
  priorityChangeCount: number;
};

export function deriveReviewResultsSummary(
  items: ReviewSessionItemReport[],
  source: "suggested" | "confirmed",
): ReviewResultsSummary {
  let learnedCount = 0;
  let priorityChangeCount = 0;
  // Skipped / unanswered topics were not reviewed.
  const reviewed = items.filter(isApplicableReviewItem);

  for (const item of reviewed) {
    const status =
      source === "suggested" ? item.suggestedStatus : item.confirmedStatus;
    const priority =
      source === "suggested" ? item.suggestedPriority : item.confirmedPriority;

    if (status === "learned") {
      learnedCount += 1;
      continue;
    }

    if (
      status === "active" &&
      priority != null &&
      priority !== item.currentPriority
    ) {
      priorityChangeCount += 1;
    }
  }

  return {
    topicCount: reviewed.length,
    learnedCount,
    priorityChangeCount,
  };
}
