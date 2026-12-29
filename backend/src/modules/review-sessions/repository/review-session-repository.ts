import prisma from "@/infrastructure/database";
import type { ReviewPriority } from "@/modules/interview/validations/interview-schemas";
import type {
  ReviewSessionItemRecord,
  ReviewSessionRecord,
  ReviewSessionTurn,
} from "@/modules/review-sessions/types/review-session-record";
import { isItemReviewable } from "@/modules/review-sessions/utils/review-session-turns";
import type { InterviewLocale } from "@/shared";
import type {
  ReviewItemStatus,
  ReviewSession as PrismaReviewSession,
  ReviewSessionItem as PrismaReviewSessionItem,
  ReviewSessionStatus,
  Prisma,
  PrismaClient,
} from "../../../../prisma/generated/client";

export type CreateReviewSessionItemInput = {
  reviewItemId: string;
  topic: string;
  angle: string;
  description: string;
  currentPriority: ReviewPriority;
  /** The interviewer question behind the item; null/absent when unknown. */
  originalQuestion?: string | null;
};

export type ReviewSessionSuggestion = {
  status: ReviewItemStatus;
  priority: ReviewPriority | null;
  wentWell?: string[];
  workOn?: string[];
};

export type ReviewSessionConfirmation = {
  status: ReviewItemStatus;
  priority: ReviewPriority | null;
};

function parseTurns(value: Prisma.JsonValue): ReviewSessionTurn[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value as ReviewSessionTurn[];
}

function toReviewSessionItemRecord(
  row: PrismaReviewSessionItem,
): ReviewSessionItemRecord {
  return {
    id: row.id,
    reviewSessionId: row.reviewSessionId,
    reviewItemId: row.reviewItemId,
    order: row.order,
    topic: row.topic,
    angle: row.angle,
    description: row.description,
    originalQuestion: row.originalQuestion,
    currentPriority: row.currentPriority as ReviewPriority,
    turns: parseTurns(row.turns),
    pendingQuestion: row.pendingQuestion,
    skipped: row.skipped,
    suggestedStatus: row.suggestedStatus,
    suggestedPriority: row.suggestedPriority as ReviewPriority | null,
    wentWell: row.wentWell,
    workOn: row.workOn,
    confirmedStatus: row.confirmedStatus,
    confirmedPriority: row.confirmedPriority as ReviewPriority | null,
    confirmedAt: row.confirmedAt,
    createdAt: row.createdAt,
  };
}

type ReviewSessionWithItems = PrismaReviewSession & {
  items: PrismaReviewSessionItem[];
};

function toReviewSessionRecord(
  row: ReviewSessionWithItems,
): ReviewSessionRecord {
  return {
    id: row.id,
    userId: row.userId,
    status: row.status,
    interviewLocale: row.interviewLocale,
    endedEarly: row.endedEarly,
    createdAt: row.createdAt,
    evaluatedAt: row.evaluatedAt,
    completedAt: row.completedAt,
    items: row.items.map(toReviewSessionItemRecord),
  };
}

export class ReviewSessionRepository {
  async create(
    userId: number,
    items: CreateReviewSessionItemInput[],
    interviewLocale: InterviewLocale,
    db: Prisma.TransactionClient | PrismaClient = prisma,
  ): Promise<ReviewSessionRecord> {
    const row = await db.reviewSession.create({
      data: {
        userId,
        interviewLocale,
        items: {
          create: items.map((item, index) => ({
            reviewItemId: item.reviewItemId,
            topic: item.topic,
            angle: item.angle,
            description: item.description,
            originalQuestion: item.originalQuestion ?? null,
            currentPriority: item.currentPriority,
            order: index,
          })),
        },
      },
      include: {
        items: { orderBy: { order: "asc" } },
      },
    });

    return toReviewSessionRecord(row);
  }

  async findByIdAndUserId(
    sessionId: string,
    userId: number,
  ): Promise<ReviewSessionRecord | null> {
    const row = await prisma.reviewSession.findFirst({
      where: { id: sessionId, userId },
      include: {
        items: { orderBy: { order: "asc" } },
      },
    });

    return row ? toReviewSessionRecord(row) : null;
  }

  async findManyByUserId(params: {
    userId: number;
    statuses: ReviewSessionStatus[];
    skip: number;
    take: number;
  }): Promise<ReviewSessionRecord[]> {
    const rows = await prisma.reviewSession.findMany({
      where: {
        userId: params.userId,
        status: { in: params.statuses },
        items: { some: {} },
      },
      orderBy: [
        { completedAt: { sort: "desc", nulls: "last" } },
        { createdAt: "desc" },
      ],
      skip: params.skip,
      take: params.take,
      include: {
        items: { orderBy: { order: "asc" } },
      },
    });

    return rows.map(toReviewSessionRecord);
  }

