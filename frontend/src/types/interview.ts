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
  /**
   * Structured evaluation (rubric, topics, score) written after the interview;
   * `null` until then, and on sessions finished before it existed. Optional so
   * a response from a backend that predates the field still type-checks.
   */
  evaluation?: SessionEvaluation | null;
};

/** The five answer-habit criteria of the rubric, in display order. */
export type RubricCriterion =
  | "answersTheQuestion"
  | "evidenceAndImpact"
  | "tradeOffs"
  | "technicalDepth"
  | "structureAndClarity";

export type RubricCriterionScore = {
  /** 1-5, or null when the interview gave too little evidence. */
  score: number | null;
  /** One short sentence from the transcript, in the interview language. */
  evidence: string;
};

export type Rubric = Record<RubricCriterion, RubricCriterionScore>;

/** 0-49 developing · 50-74 good · 75-100 ready. */
export type ScoreBand = "developing" | "good" | "ready";

/** Why an evaluated interview has no score ("too short to score"). */
export type UnscoredReason = "too_short" | "ended_early" | "no_evidence";

export type TopicOutcome = "covered" | "partial" | "missed" | "skipped";

export type SessionEvaluationTopic = {
  /** One of the fixed interview themes (labels are i18n). */
  theme: string;
  topic: string;
  outcome: TopicOutcome;
};

export type SessionEvaluation = {
  /** 0-100, computed by the backend from the rubric; null when unscored. */
  score: number | null;
  band: ScoreBand | null;
  /** Criterion with the highest score. */
  strongest: RubricCriterion | null;
  unscoredReason: UnscoredReason | null;
  /** Change since the previous scored interview at the same level. */
  delta: number | null;
  level: InterviewLevel;
  rubric: Rubric;
  questionsAnswered: number;
  questionsSkipped: number;
  endedEarly: boolean;
  topics: SessionEvaluationTopic[];
  createdAt: string;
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
