import prisma from "@/infrastructure/database";
import type { InterviewLocale } from "@/shared";
import type {
  InterviewEvaluation,
  InterviewFeedback,
  InterviewLevel,
  InterviewTopicOutcome,
  InterviewSession,
  Prisma,
  PrismaClient,
} from "../../../../prisma/generated/client";

export type SessionFeedbackRow = Pick<
  InterviewFeedback,
  "rating" | "comment" | "updatedAt"
>;

export type SessionTopicOutcomeRow = Pick<
  InterviewTopicOutcome,
  "theme" | "topicLabel" | "outcome"
>;

/** The structured evaluation of a session, with its topic outcomes. */
export type SessionEvaluationRow = InterviewEvaluation & {
  topicOutcomes: SessionTopicOutcomeRow[];
};

/**
 * A session row plus the owner's own rating of it (at most one row, enforced by
 * the `(sessionId, userId)` unique index on `interview_feedback`) and its
 * structured evaluation, once the post-interview job wrote one. `evaluation`
 * is optional for callers that build rows by hand (tests).
 */
export type InterviewSessionWithFeedback = InterviewSession & {
  interviewFeedbacks: SessionFeedbackRow[];
  evaluation?: SessionEvaluationRow | null;
};

function summaryInclude(userId: number) {
  return {
    interviewFeedbacks: {
      where: { userId },
      select: { rating: true, comment: true, updatedAt: true },
      take: 1,
    },
    evaluation: {
      include: {
        topicOutcomes: {
          select: { theme: true, topicLabel: true, outcome: true },
          orderBy: [{ theme: "asc" }, { topicLabel: "asc" }],
        },
      },
    },
  } satisfies Prisma.InterviewSessionInclude;
}

/** Fallback for callers that create a session without an explicit turn count (e.g. tests). */
const DEFAULT_MAX_TURNS = 9;

export type CreateSessionParams = {
  userId: number;
  resumeId: string;
  resumeName: string;
  level: InterviewLevel;
  interviewLocale: InterviewLocale;
  jobDescription?: string | null;
  /** Raw DB value (includes +1 for the automatic ready message). Defaults to DEFAULT_MAX_TURNS. */
  maxTurns?: number;
};

export type CompleteTurnParams = {
  sessionId: string;
  userId: number;
  aiContent: string;
  turnId?: string;
  /** Answer and skip count as a turn; repeat and end do not. */
  consumesTurn: boolean;
  /** The candidate ended the interview now. */
  endedEarly: boolean;
  interviewLocale: InterviewLocale;
};

export type CompleteTurnResult = {
  session: InterviewSession;
  /** This turn finished the session (it was open before). */
  finishedNow: boolean;
};

export class SessionRepository {
  async create(
    params: CreateSessionParams,
    db: Prisma.TransactionClient | PrismaClient = prisma,
  ): Promise<InterviewSession> {
    const {
      userId,
      resumeId,
      resumeName,
      level,
      interviewLocale,
      jobDescription,
    } = params;
    return db.interviewSession.create({
      data: {
        userId,
        resumeId,
        resumeName,
        level,
        jobDescription: jobDescription ?? null,
        interviewLocale,
        maxTurns: params.maxTurns ?? DEFAULT_MAX_TURNS,
      },
    });
  }

  async listByUserId(
    userId: number,
    params?: { skip: number; take: number },
  ): Promise<InterviewSessionWithFeedback[]> {
    return prisma.interviewSession.findMany({
      where: { userId },
      include: summaryInclude(userId),
      orderBy: { createdAt: "desc" },
      ...(params ? { skip: params.skip, take: params.take } : {}),
    });
  }

  async findById(id: string): Promise<InterviewSession | null> {
    return prisma.interviewSession.findUnique({
      where: { id },
    });
  }

  async findByIdAndUserId(
    id: string,
    userId: number,
  ): Promise<InterviewSession | null> {
    return prisma.interviewSession.findFirst({
      where: { id, userId },
    });
  }

