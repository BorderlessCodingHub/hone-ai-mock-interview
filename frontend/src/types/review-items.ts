export type ReviewPriority = "low" | "medium" | "high";

export type ReviewItemStatus = "active" | "learned";

/** The study roadmap the user saved for a review item (synced per account). */
export type StudyRoadmap = {
  done: {
    watch: boolean;
    understand: boolean;
    notes: boolean;
    alone: boolean;
    practice: boolean;
  };
  notes: { definition: string; example: string; tradeOff: string };
  updatedAt: string;
};

export type StudyRoadmapResponse = { roadmap: StudyRoadmap | null };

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
  /**
   * The saved study roadmap (only in the list response); null when nothing
   * is saved. Optional so an older backend still type-checks.
   */
  roadmap?: StudyRoadmap | null;
};

export type ReviewItemsStatusFilter = "active" | "learned" | "all";

export type ListReviewItemsResponse = {
  reviewItems: ReviewItem[];
};
