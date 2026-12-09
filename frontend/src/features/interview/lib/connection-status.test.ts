import { describe, expect, it, vi } from "vitest";

import {
  createStallWatchdog,
  gateForConnection,
  REPLY_STALL_TIMEOUT_MS,
  replyWaitAttempts,
} from "./connection-status";

describe("gateForConnection", () => {
  it("passes the composer state through while online", () => {
    expect(
      gateForConnection({ isOnline: true, canSend: true, actionsEnabled: true }),
    ).toEqual({ canSend: true, actionsEnabled: true, blockReason: null });
    expect(
      gateForConnection({ isOnline: true, canSend: false, actionsEnabled: false }),
    ).toEqual({ canSend: false, actionsEnabled: false, blockReason: null });
  });

  it("holds Send and the actions while offline, with the reason", () => {
    expect(
      gateForConnection({ isOnline: false, canSend: true, actionsEnabled: true }),
    ).toEqual({ canSend: false, actionsEnabled: false, blockReason: "offline" });
  });
});

describe("replyWaitAttempts", () => {
  it("fits the polls in the stall timeout", () => {
    expect(REPLY_STALL_TIMEOUT_MS).toBeGreaterThanOrEqual(60_000);
    expect(REPLY_STALL_TIMEOUT_MS).toBeLessThanOrEqual(90_000);
    expect(replyWaitAttempts(3_000, 75_000)).toBe(25);
    expect(replyWaitAttempts(4_000, 75_000)).toBe(19);
    expect(replyWaitAttempts(100_000, 75_000)).toBe(1);
  });
});

describe("createStallWatchdog", () => {
  function setup() {
    let now = 0;
    const tasks = new Map<number, { fn: () => void; at: number }>();
    let id = 0;
    const onStall = vi.fn();
    const watchdog = createStallWatchdog({
      onStall,
      timeoutMs: 1000,
      timers: {
        setTimeout: (fn, ms) => {
          tasks.set(++id, { fn, at: now + ms });
          return id;
        },
        clearTimeout: (handle) => tasks.delete(handle as number),
      },
    });
    const advance = (ms: number) => {
      now += ms;
      for (const [key, task] of [...tasks]) {
        if (task.at <= now) {
          tasks.delete(key);
          task.fn();
        }
      }
    };
    return { watchdog, onStall, advance };
  }

  it("fires once after the timeout without activity", () => {
    const { watchdog, onStall, advance } = setup();
    watchdog.start();
    advance(999);
    expect(onStall).not.toHaveBeenCalled();
    advance(1);
    expect(onStall).toHaveBeenCalledTimes(1);
    expect(watchdog.stalled).toBe(true);
    advance(5000);
    expect(onStall).toHaveBeenCalledTimes(1);
  });

  it("activity (tokens, heartbeats) restarts the countdown", () => {
    const { watchdog, onStall, advance } = setup();
    watchdog.start();
    advance(800);
    watchdog.touch();
    advance(800);
    watchdog.touch();
    advance(800);
    expect(onStall).not.toHaveBeenCalled();
    advance(200);
    expect(onStall).toHaveBeenCalledTimes(1);
  });

  it("stop disarms it, and touch does not re-arm it", () => {
    const { watchdog, onStall, advance } = setup();
    watchdog.start();
    watchdog.stop();
    watchdog.touch();
    advance(5000);
    expect(onStall).not.toHaveBeenCalled();
    expect(watchdog.stalled).toBe(false);
  });
});
