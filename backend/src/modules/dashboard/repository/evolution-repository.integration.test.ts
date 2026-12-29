import { afterAll, afterEach, describe, expect, it } from "vitest";

import prisma from "@/infrastructure/database";
import { disconnectDatabase, resetDatabase } from "@/test/integration/helpers";

import { EvolutionService } from "../service/evolution-service";
import { EvolutionRepository } from "./evolution-repository";

const rubric = (score: number) => {
  const criterion = { score, evidence: "" };
  return {
    answersTheQuestion: criterion,
    evidenceAndImpact: criterion,
    tradeOffs: criterion,
    technicalDepth: criterion,
    structureAndClarity: criterion,
  };
};

async function seedUser(email: string) {
  return prisma.user.create({
    data: { name: "Maya Okafor", email, password: "hashed", weeklyGoal: 3 },
  });
}

async function seedEvaluatedInterview(
  userId: number,
  createdAt: Date,
  score: number,
  theme: { theme: string; outcome: "missed" | "partial" | "covered" },
) {
  const session = await prisma.interviewSession.create({
    data: { userId, level: "mid", maxTurns: 5, isFinished: true, createdAt },
  });
  await prisma.interviewEvaluation.create({
    data: {
      sessionId: session.id,
      userId,
      level: "mid",
      rubric: rubric(score),
      questionsAnswered: 4,
      questionsSkipped: 0,
      createdAt,
      topicOutcomes: {
        create: [
          {
            userId,
            theme: theme.theme,
            topicLabel: "Cache",
            outcome: theme.outcome,
          },
        ],
      },
    },
  });
  return session;
}

describe("dashboard evolution (integration)", () => {
  const service = new EvolutionService(
    new EvolutionRepository(),
    () => new Date("2026-12-29T15:00:00Z"),
  );

  afterEach(() => resetDatabase());
  afterAll(() => disconnectDatabase());

  it("aggregates one user's stored data and nobody else's", async () => {
    const user = await seedUser("evolution@example.com");
    const other = await seedUser("other-evolution@example.com");

    const first = await seedEvaluatedInterview(
      user.id,
      new Date("2026-12-10T12:00:00Z"),
      2,
      { theme: "caching", outcome: "missed" },
    );
    await seedEvaluatedInterview(user.id, new Date("2026-12-28T12:00:00Z"), 4, {
      theme: "caching",
      outcome: "covered",
    });
    await seedEvaluatedInterview(
      other.id,
      new Date("2026-12-28T12:00:00Z"),
      5,
      { theme: "testing", outcome: "covered" },
    );

    const item = await prisma.reviewItem.create({
      data: {
        userId: user.id,
        sessionId: first.id,
        topic: "caching",
        angle: "invalidation",
        description: "Practice invalidation.",
        priority: "high",
        createdAt: new Date("2026-12-10T13:00:00Z"),
      },
    });
    await prisma.studyRoadmapProgress.create({
      data: {
        userId: user.id,
        reviewItemId: item.id,
        watchDone: true,
        argumentDirect: "Delete the key on write.",
      },
    });
    await prisma.flashcardReview.create({
      data: {
        userId: user.id,
        reviewItemId: item.id,
        field: "auto",
        intervalDays: 3,
        dueAt: new Date("2026-12-31T12:00:00Z"),
        lastReviewedAt: new Date("2026-12-28T12:00:00Z"),
        createdAt: new Date("2026-12-20T12:00:00Z"),
      },
    });
    const reviewSession = await prisma.reviewSession.create({
      data: { userId: user.id, status: "completed" },
    });
    await prisma.reviewSessionItem.create({
      data: {
        reviewSessionId: reviewSession.id,
        reviewItemId: item.id,
        order: 0,
        topic: "caching",
        angle: "invalidation",
        description: "Practice invalidation.",
        currentPriority: "high",
        turns: [{ question: "How?", answer: "Delete on write." }],
        createdAt: new Date("2026-12-22T12:00:00Z"),
      },
    });

    const result = await service.getForUser(user.id, "UTC");

    expect(result.weeklyGoal).toBe(3);
    expect(result.scores.points.map((point) => point.score)).toEqual([25, 75]);
    expect(result.scores.trend).toMatchObject({
      level: "mid",
      first: 25,
      latest: 75,
      count: 2,
    });
    expect(result.scores.latestIsRecord).toBe(true);
    expect(result.interviews.thisWeek).toBe(1);
    expect(result.reviewItems).toMatchObject({
      generated: 1,
      reviewed: 1,
      learned: 0,
    });
    expect(result.flashcards.cardsInRotation).toBe(1);
    expect(result.themes).toEqual([
      { theme: "caching", interviews: 2, first: "missed", latest: "covered" },
    ]);
    expect(result.topics).toEqual({ mastered: 1, inProgress: 0, learned: 0 });
  });

  it("returns an empty evolution for a user with no data", async () => {
    const user = await seedUser("empty-evolution@example.com");
    const result = await service.getForUser(user.id);
    expect(result.scores.points).toEqual([]);
    expect(result.scores.trend).toBeNull();
    expect(result.reviewItems.generated).toBe(0);
  });
});
