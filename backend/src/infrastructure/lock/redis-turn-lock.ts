import { randomUUID } from "node:crypto";

import type { ITurnLock, TurnLockHandle } from "@/shared/turn-lock/turn-lock";
import { logger } from "@/shared/logger";

/** The subset of an ioredis client the lock needs (easy to fake in tests). */
export type TurnLockRedis = {
  set(
    key: string,
    value: string,
    px: "PX",
    ttlMs: number,
    nx: "NX",
  ): Promise<"OK" | null>;
  eval(
    script: string,
    numKeys: number,
    ...args: (string | number)[]
  ): Promise<unknown>;
};

/** Deletes the key only while it still holds our token. */
export const RELEASE_SCRIPT = `if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
end
return 0`;

/** Extends the TTL only while the key still holds our token. */
export const REFRESH_SCRIPT = `if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("pexpire", KEYS[1], ARGV[2])
end
return 0`;

export type RedisTurnLockOptions = {
  /** Lock lifetime; refreshed while held, so it only bounds a crashed holder. */
  ttlMs?: number;
  /** How often a held lock extends its TTL. Defaults to a third of the TTL. */
  refreshIntervalMs?: number;
  /** Max wait for Redis before failing open. */
  commandTimeoutMs?: number;
};

const DEFAULT_TTL_MS = 180_000;
const DEFAULT_COMMAND_TIMEOUT_MS = 2_000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`Redis did not answer within ${ms}ms`)),
      ms,
    );
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

const NOOP_HANDLE: TurnLockHandle = { release: async () => {} };

/**
 * Turn lock on Redis: `SET key token NX PX ttl`, refreshed while held and
 * released with a compare-and-delete so a holder whose lock expired never
 * deletes the next holder's lock.
 *
 * Fails open: when Redis is unreachable the turn goes ahead unlocked (logged).
 * The database still guards the turn bookkeeping, and an outage of the lock
 * store should not take the interview down with it.
 */
export class RedisTurnLock implements ITurnLock {
  private readonly ttlMs: number;
  private readonly refreshIntervalMs: number;
  private readonly commandTimeoutMs: number;

  constructor(
    private readonly redis: TurnLockRedis,
    options: RedisTurnLockOptions = {},
  ) {
    this.ttlMs = options.ttlMs ?? DEFAULT_TTL_MS;
    this.refreshIntervalMs =
      options.refreshIntervalMs ?? Math.floor(this.ttlMs / 3);
    this.commandTimeoutMs =
      options.commandTimeoutMs ?? DEFAULT_COMMAND_TIMEOUT_MS;
  }

  async acquire(key: string): Promise<TurnLockHandle | null> {
    const token = randomUUID();

    let result: "OK" | null;
    try {
      result = await withTimeout(
        this.redis.set(key, token, "PX", this.ttlMs, "NX"),
        this.commandTimeoutMs,
      );
    } catch (err) {
      logger.error("Turn lock unavailable; continuing without it", {
        key,
        message: err instanceof Error ? err.message : String(err),
      });
      return NOOP_HANDLE;
    }

    if (result !== "OK") {
      return null;
    }

    const refreshTimer = setInterval(() => {
      void this.run(REFRESH_SCRIPT, key, token, this.ttlMs).catch((err) => {
        logger.warn("Turn lock refresh failed", {
          key,
          message: err instanceof Error ? err.message : String(err),
        });
      });
    }, this.refreshIntervalMs);
    refreshTimer.unref?.();

    let released = false;

    return {
      release: async () => {
        if (released) return;
        released = true;
        clearInterval(refreshTimer);
        try {
          await this.run(RELEASE_SCRIPT, key, token);
        } catch (err) {
          // The TTL frees it soon anyway.
          logger.warn("Turn lock release failed", {
            key,
            message: err instanceof Error ? err.message : String(err),
          });
        }
      },
    };
  }

  private run(
    script: string,
    key: string,
    ...args: (string | number)[]
  ): Promise<unknown> {
    return withTimeout(
      this.redis.eval(script, 1, key, ...args),
      this.commandTimeoutMs,
    );
  }
}
