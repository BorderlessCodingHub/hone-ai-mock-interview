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

const roadmap = {
  done: {
    watch: true,
    understand: false,
    notes: true,
    alone: false,
    practice: false,
  },
  notes: {
    definition: "A cache keeps hot data close to the reader.",
    example: "",
    tradeOff: "Stale reads after writes.",
  },
};

describe("Study roadmap API E2E", () => {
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
    const response = await request(app).get(
      `/api/review-items/${randomUUID()}/roadmap`,
    );

    expect(response.status).toBe(401);
  });

  it("returns a null roadmap before anything is saved", async () => {
    const user = await seedAuthenticatedUser();
    const item = await seedReviewItem(user.userId);

    const response = await request(app)
      .get(`/api/review-items/${item.id}/roadmap`)
      .set(authHeader(user.accessToken));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ roadmap: null });
  });

  it("saves the roadmap, reads it back and includes it in the list", async () => {
    const user = await seedAuthenticatedUser();
    const item = await seedReviewItem(user.userId);
    const other = await seedReviewItem(user.userId, "queues");

    const put = await request(app)
      .put(`/api/review-items/${item.id}/roadmap`)
      .set(authHeader(user.accessToken))
      .send(roadmap);

    expect(put.status).toBe(200);
    expect(put.body.roadmap).toMatchObject(roadmap);
    expect(typeof put.body.roadmap.updatedAt).toBe("string");

    const get = await request(app)
      .get(`/api/review-items/${item.id}/roadmap`)
      .set(authHeader(user.accessToken));
    expect(get.body.roadmap).toMatchObject(roadmap);

    const list = await request(app)
      .get("/api/review-items/")
      .set(authHeader(user.accessToken));
    const byId = Object.fromEntries(
      (list.body.reviewItems as { id: string; roadmap: unknown }[]).map(
        (entry) => [entry.id, entry.roadmap],
      ),
    );
    expect(byId[item.id]).toMatchObject(roadmap);
    expect(byId[other.id]).toBeNull();
  });

  it("returns 422 for a note over 2000 characters", async () => {
    const user = await seedAuthenticatedUser();
    const item = await seedReviewItem(user.userId);

    const response = await request(app)
      .put(`/api/review-items/${item.id}/roadmap`)
      .set(authHeader(user.accessToken))
      .send({
        ...roadmap,
        notes: { ...roadmap.notes, example: "a".repeat(2_001) },
      });

    expect(response.status).toBe(422);
  });

  it("returns 404 for an item that does not exist", async () => {
    const user = await seedAuthenticatedUser();

    const response = await request(app)
      .put(`/api/review-items/${randomUUID()}/roadmap`)
      .set(authHeader(user.accessToken))
      .send(roadmap);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: "Review item not found" });
  });

  it("returns 404 for another user's item, without reading or writing it", async () => {
    const owner = await seedAuthenticatedUser();
    const item = await seedReviewItem(owner.userId);
    await request(app)
      .put(`/api/review-items/${item.id}/roadmap`)
      .set(authHeader(owner.accessToken))
      .send(roadmap);
    const intruder = await seedAuthenticatedUser();

    const get = await request(app)
      .get(`/api/review-items/${item.id}/roadmap`)
      .set(authHeader(intruder.accessToken));
    const put = await request(app)
      .put(`/api/review-items/${item.id}/roadmap`)
      .set(authHeader(intruder.accessToken))
      .send({ ...roadmap, notes: { ...roadmap.notes, definition: "" } });

    expect(get.status).toBe(404);
    expect(put.status).toBe(404);
    const stored = await prisma.studyRoadmapProgress.findMany();
    expect(stored).toHaveLength(1);
    expect(stored[0]?.userId).toBe(owner.userId);
    expect(stored[0]?.definitionNote).toBe(roadmap.notes.definition);
  });
});
