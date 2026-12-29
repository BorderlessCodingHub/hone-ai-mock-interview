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
  /**
   * "Build your answer": the user's own argument. Optional so a response
   * from a backend that predates it still type-checks.
   */
  argument?: StudyRoadmapArgument;
  updatedAt: string;
};

export type StudyRoadmapArgument = {
  direct: string;
  evidence: string;
  tradeOff: string;
  whenNot: string;
};

export type AnswerEvaluation =
  | "incorrect"
  | "incomplete"
  | "insufficient"
  | "satisfactory";

/** The interview answer a study topic came from. */
export type LinkedWeakAnswer = {
  id: string;
  /** The interviewer's question, verbatim (translated to the UI locale). */
  question: string;
  /** The user's own answer, verbatim and never translated. */
  userAnswer: string;
  evaluation: AnswerEvaluation;
  feedback: string;
  topic: string;
  /** Guidance bullets for a stronger answer; empty for older answers. */
  strongerAnswer: string[];
};

/** The latest focused practice of a topic (a review session item). */
export type TopicPractice = {
  reviewSessionId: string;
  sessionStatus: "in_progress" | "pending_review" | "completed";
  skipped: boolean;
  turns: { question: string; answer: string }[];
  wentWell: string[];
  workOn: string[];
  suggestedStatus: ReviewItemStatus | null;
  createdAt: string;
};

export type TopicLoopResponse = {
  practice: TopicPractice | null;
  /** At least one of the topic's flashcards was answered. */
  flashcardsReviewed: boolean;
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
  /**
   * The interview answer this topic came from (only in the list response);
   * null when there is no confident link. Optional for older backends.
   */
  weakAnswer?: LinkedWeakAnswer | null;
};

export type ReviewItemsStatusFilter = "active" | "learned" | "all";

export type ListReviewItemsResponse = {
  reviewItems: ReviewItem[];
};
