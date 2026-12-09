export type InterviewLevel = "entry" | "mid" | "senior";

export type InterviewLocale = "en" | "pt";

export const MAX_JOB_DESCRIPTION_LENGTH = 5_000;

export type CreateSessionInput = {
  resumeId: string;
  level: InterviewLevel;
  interviewLocale: InterviewLocale;
  jobDescription?: string;
  turns: number;
};

/** Turn count is user-chosen, independent of level; these are its bounds. */
export const MIN_INTERVIEW_TURNS = 3;
export const MAX_INTERVIEW_TURNS = 20;

export type ReviewGenerationStatus = "idle" | "pending" | "ready" | "failed";

export type SessionSummary = {
  id: string;
  resumeId: string | null;
  resumeName: string;
  level: InterviewLevel;
  turnCount: number;
  maxTurns: number;
  isFinished: boolean;
  hasJobDescription: boolean;
  createdAt: string;
  reviewGenerationStatus: ReviewGenerationStatus;
  reviewGenerationError: string | null;
  /**
   * The user's own rating of this session; `null` until they rate it. Optional
   * so a response from a backend that predates the field still type-checks.
   */
  feedback?: SessionFeedbackSummary | null;
  /**
   * True when the candidate ended the interview before the last question.
   * Optional: sessions from a backend that predates it read as `false`.
   */
  endedEarly?: boolean;
};

export type SessionFeedbackSummary = {
  rating: FeedbackRating;
  comment: string | null;
  updatedAt: string;
};

/**
 * What a candidate turn was: an answer, or one of the interview actions.
 * For `repeat` / `skip` / `end` the human message content is only a marker
 * for the model, never shown as is.
 */
export type InterviewMessageKind = "answer" | "repeat" | "skip" | "end";

/** The interview actions a candidate can take besides answering. */
export type InterviewAction = Exclude<InterviewMessageKind, "answer">;

export type SessionMessage = {
  id: string;
  role: "human" | "ai";
  content: string;
  createdAt: string;
  /** Missing on messages from before the field existed: read as `answer`. */
  kind?: InterviewMessageKind;
  /** Client id of the turn this message belongs to; absent on older ones. */
  turnId?: string;
};

export type ListSessionsResponse = {
  sessions: SessionSummary[];
  page: number;
  limit: number;
  hasMore: boolean;
};

export type CreateSessionResponse = {
  id: string;
};

export type ListMessagesResponse = {
  messages: SessionMessage[];
  hasMore: boolean;
};

export type StreamMeta = {
  turnCount: number;
  maxTurns: number;
  isFinished: boolean;
  /** Present on final turn only */
  reviewGenerationStatus?: "pending" | "failed";
  /** True when this turn ended the interview early (the `end` action). */
  endedEarly?: boolean;
};

export type FeedbackRating = "up" | "down";

export type SubmitFeedbackInput = {
  rating: FeedbackRating;
  comment?: string;
};

export type InterviewFeedback = {
  id: string;
  sessionId: string;
  userId: number;
  rating: FeedbackRating;
  comment: string | null;
  createdAt: string;
  updatedAt: string;
};
