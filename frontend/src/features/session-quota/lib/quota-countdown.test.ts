import { describe, expect, it } from "vitest";

import {
  formatCountdown,
  nextSlotAt,
  nextTickDelay,
  secondsUntil,
} from "./quota-countdown";

describe("nextSlotAt", () => {
  it("adds retryAfterSeconds to when the quota was fetched", () => {
    expect(nextSlotAt(90, 1_000_000)).toBe(1_090_000);
  });

  it("is null without a countdown or a fetch time", () => {
    expect(nextSlotAt(null, 1_000_000)).toBeNull();
    expect(nextSlotAt(undefined, 1_000_000)).toBeNull();
    expect(nextSlotAt(90, 0)).toBeNull();
  });

  it("never points into the past for negative input", () => {
    expect(nextSlotAt(-5, 1_000)).toBe(1_000);
  });
});

describe("secondsUntil", () => {
  it("rounds partial seconds up and stops at zero", () => {
    expect(secondsUntil(10_000, 8_500)).toBe(2);
    expect(secondsUntil(10_000, 10_000)).toBe(0);
    expect(secondsUntil(10_000, 12_000)).toBe(0);
  });
});

describe("formatCountdown", () => {
  it.each([
    [4800, "1h 20m"],
    [3600, "1h 0m"],
    [3599, "1h 0m"],
    [1918, "32m"],
    [1860, "31m"],
    [601, "11m"],
    [600, "10m 00s"],
    [545, "9m 05s"],
    [60, "1m 00s"],
    [59, "59s"],
    [1, "1s"],
    [0, "0s"],
    [-3, "0s"],
  ])("%i seconds -> %s", (seconds, expected) => {
    expect(formatCountdown(seconds)).toBe(expected);
  });
});

describe("formatCountdown in Portuguese", () => {
  const cases = [
    [4800, "1h 20min"],
    [1918, "32min"],
    [545, "9min 05s"],
    [59, "59s"],
  ] as const;
  for (const [seconds, expected] of cases) {
    it(`${seconds} seconds -> ${expected}`, () => {
      expect(formatCountdown(seconds, "pt")).toBe(expected);
    });
  }
});

describe("nextTickDelay", () => {
  it("is null once the countdown is over", () => {
    expect(nextTickDelay(0)).toBeNull();
    expect(nextTickDelay(-1)).toBeNull();
  });

  it("ticks on the next whole second at or under ten minutes", () => {
    expect(nextTickDelay(545_000)).toBe(1000);
    expect(nextTickDelay(544_300)).toBe(300);
    expect(nextTickDelay(600_000)).toBe(1000);
  });

  it("waits for the shown minute to change above ten minutes", () => {
    // 31m 58s shows "32m" until 31m 00s.
    expect(nextTickDelay(1_918_000)).toBe(58_000);
    expect(nextTickDelay(1_917_400)).toBe(57_400);
    // Exactly on a minute boundary: a full minute.
    expect(nextTickDelay(1_920_000)).toBe(60_000);
  });

  it("switches to per-second ticks right at the threshold", () => {
    // 10m 59s shows "11m"; the next change is "10m 00s" at 600 s.
    expect(nextTickDelay(659_000)).toBe(59_000);
    expect(nextTickDelay(601_000)).toBe(1000);
  });

  it("lands exactly where formatCountdown output changes", () => {
    for (const ms of [4_800_000, 3_601_500, 1_918_000, 700_250, 615_000]) {
      const delay = nextTickDelay(ms)!;
      const before = formatCountdown(Math.ceil(ms / 1000));
      const justBefore = formatCountdown(Math.ceil((ms - delay + 1) / 1000));
      const after = formatCountdown(Math.ceil((ms - delay) / 1000));
      expect(justBefore).toBe(before);
      expect(after).not.toBe(before);
    }
  });
});