  /**
   * Appends a turn and, by default, clears the pending question. A repeat
   * keeps it (`keepPendingQuestion`); a skip also marks the item skipped.
   */
  async appendTurn(
    itemId: string,
    turn: ReviewSessionTurn,
    options: { keepPendingQuestion?: boolean; markSkipped?: boolean } = {},
  ): Promise<void> {
    const item = await prisma.reviewSessionItem.findUnique({
      where: { id: itemId },
      select: { turns: true },
    });
    if (!item) {
      return;
    }

    const turns = [...parseTurns(item.turns), turn];

    await prisma.reviewSessionItem.update({
      where: { id: itemId },
      data: {
        turns,
        ...(options.keepPendingQuestion ? {} : { pendingQuestion: null }),
        ...(options.markSkipped ? { skipped: true } : {}),
      },
    });
  }

  async setPendingQuestion(
    itemId: string,
    question: string | null,
  ): Promise<void> {
    await prisma.reviewSessionItem.update({
      where: { id: itemId },
      data: { pendingQuestion: question },
    });
  }

  async saveSuggestions(
    itemId: string,
    suggestion: ReviewSessionSuggestion | null,
  ): Promise<void> {
    await prisma.reviewSessionItem.update({
      where: { id: itemId },
      data: {
        suggestedStatus: suggestion?.status ?? null,
        suggestedPriority: suggestion?.priority ?? null,
        wentWell: suggestion?.wentWell ?? [],
        workOn: suggestion?.workOn ?? [],
      },
    });
  }

  /**
   * Stores an evaluation only when the item has none yet, so an evaluation
   * that finishes late never replaces one already saved for the item.
   * Returns whether it was stored.
   */
  async saveSuggestionsIfMissing(
    itemId: string,
    suggestion: ReviewSessionSuggestion,
  ): Promise<boolean> {
    const { count } = await prisma.reviewSessionItem.updateMany({
      where: { id: itemId, suggestedStatus: null },
      data: {
        suggestedStatus: suggestion.status,
        suggestedPriority: suggestion.priority,
        wentWell: suggestion.wentWell ?? [],
        workOn: suggestion.workOn ?? [],
      },
    });
    return count > 0;
  }

  async markPendingReview(
    sessionId: string,
    interviewLocale: InterviewLocale,
  ): Promise<void> {
    await prisma.reviewSession.update({
      where: { id: sessionId },
      data: {
        status: "pending_review",
        interviewLocale,
        evaluatedAt: new Date(),
      },
    });
  }

  /**
   * Records that the learner ended the session early. Saved before the
   * evaluation runs, so a resumed request finishes the evaluation instead of
   * asking another question.
   */
  async markEndedEarly(sessionId: string): Promise<void> {
    await prisma.reviewSession.update({
      where: { id: sessionId },
      data: { endedEarly: true },
    });
  }

  /**
   * Finishes a session that has nothing to review (every item skipped, or
   * ended before any answer): it goes straight to `completed`.
   */
  async markCompletedWithoutReview(
    sessionId: string,
    interviewLocale: InterviewLocale,
  ): Promise<void> {
    const now = new Date();
    await prisma.reviewSession.update({
      where: { id: sessionId },
      data: {
        status: "completed",
        interviewLocale,
        evaluatedAt: now,
        completedAt: now,
      },
    });
  }

  async confirmItem(
    itemId: string,
    confirmed: ReviewSessionConfirmation,
  ): Promise<void> {
    await prisma.reviewSessionItem.update({
      where: { id: itemId },
      data: {
        confirmedStatus: confirmed.status,
        confirmedPriority: confirmed.priority,
        confirmedAt: new Date(),
      },
    });
  }

  async markCompletedIfAllConfirmed(sessionId: string): Promise<boolean> {
    const session = await prisma.reviewSession.findUnique({
      where: { id: sessionId },
      include: { items: true },
    });
    if (!session || session.items.length === 0) {
      return false;
    }

    // Skipped and unanswered items are never applied, so they never block
    // the session from completing.
    const allConfirmed = session.items
      .map(toReviewSessionItemRecord)
      .filter(isItemReviewable)
      .every((item) => item.confirmedStatus !== null);
    if (!allConfirmed) {
      return false;
    }

    await prisma.reviewSession.update({
      where: { id: sessionId },
      data: {
        status: "completed",
        completedAt: new Date(),
      },
    });

    return true;
  }

  async deleteByIdAndUserId(
    sessionId: string,
    userId: number,
  ): Promise<boolean> {
    const row = await prisma.reviewSession.findFirst({
      where: { id: sessionId, userId },
      select: { id: true },
    });
    if (!row) return false;

    await prisma.reviewSession.delete({
      where: { id: sessionId },
    });
    return true;
  }
}
