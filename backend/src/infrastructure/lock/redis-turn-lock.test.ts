import { afterEach, describe, expect, it, vi } from "vitest";

import {
  REFRESH_SCRIPT,
  RELEASE_SCRIPT,
  RedisTurnLock,
  type TurnLockRedis,
} from "./redis-turn-lock";

/** Just enough of Redis to run SET NX PX and the two Lua scripts. */
function createFakeRedis() {
  const store = new Map<string, { value: string; ttlMs: number }>();
  const redis = {
    store,
    set: vi.fn(async (key: string, value: string, _px: "PX", ttlMs: number) => {
      if (store.has(key)) return null;
      store.set(key, { value, ttlMs });
      return "OK" as const;
    }),
    eval: vi.fn(
      async (script: string, _numKeys: number, ...args: (string | number)[]) => {
        const [key, token, ttl] = args as [string, string, number?];
        const entry = store.get(key);
        if (!entry || entry.value !== token) return 0;
        if (script === RELEASE_SCRIPT) {
          store.delete(key);
          return 1;
        }
        if (script === REFRESH_SCRIPT) {
          entry.ttlMs = Number(ttl);
          return 1;
        }
        throw new Error("unknown script");
      },
    ),
  };
  return redis;
}

describe("RedisTurnLock", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("acquires with SET NX PX and refuses a second holder", async () => {
    const redis = createFakeRedis();
    const lock = new RedisTurnLock(redis, { ttlMs: 180_000 });

    const first = await lock.acquire("interview:turn:s1");
    const second = await lock.acquire("interview:turn:s1");

    expect(first).not.toBeNull();
    expect(second).toBeNull();
    expect(redis.set).toHaveBeenCalledWith(
      "interview:turn:s1",
      expect.any(String),
      "PX",
      180_000,
      "NX",
    );
    await first!.release();
  });

  it("releases with compare-and-delete so the key is free again", async () => {
    const redis = createFakeRedis();
    const lock = new RedisTurnLock(redis);

    const handle = await lock.acquire("k");
    await handle!.release();

    expect(redis.eval).toHaveBeenCalledWith(
      RELEASE_SCRIPT,
      1,
      "k",
      expect.any(String),
    );
    expect(redis.store.has("k")).toBe(false);
    expect(await lock.acquire("k")).not.toBeNull();
  });

  it("does not delete a lock now owned by another request", async () => {
    const redis = createFakeRedis();
    const lock = new RedisTurnLock(redis);

    const handle = await lock.acquire("k");
    // Our lock expired and someone else took the key.
    redis.store.set("k", { value: "someone-else", ttlMs: 1000 });

    await handle!.release();

    expect(redis.store.get("k")?.value).toBe("someone-else");
  });

  it("extends the TTL while held and stops after release", async () => {
    vi.useFakeTimers();
    const redis = createFakeRedis();
    const lock = new RedisTurnLock(redis, {
      ttlMs: 30_000,
      refreshIntervalMs: 10_000,
    });

    const handle = await lock.acquire("k");
    await vi.advanceTimersByTimeAsync(10_000);
    expect(redis.eval).toHaveBeenCalledWith(
      REFRESH_SCRIPT,
      1,
      "k",
      expect.any(String),
      30_000,
    );

    await handle!.release();
    redis.eval.mockClear();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(redis.eval).not.toHaveBeenCalled();
  });

  it("fails open when Redis errors", async () => {
    const redis: TurnLockRedis = {
      set: vi.fn().mockRejectedValue(new Error("ECONNREFUSED")),
      eval: vi.fn(),
    };
    const lock = new RedisTurnLock(redis);

    const handle = await lock.acquire("k");

    expect(handle).not.toBeNull();
    await expect(handle!.release()).resolves.toBeUndefined();
    expect(redis.eval).not.toHaveBeenCalled();
  });

  it("fails open when Redis does not answer in time", async () => {
    vi.useFakeTimers();
    const redis: TurnLockRedis = {
      set: vi.fn(() => new Promise<never>(() => {})),
      eval: vi.fn(),
    };
    const lock = new RedisTurnLock(redis, { commandTimeoutMs: 2_000 });

    const pending = lock.acquire("k");
    await vi.advanceTimersByTimeAsync(2_000);

    expect(await pending).not.toBeNull();
  });
});
