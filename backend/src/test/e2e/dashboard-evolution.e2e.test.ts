import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import request from "supertest";
import type { Express } from "express";

import { createApp } from "@/config/app";
import prisma from "@/infrastructure/database";
import { authHeader, seedAuthenticatedUser } from "@/test/helpers/auth-helpers";
import { truncateTables } from "@/test/containers/truncate-tables";

describe("Dashboard evolution API E2E", () => {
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

  it("requires authentication", async () => {
    const response = await request(app).get("/api/dashboard/evolution");
    expect(response.status).toBe(401);
  });

  it("returns the evolution with the weekly goal the user sets", async () => {
    const user = await seedAuthenticatedUser();

    const goal = await request(app)
      .patch("/api/users/me/weekly-goal")
      .set(authHeader(user.accessToken))
      .send({ weeklyGoal: 4 });
    expect(goal.status).toBe(200);
    expect(goal.body).toEqual({ weeklyGoal: 4 });

    const response = await request(app)
      .get("/api/dashboard/evolution?tz=America/Sao_Paulo")
      .set(authHeader(user.accessToken));

    expect(response.status).toBe(200);
    expect(response.body.weeklyGoal).toBe(4);
    expect(response.body.scores).toEqual({
      points: [],
      scoredCount: 0,
      trend: null,
      best: null,
      latestIsRecord: false,
    });
    expect(response.body.interviews.weeks).toHaveLength(8);
    expect(response.body.topics).toEqual({
      mastered: 0,
      inProgress: 0,
      learned: 0,
    });

    const me = await request(app)
      .get("/api/users/me")
      .set(authHeader(user.accessToken));
    expect(me.body.weeklyGoal).toBe(4);

    const cleared = await request(app)
      .patch("/api/users/me/weekly-goal")
      .set(authHeader(user.accessToken))
      .send({ weeklyGoal: null });
    expect(cleared.body).toEqual({ weeklyGoal: null });
  });

  it("rejects an unknown time zone and an out-of-range goal", async () => {
    const user = await seedAuthenticatedUser();

    const evolution = await request(app)
      .get("/api/dashboard/evolution?tz=Mars/Olympus")
      .set(authHeader(user.accessToken));
    expect(evolution.status).toBe(422);

    const goal = await request(app)
      .patch("/api/users/me/weekly-goal")
      .set(authHeader(user.accessToken))
      .send({ weeklyGoal: 99 });
    expect(goal.status).toBe(422);
  });
});
