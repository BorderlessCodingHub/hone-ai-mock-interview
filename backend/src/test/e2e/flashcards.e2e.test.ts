import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import request from "supertest";
import type { Express } from "express";

import { createApp } from "@/config/app";
import prisma from "@/infrastructure/database";
import { authHeader, seedAuthenticatedUser } from "@/test/helpers/auth-helpers";
import { truncateTables } from "@/test/containers/truncate-tables";

async function seedReviewItem(userId: number, topic = "caching") {
  return prisma.reviewItem.create({
    data: {
      userId,
      topic,
      angle: "invalidation",
      description: "Practice cache invalidation.",
      priority: "high",
    },
  });
}

const DONE = {
  watch: false,
  understand: false,
  notes: true,
  alone: false,
  practice: false,
};

describe("Flashcards API E2E", () => {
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

  it("returns 401 without authentication", async () => {
    const response = await request(app).get("/api/review-items/flashcards");
    expect(response.status).toBe(401);
  });

  it("lists an automatic card per item plus the note cards, then schedules answers", async () => {
    const user = await seedAuthenticatedUser();
    const item = await seedReviewItem(user.userId);
    await seedReviewItem(user.userId, "queues");
    await request(app)
      .put(`/api/review-items/${item.id}/roadmap`)
      .set(authHeader(user.accessToken))
      .send({
        done: DONE,
        notes: {
          definition: "Hot data close to the reader.",
          example: "",
          tradeOff: "",
        },
      });

    const before = await request(app)
      .get("/api/review-items/flashcards")
      .set(authHeader(user.accessToken));
    expect(before.status).toBe(200);
    expect(before.body).toMatchObject({
      dueCount: 3,
      totalCards: 3,
      noteCards: 1,
      nextDueAt: null,
    });

    const answer = await request(app)
      .post("/api/review-items/flashcards/answers")
      .set(authHeader(user.accessToken))
      .send({
        reviewItemId: item.id,
        field: "definition",
        result: "remembered",
      });
    expect(answer.status).toBe(200);
    expect(answer.body.card).toMatchObject({
      reviewItemId: item.id,
      field: "definition",
      intervalDays: 1,
    });

    const after = await request(app)
      .get("/api/review-items/flashcards")
      .set(authHeader(user.accessToken));
    expect(after.body.dueCount).toBe(2);
    expect(after.body.nextDueAt).toBe(answer.body.card.dueAt);
  });

  it("returns 422 for an invalid answer", async () => {
    const user = await seedAuthenticatedUser();
    const item = await seedReviewItem(user.userId);

    const response = await request(app)
      .post("/api/review-items/flashcards/answers")
      .set(authHeader(user.accessToken))
      .send({ reviewItemId: item.id, field: "auto", result: "maybe" });

    expect(response.status).toBe(422);
  });

  it("returns 404 for another user's item or a note that does not exist", async () => {
    const owner = await seedAuthenticatedUser();
    const item = await seedReviewItem(owner.userId);
    const intruder = await seedAuthenticatedUser();

    const foreign = await request(app)
      .post("/api/review-items/flashcards/answers")
      .set(authHeader(intruder.accessToken))
      .send({ reviewItemId: item.id, field: "auto", result: "remembered" });
    const unknown = await request(app)
      .post("/api/review-items/flashcards/answers")
      .set(authHeader(owner.accessToken))
      .send({
        reviewItemId: randomUUID(),
        field: "auto",
        result: "remembered",
      });
    const emptyNote = await request(app)
      .post("/api/review-items/flashcards/answers")
      .set(authHeader(owner.accessToken))
      .send({ reviewItemId: item.id, field: "example", result: "remembered" });

    expect(foreign.status).toBe(404);
    expect(unknown.status).toBe(404);
    expect(emptyNote.status).toBe(404);
    expect(await prisma.flashcardReview.count()).toBe(0);

    const intruderList = await request(app)
      .get("/api/review-items/flashcards")
      .set(authHeader(intruder.accessToken));
    expect(intruderList.body.totalCards).toBe(0);
  });
});
