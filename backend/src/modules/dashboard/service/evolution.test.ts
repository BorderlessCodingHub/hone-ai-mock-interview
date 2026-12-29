import { describe, expect, it } from "vitest";

import {
  deriveEvolution,
  deriveScoreTrend,
  type EvolutionEvaluationRow,
  type EvolutionRoadmapRow,
  type EvolutionSource,
  type ScorePoint,
} from "./evolution";

const NOW = new Date("2026-12-29T15:00:00Z"); // a Tuesday
const clock = { now: NOW, timeZone: "UTC" };

/** A rubric whose five criteria all score `value` (1-5). */
function rubric(value: number | null) {
  const criterion = { score: value, evidence: "" };
  return {
    answersTheQuestion: criterion,
    evidenceAndImpact: criterion,
    tradeOffs: criterion,
    technicalDepth: criterion,
    structureAndClarity: criterion,
  };
}

function evaluation(
  overrides: Partial<EvolutionEvaluationRow> & { createdAt: Date },
): EvolutionEvaluationRow {
  return {
    sessionId: `s-${overrides.createdAt.toISOString()}`,
    level: "mid",
    rubric: rubric(3),
    questionsAnswered: 5,
    endedEarly: false,
    topicOutcomes: [],
    ...overrides,
  };
}

function roadmap(
  reviewItemId: string,
  overrides: Partial<EvolutionRoadmapRow> = {},
): EvolutionRoadmapRow {
  return {
    reviewItemId,
    watchDone: false,
    understandDone: false,
    notesDone: false,
    aloneDone: false,
    practiceDone: false,
    definitionNote: "",
    exampleNote: "",
    tradeOffNote: "",
    argumentDirect: "",
    argumentEvidence: "",
    argumentTradeOff: "",
    argumentWhenNot: "",
    ...overrides,
  };
}

function source(overrides: Partial<EvolutionSource> = {}): EvolutionSource {
  return {
    weeklyGoal: null,
    evaluations: [],
    finishedSessions: [],
    reviewItems: [],
    roadmaps: [],
    flashcardReviews: [],
    practices: [],
    ...overrides,
  };
}

function point(score: number, level: ScorePoint["level"] = "mid"): ScorePoint {
  return {
    sessionId: `s-${score}-${level}`,
    createdAt: NOW.toISOString(),
    level,
    score,
    band: "good",
  };
}

describe("deriveScoreTrend", () => {
  it("needs two scores", () => {
    expect(deriveScoreTrend([])).toBeNull();
    expect(deriveScoreTrend([point(50)])).toBeNull();
  });

  it("compares within the latest level when it has two scores", () => {
    const trend = deriveScoreTrend([
      point(90, "entry"),
      point(48),
      point(60),
      point(71),
    ]);
    expect(trend).toEqual({
      level: "mid",
      first: 48,
      latest: 71,
      count: 3,
      average: 60,
    });
  });

  it("falls back to every level when the latest level has one score", () => {
    const trend = deriveScoreTrend([point(40, "entry"), point(55)]);
    expect(trend).toMatchObject({
      level: null,
      first: 40,
      latest: 55,
      count: 2,
    });
  });
});

