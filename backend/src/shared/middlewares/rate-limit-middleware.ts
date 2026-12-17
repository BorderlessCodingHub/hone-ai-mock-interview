import { env } from "@/config/env";
import type { Request, RequestHandler } from "express";
import rateLimit, { type Logger, type Store } from "express-rate-limit";

import { logger } from "../logger";

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Routes express-rate-limit's own logs (e.g. store failures) to our logger. */
const rateLimitLogger: Logger = {
  error: (error, message) =>
    logger.error(message ?? "Rate limiter error", { error: describe(error) }),
  warn: (error, message) =>
    logger.warn(message ?? "Rate limiter warning", { error: describe(error) }),
};

export const authRateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.RATE_LIMIT_MAX,
  message: { message: "Too many requests, please try again later." },
  standardHeaders: true,
  legacyHeaders: false,
});

export function aiRateLimitKeyGenerator(req: Request): string {
  if (req.userId === undefined) {
    throw new Error("aiRateLimiter: req.userId is not set");
  }
  return String(req.userId);
}

export function makeAiRateLimiter(store: Store): RequestHandler {
  return rateLimit({
    windowMs: env.RATE_LIMIT_AI_WINDOW_MS,
    max: env.RATE_LIMIT_AI_MAX,
    message: { message: "Too many requests, please try again later." },
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: aiRateLimitKeyGenerator,
    store,
    // A broken counter store (Redis down) must not turn every AI request
    // into a 500: the request goes through unlimited and the error is logged.
    passOnStoreError: true,
    logger: rateLimitLogger,
  });
}

/**
 * Per-IP limiter for the server-to-server `/internal/*` routes. Only failed
 * requests (status >= 400) count, so the frontend server's normal session
 * sync traffic, which all comes from one address, is never throttled.
 */
export function makeInternalRateLimiter(store: Store): RequestHandler {
  return rateLimit({
    windowMs: env.RATE_LIMIT_INTERNAL_WINDOW_MS,
    max: env.RATE_LIMIT_INTERNAL_MAX,
    message: { message: "Too many requests, please try again later." },
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    store,
    passOnStoreError: true,
    logger: rateLimitLogger,
  });
}
