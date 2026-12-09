import { describe, expect, it } from "vitest";

import type { QuotaBucket } from "@/types/session-quota";

import { getQuotaStatus, getSlotDots } from "./quota-status";

const bucket = (
  limit: number,
  remaining: number,
  retryAfterSeconds: number | null = null,
): QuotaBucket => ({
  used: limit - remaining,
  limit,
  remaining,
  retryAfterSeconds,
});

describe("getQuotaStatus", () => {
  it("hides while loading, on error or without data", () => {
    expect(
      getQuotaStatus({ bucket: bucket(3, 0, 60), isLoading: true }),
    ).toEqual({
      kind: "hidden",
    });
    expect(getQuotaStatus({ bucket: bucket(3, 0, 60), isError: true })).toEqual(
      {
        kind: "hidden",
      },
    );
    expect(getQuotaStatus({ bucket: null })).toEqual({ kind: "hidden" });
  });

  it("is available with slots left", () => {
    expect(getQuotaStatus({ bucket: bucket(3, 2) })).toEqual({
      kind: "available",
      limit: 3,
      remaining: 2,
      isLast: false,
    });
  });

  it("flags the last slot only when there was more than one", () => {
    expect(getQuotaStatus({ bucket: bucket(3, 1) })).toMatchObject({
      isLast: true,
    });
    expect(getQuotaStatus({ bucket: bucket(1, 1) })).toMatchObject({
      isLast: false,
    });
  });

  it("is exhausted at zero and keeps the countdown", () => {
    expect(getQuotaStatus({ bucket: bucket(3, 0, 1918) })).toEqual({
      kind: "exhausted",
      limit: 3,
      retryAfterSeconds: 1918,
    });
  });

  it("clamps inconsistent numbers from the API", () => {
    expect(getQuotaStatus({ bucket: bucket(3, 5) })).toMatchObject({
      kind: "available",
      remaining: 3,
    });
    expect(getQuotaStatus({ bucket: bucket(3, -1, 10) })).toMatchObject({
      kind: "exhausted",
    });
  });
});

describe("getSlotDots", () => {
  it("lists free slots first", () => {
    expect(getSlotDots(3, 1)).toEqual(["free", "used", "used"]);
    expect(getSlotDots(3, 3)).toEqual(["free", "free", "free"]);
    expect(getSlotDots(3, 0)).toEqual(["used", "used", "used"]);
  });

  it("drops the dots for large or empty limits", () => {
    expect(getSlotDots(15, 12)).toBeNull();
    expect(getSlotDots(0, 0)).toBeNull();
  });
});
