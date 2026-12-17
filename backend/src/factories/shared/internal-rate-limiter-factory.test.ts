import type { RequestHandler } from "express";
import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createInternalRateLimiterMock: vi.fn(),
  redisStoreOptions: [] as Array<{ prefix?: string }>,
}));

vi.mock("@/infrastructure/queue/resume-queue", () => ({
  redisConnection: { call: vi.fn() },
}));

vi.mock("rate-limit-redis", () => ({
  RedisStore: class MockRedisStore {
    constructor(options: { prefix?: string }) {
      mocks.redisStoreOptions.push(options);
    }
  },
}));

vi.mock("@/shared/middlewares/rate-limit-middleware", () => ({
  makeInternalRateLimiter: mocks.createInternalRateLimiterMock,
}));

import { makeInternalRateLimiter } from "./internal-rate-limiter-factory";

describe("makeInternalRateLimiter factory", () => {
  it("builds the limiter on a Redis store with prefix rl:internal:", () => {
    const stubHandler = vi.fn() as unknown as RequestHandler;
    mocks.createInternalRateLimiterMock.mockReturnValue(stubHandler);

    const limiter = makeInternalRateLimiter();

    expect(mocks.redisStoreOptions).toHaveLength(1);
    expect(mocks.redisStoreOptions[0]?.prefix).toBe("rl:internal:");
    expect(mocks.createInternalRateLimiterMock).toHaveBeenCalledOnce();
    expect(limiter).toBe(stubHandler);
  });
});
