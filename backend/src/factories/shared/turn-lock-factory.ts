import Redis from "ioredis";

import { env } from "@/config/env";
import { RedisTurnLock } from "@/infrastructure/lock/redis-turn-lock";
import type { ITurnLock } from "@/shared/turn-lock/turn-lock";

let turnLock: ITurnLock | undefined;

/**
 * One lock for every turn stream. It gets its own Redis client: the queue
 * connection retries forever (`maxRetriesPerRequest: null`), while a turn
 * must fail fast and go ahead unlocked when Redis is down.
 */
export function makeTurnLock(): ITurnLock {
  if (!turnLock) {
    const client = new Redis(env.REDIS_URL, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: true,
    });
    client.on("error", () => {
      // Connection errors surface on each command (and are logged there).
    });
    turnLock = new RedisTurnLock(client);
  }
  return turnLock;
}
