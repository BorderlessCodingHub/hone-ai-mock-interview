export type ReviewPriority = "low" | "medium" | "high";

export type ReviewItemStatus = "active" | "learned";

export type ReviewItem = {
  id: string;
  sessionId: string | null;
  topic: string;
  angle: string;
  /**
   * One of the fixed interview themes; null for older items. Optional so a
   * response from a backend that predates the field still type-checks.
   */
  theme?: string | null;
  description: string;
  priority: ReviewPriority;
  status: ReviewItemStatus;
  learnedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ReviewItemsStatusFilter = "active" | "learned" | "all";

export type ListReviewItemsResponse = {
  reviewItems: ReviewItem[];
};
