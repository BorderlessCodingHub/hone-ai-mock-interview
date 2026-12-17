import { randomUUID } from "node:crypto";

import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import request from "supertest";
import type { Express } from "express";

import prisma from "@/infrastructure/database";

const INTERNAL_SECRET = "test-internal-auth-sync-secret-min-32-chars";

async function flushInternalRateLimitKeys(): Promise<void> {
  const { redisConnection } =
    await import("@/infrastructure/queue/resume-queue");
  const redis = redisConnection as import("ioredis").default;
  const keys = await redis.keys("rl:internal:*");
  if (keys.length > 0) {
    await redis.del(...keys);
  }
}

function register(app: Express, secret: string) {
  return request(app)
    .post("/internal/borderless-sessions")
    .set("X-Internal-Auth-Secret", secret)
    .send({
      accessToken: `opaque-${randomUUID()}`,
      externalId: `ext-${randomUUID()}`,
      email: `internal-${randomUUID()}@example.com`,
      expiresIn: 600,
    });
}

describe("Internal routes rate limit E2E", () => {
  const previousMax = process.env.RATE_LIMIT_INTERNAL_MAX;
  const previousWindow = process.env.RATE_LIMIT_INTERNAL_WINDOW_MS;
  let app: Express;

  beforeEach(async () => {
    process.env.RATE_LIMIT_INTERNAL_MAX = "3";
    process.env.RATE_LIMIT_INTERNAL_WINDOW_MS = "60000";
    vi.resetModules();
    await flushInternalRateLimitKeys();
    const { createApp } = await import("@/config/app");
    app = await createApp();
  });

  afterEach(async () => {
    await flushInternalRateLimitKeys();
    process.env.RATE_LIMIT_INTERNAL_MAX = previousMax;
    process.env.RATE_LIMIT_INTERNAL_WINDOW_MS = previousWindow;
    vi.resetModules();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("returns 429 on /internal/* after the configured failed requests", async () => {
    for (let i = 0; i < 3; i++) {
      await register(app, "wrong-secret").expect(401);
    }

    const blocked = await register(app, "wrong-secret");
    expect(blocked.status).toBe(429);
    expect(blocked.body).toEqual({
      message: "Too many requests, please try again later.",
    });

    const blockedDelete = await request(app)
      .delete("/internal/borderless-sessions")
      .set("X-Internal-Auth-Secret", INTERNAL_SECRET)
      .send({ accessToken: "opaque-x" });
    expect(blockedDelete.status).toBe(429);
  });

  it("does not count successful session syncs", async () => {
    for (let i = 0; i < 5; i++) {
      await register(app, INTERNAL_SECRET).expect(204);
    }

    await register(app, "wrong-secret").expect(401);
  });
});
