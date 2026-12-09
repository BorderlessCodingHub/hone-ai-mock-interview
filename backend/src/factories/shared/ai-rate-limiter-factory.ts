import type Redis from "ioredis";
import type { RequestHandler } from "express";
import { RedisStore, type RedisReply } from "rate-limit-redis";

import { redisConnection } from "@/infrastructure/queue/resume-queue";
import { makeAiRateLimiter as createAiRateLimiter } from "@/shared/middlewares/rate-limit-middleware";

/**
 * The shared queue connection retries forever while Redis is down, which
 * would hang the request instead of failing it; give up after this long so
 * the limiter can let the request through (passOnStoreError).
 */
const STORE_COMMAND_TIMEOUT_MS = 2_000;

export function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`Rate limit store did not answer within ${ms}ms`)),
      ms,
    );
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export function makeAiRateLimiter(): RequestHandler {
  const store = new RedisStore({
    sendCommand: (command, ...args) =>
      withTimeout(
        (redisConnection as Redis).call(
          command,
          ...args,
        ) as Promise<RedisReply>,
        STORE_COMMAND_TIMEOUT_MS,
      ),
    prefix: "rl:ai:",
  });

  return createAiRateLimiter(store);
}
