import prisma from "@/infrastructure/database";
import type { ReviewSessionTurn } from "@/modules/review-sessions/types/review-session-record";
import type {
  ReviewItemStatus,
  ReviewSessionStatus,
} from "../../../../prisma/generated/client";

export type LatestPracticeRecord = {
  reviewSessionId: string;
  sessionStatus: ReviewSessionStatus;
  skipped: boolean;
  turns: ReviewSessionTurn[];
  wentWell: string[];
  workOn: string[];
  suggestedStatus: ReviewItemStatus | null;
  createdAt: Date;
};

/** Read-only queries behind the topic page's practice and progress. */
export class TopicLoopRepository {
  /** The newest review session item of this topic in the user's sessions. */
  async findLatestPractice(
    userId: number,
    reviewItemId: string,
  ): Promise<LatestPracticeRecord | null> {
    const row = await prisma.reviewSessionItem.findFirst({
      where: { reviewItemId, reviewSession: { userId } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      include: { reviewSession: { select: { status: true } } },
    });
    if (!row) return null;
    return {
      reviewSessionId: row.reviewSessionId,
      sessionStatus: row.reviewSession.status,
      skipped: row.skipped,
      turns: Array.isArray(row.turns)
        ? (row.turns as unknown as ReviewSessionTurn[])
        : [],
      wentWell: row.wentWell,
      workOn: row.workOn,
      suggestedStatus: row.suggestedStatus,
      createdAt: row.createdAt,
    };
  }

  async hasFlashcardReview(
    userId: number,
    reviewItemId: string,
  ): Promise<boolean> {
    const row = await prisma.flashcardReview.findFirst({
      where: { userId, reviewItemId },
      select: { id: true },
    });
    return row !== null;
  }
}
