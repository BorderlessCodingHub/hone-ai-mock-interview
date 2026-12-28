import { describe, expect, it } from "vitest";

import { deriveStudyProgress } from "./study-progress";
import { makeReviewItem } from "./test-fixtures";

const NOW = new Date("2026-12-15T12:00:00Z");

describe("deriveStudyProgress", () => {
  it("is all zeros for an empty list", () => {
    expect(deriveStudyProgress([], { now: NOW, timeZone: "UTC" })).toEqual({
      total: 0,
      learned: 0,
      open: 0,
      learnedPercent: 0,
      learnedThisMonth: 0,
      openByPriority: { high: 0, medium: 0, low: 0 },
    });
  });

  it("counts learned vs open and splits open by priority", () => {
    const items = [
      makeReviewItem({ id: "a", priority: "high" }),
      makeReviewItem({ id: "b", priority: "high" }),
      makeReviewItem({ id: "c", priority: "low" }),
      makeReviewItem({
        id: "d",
        priority: "high",
        status: "learned",
        learnedAt: "2026-12-10T10:00:00Z",
      }),
    ];
    const progress = deriveStudyProgress(items, { now: NOW, timeZone: "UTC" });
    expect(progress).toMatchObject({
      total: 4,
      learned: 1,
      open: 3,
      learnedPercent: 25,
      learnedThisMonth: 1,
      openByPriority: { high: 2, medium: 0, low: 1 },
    });
  });

  it("rounds down so 100% only shows when everything is learned", () => {
    const items = [
      ...Array.from({ length: 199 }, (_, index) =>
        makeReviewItem({
          id: `l${index}`,
          status: "learned",
          learnedAt: "2026-12-01T10:00:00Z",
        }),
      ),
      makeReviewItem({ id: "open" }),
    ];
    expect(
      deriveStudyProgress(items, { now: NOW, timeZone: "UTC" }).learnedPercent,
    ).toBe(99);
  });

  it("counts this month in the user's time zone", () => {
    // 02:30 UTC on Dec 1 is still Nov 30 in São Paulo (UTC-3).
    const items = [
      makeReviewItem({
        id: "edge",
        status: "learned",
        learnedAt: "2026-12-01T02:30:00Z",
      }),
    ];
    const now = new Date("2026-12-05T12:00:00Z");
    expect(
      deriveStudyProgress(items, { now, timeZone: "UTC" }).learnedThisMonth,
    ).toBe(1);
    expect(
      deriveStudyProgress(items, { now, timeZone: "America/Sao_Paulo" })
        .learnedThisMonth,
    ).toBe(0);
  });

  it("ignores learned items without a date and the same month last year", () => {
    const items = [
      makeReviewItem({ id: "nodate", status: "learned", learnedAt: null }),
      makeReviewItem({
        id: "lastyear",
        status: "learned",
        learnedAt: "2025-12-10T10:00:00Z",
      }),
    ];
    const progress = deriveStudyProgress(items, { now: NOW, timeZone: "UTC" });
    expect(progress.learned).toBe(2);
    expect(progress.learnedThisMonth).toBe(0);
  });
});
