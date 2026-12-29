import { describe, expect, it } from "vitest";

import type { DashboardEvolution } from "@/types/evolution";

import {
  goalProgress,
  learnedPercent,
  pickCelebration,
  scorePointPositions,
  summarizeTrend,
} from "./evolution";

function evolution(
  overrides: {
    scores?: Partial<DashboardEvolution["scores"]>;
    mastered?: number;
  } = {},
): DashboardEvolution {
  return {
    weeklyGoal: null,
    scores: {
      points: [],
      scoredCount: 0,
      trend: null,
      best: null,
      latestIsRecord: false,
      ...overrides.scores,
    },
    interviews: { thisWeek: 0, weeks: [], months: [], levels: [] },
    reviewItems: { generated: 0, reviewed: 0, learned: 0, weeks: [] },
    flashcards: { cardsInRotation: 0, weeks: [] },
    themes: [],
    topics: { mastered: overrides.mastered ?? 0, inProgress: 0, learned: 0 },
  };
}

const point = (sessionId: string, score: number) => ({
  sessionId,
  createdAt: "2026-12-20T10:00:00Z",
  level: "mid" as const,
  score,
  band: "good" as const,
});

describe("summarizeTrend", () => {
  it("reads a rise as from-to", () => {
    expect(
      summarizeTrend({
        level: "mid",
        first: 48,
        latest: 71,
        count: 5,
        average: 60,
      }),
    ).toEqual({ kind: "up", from: 48, to: 71, count: 5 });
  });

  it("never reads a drop: it shows the average", () => {
    expect(
      summarizeTrend({
        level: null,
        first: 71,
        latest: 60,
        count: 3,
        average: 66,
      }),
    ).toEqual({ kind: "steady", average: 66, count: 3 });
  });
});

describe("goalProgress", () => {
  it("counts what is left and caps the bar", () => {
    expect(goalProgress(3, 1)).toEqual({
      goal: 3,
      done: 1,
      reached: false,
      remaining: 2,
      percent: 33,
    });
    expect(goalProgress(2, 5)).toMatchObject({
      reached: true,
      remaining: 0,
      percent: 100,
    });
  });
});

describe("learnedPercent", () => {
  it("is zero without topics and rounds down", () => {
    expect(
      learnedPercent({ generated: 0, reviewed: 0, learned: 0, weeks: [] }),
    ).toBe(0);
    expect(
      learnedPercent({ generated: 30, reviewed: 18, learned: 12, weeks: [] }),
    ).toBe(40);
  });
});

describe("pickCelebration", () => {
  it("celebrates a new record once", () => {
    const data = evolution({
      scores: {
        points: [point("a", 50), point("b", 72)],
        latestIsRecord: true,
      },
    });
    expect(pickCelebration(data, new Set())).toEqual({
      kind: "record",
      key: "record:b",
      score: 72,
    });
    expect(pickCelebration(data, new Set(["record:b"]))).toBeNull();
  });

  it("celebrates the highest mastered milestone reached", () => {
    expect(pickCelebration(evolution({ mastered: 12 }), new Set())).toEqual({
      kind: "mastered",
      key: "mastered:10",
      milestone: 10,
    });
    expect(pickCelebration(evolution({ mastered: 0 }), new Set())).toBeNull();
  });
});

describe("scorePointPositions", () => {
  it("spreads points on x and maps 0-100 on y", () => {
    expect(scorePointPositions([0, 50, 100], 200, 100)).toEqual([
      { x: 0, y: 100 },
      { x: 100, y: 50 },
      { x: 200, y: 0 },
    ]);
    expect(scorePointPositions([75], 200, 100)).toEqual([{ x: 100, y: 25 }]);
  });
});