describe("deriveEvolution", () => {
  it("returns an empty evolution for a new user", () => {
    const result = deriveEvolution(source({ weeklyGoal: 3 }), clock);
    expect(result.weeklyGoal).toBe(3);
    expect(result.scores).toEqual({
      points: [],
      scoredCount: 0,
      trend: null,
      best: null,
      latestIsRecord: false,
    });
    expect(result.interviews.weeks).toHaveLength(8);
    expect(result.interviews.weeks.at(-1)).toEqual({
      start: "2026-12-28",
      count: 0,
    });
    expect(result.interviews.months.map((m) => m.month)).toEqual([
      "2026-07",
      "2026-08",
      "2026-09",
      "2026-10",
      "2026-11",
      "2026-12",
    ]);
    expect(result.themes).toEqual([]);
    expect(result.topics).toEqual({ mastered: 0, inProgress: 0, learned: 0 });
  });

  it("scores evaluations and skips the unscored ones", () => {
    const result = deriveEvolution(
      source({
        evaluations: [
          evaluation({
            createdAt: new Date("2026-12-01T10:00:00Z"),
            rubric: rubric(2),
          }),
          // Ended early: no score.
          evaluation({
            createdAt: new Date("2026-12-05T10:00:00Z"),
            endedEarly: true,
          }),
          // Broken rubric: ignored instead of failing.
          evaluation({
            createdAt: new Date("2026-12-06T10:00:00Z"),
            rubric: { nope: 1 },
          }),
          evaluation({
            createdAt: new Date("2026-12-20T10:00:00Z"),
            rubric: rubric(4),
          }),
        ],
      }),
      clock,
    );
    expect(result.scores.points.map((p) => [p.score, p.band])).toEqual([
      [25, "developing"],
      [75, "ready"],
    ]);
    expect(result.scores.scoredCount).toBe(2);
    expect(result.scores.best).toBe(75);
    expect(result.scores.latestIsRecord).toBe(true);
    expect(result.scores.trend).toMatchObject({ first: 25, latest: 75 });
  });

  it("does not call a tie a record", () => {
    const result = deriveEvolution(
      source({
        evaluations: [
          evaluation({ createdAt: new Date("2026-12-01T10:00:00Z") }),
          evaluation({ createdAt: new Date("2026-12-02T10:00:00Z") }),
        ],
      }),
      clock,
    );
    expect(result.scores.latestIsRecord).toBe(false);
  });

  it("counts finished interviews per week and month in the user's time zone", () => {
    const result = deriveEvolution(
      source({
        finishedSessions: [
          // Monday 01:00 UTC is still Sunday in São Paulo: the previous week.
          { level: "entry", createdAt: new Date("2026-12-28T01:00:00Z") },
          { level: "mid", createdAt: new Date("2026-12-28T15:00:00Z") },
          { level: "mid", createdAt: new Date("2026-11-10T15:00:00Z") },
        ],
      }),
      { now: NOW, timeZone: "America/Sao_Paulo" },
    );
    expect(result.interviews.thisWeek).toBe(1);
    expect(result.interviews.weeks.at(-2)).toEqual({
      start: "2026-12-21",
      count: 1,
    });
    expect(result.interviews.months.at(-1)).toEqual({
      month: "2026-12",
      count: 2,
    });
    expect(result.interviews.months.at(-2)).toEqual({
      month: "2026-11",
      count: 1,
    });
    expect(result.interviews.levels.map((l) => [l.level, l.count])).toEqual([
      ["mid", 2],
      ["entry", 1],
    ]);
  });

  it("builds the study funnel with cumulative weekly totals", () => {
    const result = deriveEvolution(
      source({
        reviewItems: [
          {
            id: "a",
            status: "learned",
            learnedAt: new Date("2026-12-29T09:00:00Z"),
            createdAt: new Date("2026-12-01T09:00:00Z"),
          },
          {
            id: "b",
            status: "active",
            learnedAt: null,
            createdAt: new Date("2026-12-01T09:00:00Z"),
          },
          {
            id: "c",
            status: "active",
            learnedAt: null,
            createdAt: new Date("2026-12-22T09:00:00Z"),
          },
        ],
        practices: [
          {
            reviewItemId: "a",
            createdAt: new Date("2026-12-10T09:00:00Z"),
            answered: 2,
          },
          // No answer: not a review.
          {
            reviewItemId: "c",
            createdAt: new Date("2026-12-23T09:00:00Z"),
            answered: 0,
          },
        ],
        flashcardReviews: [
          {
            reviewItemId: "b",
            createdAt: new Date("2026-12-23T09:00:00Z"),
            lastReviewedAt: new Date("2026-12-28T09:00:00Z"),
          },
          // An item that was deleted since: left out of the funnel.
          {
            reviewItemId: "gone",
            createdAt: new Date("2026-12-23T09:00:00Z"),
            lastReviewedAt: new Date("2026-12-23T09:00:00Z"),
          },
        ],
      }),
      clock,
    );
    expect(result.reviewItems).toMatchObject({
      generated: 3,
      reviewed: 2,
      learned: 1,
    });
    expect(result.reviewItems.weeks.at(-1)).toEqual({
      start: "2026-12-28",
      generated: 3,
      reviewed: 2,
      learned: 1,
    });
    expect(result.reviewItems.weeks.at(-2)).toEqual({
      start: "2026-12-21",
      generated: 3,
      reviewed: 2,
      learned: 0,
    });
    expect(result.flashcards.cardsInRotation).toBe(2);
    expect(result.flashcards.weeks.at(-1)).toEqual({
      start: "2026-12-28",
      count: 1,
    });
    expect(result.flashcards.weeks.at(-2)).toEqual({
      start: "2026-12-21",
      count: 1,
    });
  });

  it("counts mastered and mid-cycle topics from the topic loop", () => {
    const at = new Date("2026-12-20T09:00:00Z");
    const result = deriveEvolution(
      source({
        reviewItems: [
          { id: "full", status: "learned", learnedAt: at, createdAt: at },
          { id: "argument", status: "active", learnedAt: null, createdAt: at },
          { id: "practiced", status: "active", learnedAt: null, createdAt: at },
          { id: "notes", status: "active", learnedAt: null, createdAt: at },
        ],
        roadmaps: [
          roadmap("full", { watchDone: true, argumentDirect: "Use a TTL." }),
          roadmap("argument", { argumentEvidence: "Cut p95 by half." }),
          roadmap("practiced", { practiceDone: true }),
          roadmap("notes", { definitionNote: "  " }),
        ],
        flashcardReviews: [
          { reviewItemId: "full", createdAt: at, lastReviewedAt: at },
        ],
        practices: [{ reviewItemId: "full", createdAt: at, answered: 1 }],
      }),
      clock,
    );
    expect(result.topics).toEqual({ mastered: 1, inProgress: 2, learned: 1 });
  });

  it("compares each theme's first and latest interview, improvements first", () => {
    const result = deriveEvolution(
      source({
        evaluations: [
          evaluation({
            createdAt: new Date("2026-12-01T10:00:00Z"),
            topicOutcomes: [
              { theme: "caching", outcome: "missed" },
              { theme: "caching", outcome: "partial" },
              { theme: "testing", outcome: "covered" },
              { theme: "system-design", outcome: "partial" },
            ],
          }),
          evaluation({
            createdAt: new Date("2026-12-20T10:00:00Z"),
            topicOutcomes: [
              { theme: "caching", outcome: "covered" },
              { theme: "testing", outcome: "partial" },
            ],
          }),
        ],
      }),
      clock,
    );
    // System design appeared once: nothing to compare.
    expect(result.themes).toEqual([
      { theme: "caching", interviews: 2, first: "partial", latest: "covered" },
      { theme: "testing", interviews: 2, first: "covered", latest: "partial" },
    ]);
  });
});
