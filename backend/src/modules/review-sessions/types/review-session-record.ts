import type { CandidateAction } from "@/modules/interview/constants/candidate-actions";
import type { ReviewPriority } from "@/modules/interview/validations/interview-schemas";
import type { InterviewLocale } from "@/shared";
import type {
  ReviewItemStatus,
  ReviewSessionStatus,
} from "../../../../prisma/generated/client";

/**
 * One study turn: the question that was pending and what the learner did
 * with it. `kind` mirrors the interview candidate actions: an answer, or a
 * repeat / skip / end action (then `answer` holds the action marker, never
 * learner text). Turns saved before actions existed have no `kind` and are
 * answers. `turnId` is the client id of the request that stored the turn.
 */
export type ReviewSessionTurn = {
  question: string;
  answer: string;
  kind?: CandidateAction;
  turnId?: string;
};

export type ReviewSessionItemRecord = {
  id: string;
  reviewSessionId: string;
  reviewItemId: string | null;
  order: number;
  topic: string;
  angle: string;
  description: string;
  /** The interviewer question behind the item; null when unknown. */
  originalQuestion: string | null;
  currentPriority: ReviewPriority;
  turns: ReviewSessionTurn[];
  pendingQuestion: string | null;
  skipped: boolean;
  suggestedStatus: ReviewItemStatus | null;
  suggestedPriority: ReviewPriority | null;
  wentWell: string[];
  workOn: string[];
  confirmedStatus: ReviewItemStatus | null;
  confirmedPriority: ReviewPriority | null;
  confirmedAt: Date | null;
  createdAt: Date;
};

export type ReviewSessionRecord = {
  id: string;
  userId: number;
  status: ReviewSessionStatus;
  interviewLocale: InterviewLocale;
  endedEarly: boolean;
  createdAt: Date;
  evaluatedAt: Date | null;
  completedAt: Date | null;
  items: ReviewSessionItemRecord[];
};
