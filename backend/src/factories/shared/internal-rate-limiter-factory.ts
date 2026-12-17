import type { RequestHandler } from "express";

import { makeInternalRateLimiter as createInternalRateLimiter } from "@/shared/middlewares/rate-limit-middleware";
import { makeRedisRateLimitStore } from "./redis-rate-limit-store";

export function makeInternalRateLimiter(): RequestHandler {
  return createInternalRateLimiter(makeRedisRateLimitStore("rl:internal:"));
}