  /**
   * Like `findByIdAndUserId`, but also loads the owner's rating of the session
   * and its structured evaluation.
   */
  async findWithFeedbackByIdAndUserId(
    id: string,
    userId: number,
  ): Promise<InterviewSessionWithFeedback | null> {
    return prisma.interviewSession.findFirst({
      where: { id, userId },
      include: summaryInclude(userId),
    });
  }

  async incrementTurnCount(id: string): Promise<InterviewSession> {
    return prisma.interviewSession.update({
      where: { id },
      data: { turnCount: { increment: 1 } },
    });
  }

  /**
   * Saves the interviewer's reply and settles the session in one
   * transaction, so a turn is never half-written:
   * - the turn count only moves while the session is open and below its
   *   limit (`maxTurns` includes the automatic "ready" turn), so a racing
   *   or repeated turn can never push it past the limit;
   * - "finished" is decided from the row as it is after that update, so a
   *   session that reached its limit is always marked finished.
   * `finishedNow` is true only for the turn that finished it.
   */
  async completeTurn(params: CompleteTurnParams): Promise<CompleteTurnResult> {
    const {
      sessionId,
      userId,
      aiContent,
      turnId,
      consumesTurn,
      endedEarly,
      interviewLocale,
    } = params;

    return prisma.$transaction(async (tx) => {
      await tx.interviewMessage.create({
        data: {
          sessionId,
          userId,
          role: "ai",
          content: aiContent,
          ...(turnId ? { turnId } : {}),
        },
      });

      if (consumesTurn) {
        await tx.interviewSession.updateMany({
          where: {
            id: sessionId,
            isFinished: false,
            turnCount: { lt: tx.interviewSession.fields.maxTurns },
          },
          data: { turnCount: { increment: 1 } },
        });
      }

      const current = await tx.interviewSession.findUniqueOrThrow({
        where: { id: sessionId },
      });

      const shouldFinish =
        !current.isFinished &&
        (endedEarly || current.turnCount >= current.maxTurns);

      if (!shouldFinish) {
        return { session: current, finishedNow: false };
      }

      const finished = await tx.interviewSession.update({
        where: { id: sessionId },
        data: {
          isFinished: true,
          endedEarly,
          interviewLocale,
          reviewGenerationStatus: "pending",
          reviewGenerationError: null,
        },
      });

      return { session: finished, finishedNow: true };
    });
  }

  async markFinished(
    id: string,
    interviewLocale: InterviewLocale,
    options: { endedEarly?: boolean } = {},
  ): Promise<InterviewSession> {
    return prisma.interviewSession.update({
      where: { id },
      data: {
        isFinished: true,
        endedEarly: options.endedEarly ?? false,
        interviewLocale,
        reviewGenerationStatus: "pending",
        reviewGenerationError: null,
      },
    });
  }

  async markReviewGenerationFailed(
    id: string,
    error: string,
  ): Promise<InterviewSession> {
    return prisma.interviewSession.update({
      where: { id },
      data: {
        reviewGenerationStatus: "failed",
        reviewGenerationError: error,
      },
    });
  }

  async markReviewGenerationReady(id: string): Promise<InterviewSession> {
    return prisma.interviewSession.update({
      where: { id },
      data: {
        reviewGenerationStatus: "ready",
        reviewGenerationError: null,
      },
    });
  }

  async markReviewGenerationPending(id: string): Promise<InterviewSession> {
    return prisma.interviewSession.update({
      where: { id },
      data: {
        reviewGenerationStatus: "pending",
        reviewGenerationError: null,
      },
    });
  }

  async deleteByIdAndUserId(
    id: string,
    userId: number,
  ): Promise<InterviewSession | null> {
    const row = await prisma.interviewSession.findFirst({
      where: { id, userId },
    });
    if (!row) return null;

    await prisma.interviewSession.delete({
      where: { id },
    });
    return row;
  }
}
