import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import request from "supertest";
import type { Express } from "express";

import { createApp } from "@/config/app";
import prisma from "@/infrastructure/database";
import { authHeader, seedAuthenticatedUser } from "@/test/helpers/auth-helpers";
import { truncateTables } from "@/test/containers/truncate-tables";

async function seedLinkedTopic(userId: number) {
  const session = await prisma.interviewSession.create({
    data: { userId, level: "mid", maxTurns: 5 },
  });
  const weakAnswer = await prisma.weakAnswer.create({
    data: {
      userId,
      sessionId: session.id,
      question: "How do you invalidate a cache after a write?",
      userAnswer: "I set a TTL.",
      evaluation: "incomplete",
      feedback: "Explain write-through and delete-on-write.",
      topic: "caching",
      priority: "high",
      strongerAnswer: ["Start with the direct answer.", "Name the trade-off."],
    },
  });
  const item = await prisma.reviewItem.create({
    data: {
      userId,
      sessionId: session.id,
      topic: "caching",
      angle: "write-path invalidation",
      description: "Practice invalidation.",
      priority: "high",
      sourceQuestion: weakAnswer.question,
      weakAnswerId: weakAnswer.id,
    },
  });
  return { session, weakAnswer, item };
}

describe("Topic learning loop API E2E", () => {
  let app: Express;

  beforeAll(async () => {
    app = await createApp();
  });

  beforeEach(async () => {
    await truncateTables();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("lists the item with its linked weak answer and stronger answer", async () => {
    const user = await seedAuthenticatedUser();
    const { weakAnswer, item } = await seedLinkedTopic(user.userId);

    const response = await request(app)
      .get("/api/review-items")
      .set(authHeader(user.accessToken));

    expect(response.status).toBe(200);
    const listed = response.body.reviewItems.find(
      (entry: { id: string }) => entry.id === item.id,
    );
    expect(listed.weakAnswer).toEqual({
      id: weakAnswer.id,
      question: "How do you invalidate a cache after a write?",
      userAnswer: "I set a TTL.",
      evaluation: "incomplete",
      feedback: "Explain write-through and delete-on-write.",
      topic: "caching",
      strongerAnswer: ["Start with the direct answer.", "Name the trade-off."],
    });
  });

  it("saves the argument with the roadmap and returns the topic loop", async () => {
    const user = await seedAuthenticatedUser();
    const { item } = await seedLinkedTopic(user.userId);
    const argument = {
      direct: "Delete the key on write.",
      evidence: "",
      tradeOff: "A cold read after each write.",
      whenNot: "",
    };

    const put = await request(app)
      .put(`/api/review-items/${item.id}/roadmap`)
      .set(authHeader(user.accessToken))
      .send({
        done: {
          watch: false,
          understand: false,
          notes: false,
          alone: false,
          practice: false,
        },
        notes: { definition: "", example: "", tradeOff: "" },
        argument,
      });
    expect(put.status).toBe(200);
    expect(put.body.roadmap.argument).toEqual(argument);

    const loop = await request(app)
      .get(`/api/review-items/${item.id}/loop`)
      .set(authHeader(user.accessToken));
    expect(loop.status).toBe(200);
    expect(loop.body).toEqual({ practice: null, flashcardsReviewed: false });

    const cards = await request(app)
      .get("/api/review-items/flashcards")
      .set(authHeader(user.accessToken));
    expect(cards.status).toBe(200);
    expect(
      cards.body.cards
        .filter((card: { reviewItemId: string }) => card.reviewItemId === item.id)
        .map((card: { field: string }) => card.field),
    ).toEqual(["argument", "question", "auto"]);
  });

  it("returns 404 for someone else's topic loop", async () => {
    const owner = await seedAuthenticatedUser();
    const { item } = await seedLinkedTopic(owner.userId);
    const other = await seedAuthenticatedUser({ email: `other-${randomUUID()}@example.com` });

    const response = await request(app)
      .get(`/api/review-items/${item.id}/loop`)
      .set(authHeader(other.accessToken));

    expect(response.status).toBe(404);
  });
});
