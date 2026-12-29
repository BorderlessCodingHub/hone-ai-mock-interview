import prisma from "@/infrastructure/database";
import type { ReviewSessionTurn } from "@/modules/review-sessions/types/review-session-record";
import { answeredTurnCount } from "@/modules/review-sessions/utils/review-session-turns";

import type { EvolutionSource } from "../service/evolution";

/** Read-only queries behind the dashboard evolution, one user at a time. */
export class EvolutionRepository {
  async loadSource(userId: number): Promise<EvolutionSource> {
    const [
      user,
      evaluations,
      finishedSessions,
      reviewItems,
      roadmaps,
      flashcardReviews,
      practices,
    ] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: { weeklyGoal: true },
      }),
      prisma.interviewEvaluation.findMany({
        where: { userId },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        select: {
          sessionId: true,
          level: true,
          rubric: true,
          questionsAnswered: true,
          endedEarly: true,
          createdAt: true,
          topicOutcomes: { select: { theme: true, outcome: true } },
        },
      }),
      prisma.interviewSession.findMany({
        where: { userId, isFinished: true },
        select: { level: true, createdAt: true },
      }),
      prisma.reviewItem.findMany({
        where: { userId },
        select: { id: true, status: true, learnedAt: true, createdAt: true },
      }),
      prisma.studyRoadmapProgress.findMany({
        where: { userId },
        select: {
          reviewItemId: true,
          watchDone: true,
          understandDone: true,
          notesDone: true,
          aloneDone: true,
          practiceDone: true,
          definitionNote: true,
          exampleNote: true,
          tradeOffNote: true,
          argumentDirect: true,
          argumentEvidence: true,
          argumentTradeOff: true,
          argumentWhenNot: true,
        },
      }),
      prisma.flashcardReview.findMany({
        where: { userId },
        select: { reviewItemId: true, createdAt: true, lastReviewedAt: true },
      }),
      prisma.reviewSessionItem.findMany({
        where: {
          reviewSession: { userId },
          reviewItemId: { not: null },
          skipped: false,
        },
        select: { reviewItemId: true, createdAt: true, turns: true },
      }),
    ]);

    return {
      weeklyGoal: user?.weeklyGoal ?? null,
      evaluations,
      finishedSessions,
      reviewItems,
      roadmaps,
      flashcardReviews,
      practices: practices.map((practice) => ({
        reviewItemId: practice.reviewItemId!,
        createdAt: practice.createdAt,
        answered: Array.isArray(practice.turns)
          ? answeredTurnCount(practice.turns as unknown as ReviewSessionTurn[])
          : 0,
      })),
    };
  }
}
