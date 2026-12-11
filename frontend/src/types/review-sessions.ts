import type { InterviewLocale } from "./interview";
import type { ReviewItemStatus, ReviewPriority } from "./review-items";

export type ReviewSessionStatus =
  | "in_progress"
  | "pending_review"
  | "completed";

export type CreateReviewSessionInput = {
  reviewItemIds: string[];
  interviewLocale: InterviewLocale;
};

/**
 * What a stored turn was: a real answer, or a Repeat / Skip / End action.
 * Turns saved before actions existed read as `answer`.
 */
export type ReviewSessionTurnKind = "answer" | "repeat" | "skip" | "end";

/** The study session actions (the interview's Repeat / Skip / End). */
export type ReviewSessionAction = Exclude<ReviewSessionTurnKind, "answer">;

export type ReviewSessionTurn = {
  question: string;
  /** For an action turn, a marker for the model: render from `kind`. */
  answer: string;
  /** Missing on turns cached before the field existed: an answer. */
  kind?: ReviewSessionTurnKind;
  /** Only when the client sent one with the turn. */
  turnId?: string;
};

export type ReviewSessionItemReport = {
  id: string;
  reviewItemId: string | null;
  topic: string;
  angle: string;
  currentPriority: ReviewPriority;
  suggestedStatus: ReviewItemStatus | null;
  suggestedPriority: ReviewPriority | null;
  confirmedStatus: ReviewItemStatus | null;
  confirmedPriority: ReviewPriority | null;
  turns: ReviewSessionTurn[];
  wentWell: string[];
  workOn: string[];
  /** The candidate skipped this topic: no suggestion, not applied. */
  skipped?: boolean;
  /** At least one real answer; `false` (not skipped) = never reached. */
  answered?: boolean;
};

export type ReviewSessionSummary = {
  id: string;
  status: ReviewSessionStatus;
  /** Ended with the End action before every topic was covered. */
  endedEarly?: boolean;
  topics: string[];
  createdAt: string;
  completedAt: string | null;
};

export type ListReviewSessionsResponse = {
  sessions: ReviewSessionSummary[];
  page: number;
  limit: number;
  hasMore: boolean;
};

export type ReviewSession = {
  id: string;
  status: ReviewSessionStatus;
  interviewLocale: InterviewLocale;
  /** Ended with the End action before every topic was covered. */
  endedEarly?: boolean;
  items: ReviewSessionItemReport[];
};

export type CreateReviewSessionResponse = {
  id: string;
  status: "in_progress";
  items: Array<{
    id: string;
    reviewItemId: string;
    topic: string;
    angle: string;
    currentPriority: ReviewPriority;
  }>;
};

/** SSE meta — in-progress turn */
export type ReviewSessionStreamMetaProgress = {
  reviewSessionItemId: string;
  itemIndex: number;
  totalItems: number;
  turnsCompleted: number;
  questionsPerItem: number;
  status: "in_progress";
};

/** SSE meta — evaluation in flight */
export type ReviewSessionStreamMetaEvaluating = {
  status: "evaluating";
};

/**
 * SSE meta — evaluation complete. `completed` when no topic had an answer
 * (all skipped, or ended before any answer): nothing to apply.
 */
export type ReviewSessionStreamMetaComplete = {
  status: "pending_review" | "completed";
  interviewLocale: InterviewLocale;
  endedEarly?: boolean;
  report: Array<{
    reviewSessionItemId: string;
    reviewItemId: string | null;
    topic: string;
    angle: string;
    currentPriority: ReviewPriority;
    suggestedStatus: ReviewItemStatus | null;
    suggestedPriority: ReviewPriority | null;
    wentWell: string[];
    workOn: string[];
    skipped?: boolean;
    answered?: boolean;
  }>;
};

export type ReviewSessionStreamMeta =
  | ReviewSessionStreamMetaProgress
  | ReviewSessionStreamMetaEvaluating
  | ReviewSessionStreamMetaComplete;

export type ApplyReviewSessionItem = {
  reviewSessionItemId: string;
  status: ReviewItemStatus;
  priority?: ReviewPriority;
};

export type ApplyReviewSessionRequest = {
  items: ApplyReviewSessionItem[];
};
