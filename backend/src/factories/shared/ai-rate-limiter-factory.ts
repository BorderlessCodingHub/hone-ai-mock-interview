import type { RequestHandler } from "express";

import { makeAiRateLimiter as createAiRateLimiter } from "@/shared/middlewares/rate-limit-middleware";
import { makeRedisRateLimitStore } from "./redis-rate-limit-store";

export function makeAiRateLimiter(): RequestHandler {
  return createAiRateLimiter(makeRedisRateLimitStore("rl:ai:"));
}
