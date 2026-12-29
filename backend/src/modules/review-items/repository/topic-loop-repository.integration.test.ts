import { afterAll, afterEach, describe, expect, it } from "vitest";
import prisma from "@/infrastructure/database";
import { ReviewRepository } from "@/modules/interview/repository/review-repository";
import { WeakAnswerRepository } from "@/modules/interview/repository/weak-answer-repository";
import { WeakAnswerLinker } from "@/modules/review-items/linking/weak-answer-linker";
import { disconnectDatabase, resetDatabase } from "@/test/integration/helpers";
import { StudyRoadmapRepository } from "./study-roadmap-repository";
import { TopicLoopRepository } from "./topic-loop-repository";

async function seed() {
  const user = await prisma.user.create({
    data: {
      name: "Maya Okafor",
      email: "topic-loop@example.com",
      password: "hashed-password",
    },
  });
  const session = await prisma.interviewSession.create({
    data: { userId: user.id, level: "mid", maxTurns: 5 },
  });
  return { user, session };
}

describe("topic learning loop persistence (integration)", () => {
  const reviewRepository = new ReviewRepository();
  const weakAnswerRepository = new WeakAnswerRepository();

  afterEach(() => resetDatabase());
  afterAll(() => disconnectDatabase());

  it("stores the stronger answer and links the item by its question without touching updatedAt", async () => {
    const { user, session } = await seed();
    const item = await reviewRepository.upsert({
      userId: user.id,
      sessionId: session.id,
      topic: "Caching",
      angle: "invalidation",
      description: "Practice invalidation.",
      priority: "high",
      sourceQuestion: "How do you invalidate a cache after a write?",
    });
    await weakAnswerRepository.createMany([
      {
        userId: user.id,
        sessionId: session.id,
        question: "How do you invalidate a cache after a write?",
        userAnswer: "I set a TTL.",
        evaluation: "incomplete",
        feedback: "Explain write-through.",
        topic: "caching",
        priority: "high",
        strongerAnswer: ["Start with the direct answer.", "Name the trade-off."],
      },
    ]);

    await new WeakAnswerLinker(reviewRepository, weakAnswerRepository).linkSession(
      user.id,
      session.id,
    );

    const [answer] = await weakAnswerRepository.listByUserId(user.id);
    expect(answer?.strongerAnswer).toEqual([
      "Start with the direct answer.",
      "Name the trade-off.",
    ]);
    const [linked] = await reviewRepository.listByUserId(user.id);
    expect(linked?.weakAnswerId).toBe(answer?.id);
    expect(linked?.sourceQuestion).toBe(
      "How do you invalidate a cache after a write?",
    );
    expect(linked?.updatedAt.getTime()).toBe(item.updatedAt.getTime());

    // A second run is a no-op; deleting the answer clears the link.
    await new WeakAnswerLinker(reviewRepository, weakAnswerRepository).linkSession(
      user.id,
      session.id,
    );
    await weakAnswerRepository.deleteByIdAndUserId(answer!.id, user.id);
    const [afterDelete] = await reviewRepository.listByUserId(user.id);
    expect(afterDelete?.weakAnswerId).toBeNull();
  });

  it("keeps the stored argument when an older client saves without it", async () => {
    const { user, session } = await seed();
    const item = await reviewRepository.upsert({
      userId: user.id,
      sessionId: session.id,
      topic: "queues",
      angle: "backpressure",
      description: "Practice backpressure.",
      priority: "medium",
    });
    const roadmaps = new StudyRoadmapRepository();
    const done = {
      watch: false,
      understand: false,
      notes: false,
      alone: false,
      practice: false,
    };
    const notes = { definition: "", example: "", tradeOff: "" };
    const argument = {
      direct: "Slow the producer down.",
      evidence: "",
      tradeOff: "Higher latency.",
      whenNot: "",
    };

    await roadmaps.upsert(user.id, item.id, { done, notes, argument });
    const saved = await roadmaps.upsert(user.id, item.id, {
      done: { ...done, watch: true },
      notes,
    });

    expect(saved.argument).toEqual(argument);
    expect(saved.done.watch).toBe(true);
  });

  it("finds the latest practice of the topic and whether its flashcards were reviewed", async () => {
    const { user, session } = await seed();
    const item = await reviewRepository.upsert({
      userId: user.id,
      sessionId: session.id,
      topic: "indexes",
      angle: "composite order",
      description: "Practice composite indexes.",
      priority: "low",
    });
    const repository = new TopicLoopRepository();
    expect(await repository.findLatestPractice(user.id, item.id)).toBeNull();
    expect(await repository.hasFlashcardReview(user.id, item.id)).toBe(false);

    const createPractice = (answer: string) =>
      prisma.reviewSession.create({
        data: {
          userId: user.id,
          status: "pending_review",
          items: {
            create: {
              reviewItemId: item.id,
              order: 0,
              topic: item.topic,
              angle: item.angle,
              description: item.description,
              currentPriority: "low",
              turns: [{ question: "Q", answer, kind: "answer" }],
              suggestedStatus: "learned",
              wentWell: ["Clear."],
            },
          },
        },
      });
    await createPractice("First try.");
    await new Promise((resolve) => setTimeout(resolve, 10));
    const latest = await createPractice("Second try.");
    await prisma.flashcardReview.create({
      data: {
        userId: user.id,
        reviewItemId: item.id,
        field: "auto",
        intervalDays: 1,
        dueAt: new Date(),
        lastReviewedAt: new Date(),
      },
    });

    const practice = await repository.findLatestPractice(user.id, item.id);
    expect(practice).toMatchObject({
      reviewSessionId: latest.id,
      sessionStatus: "pending_review",
      suggestedStatus: "learned",
      wentWell: ["Clear."],
      turns: [{ question: "Q", answer: "Second try.", kind: "answer" }],
    });
    expect(await repository.hasFlashcardReview(user.id, item.id)).toBe(true);
    expect(await repository.findLatestPractice(user.id + 1, item.id)).toBeNull();
  });
});
