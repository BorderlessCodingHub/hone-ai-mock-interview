import { describe, expect, it } from "vitest";

import type { EvaluationScoringRow } from "@/modules/interview/repository/interview-evaluation-repository";
import type { SessionEvaluationRow } from "@/modules/interview/repository/session-repository";
import type { Rubric } from "@/modules/interview/validations/interview-evaluation-schemas";

import {
  previousScoresByLevel,
  toSessionEvaluationSummary,
} from "./session-evaluation-summary";

function rubricOf(score: number | null): Rubric {
  const criterion = { score, evidence: "" };
  return {
    answersTheQuestion: criterion,
    evidenceAndImpact: criterion,
    tradeOffs: criterion,
    technicalDepth: criterion,
    structureAndClarity: criterion,
  };
}

function historyRow(
  sessionId: string,
  level: EvaluationScoringRow["level"],
  score: number | null,
  overrides: Partial<EvaluationScoringRow> = {},
): EvaluationScoringRow {
  return {
    sessionId,
    level,
    rubric: rubricOf(score),
    questionsAnswered: 4,
    endedEarly: false,
    sessionCreatedAt: new Date(),
    ...overrides,
  };
}

describe("previousScoresByLevel", () => {
  it("maps each session to the previous scored session of the same level", () => {
    const previous = previousScoresByLevel([
      historyRow("a", "mid", 3), // 50
      historyRow("b", "senior", 5), // 100
      historyRow("c", "mid", 4), // 75
      historyRow("d", "mid", 2), // 25
    ]);

    expect(previous.get("a")).toBeNull();
    expect(previous.get("b")).toBeNull();
    expect(previous.get("c")).toBe(50);
    expect(previous.get("d")).toBe(75);
  });

  it("skips unscored and malformed evaluations when looking back", () => {
    const previous = previousScoresByLevel([
      historyRow("a", "mid", 3),
      historyRow("short", "mid", 5, { questionsAnswered: 1 }),
      historyRow("early", "mid", 5, { endedEarly: true }),
      historyRow("broken", "mid", null, { rubric: { nope: true } }),
      historyRow("b", "mid", 4),
    ]);

    expect(previous.get("short")).toBe(50);
    expect(previous.get("broken")).toBe(50);
    expect(previous.get("b")).toBe(50);
  });
});

describe("toSessionEvaluationSummary", () => {
  const row: SessionEvaluationRow = {
    id: "evaluation-1",
    sessionId: "session-1",
    userId: 1,
    level: "mid",
    rubric: {
      answersTheQuestion: { score: 4, evidence: "Direct." },
      evidenceAndImpact: { score: 3, evidence: "Some numbers." },
      tradeOffs: { score: 2, evidence: "Few alternatives." },
      technicalDepth: { score: 4, evidence: "Knew the internals." },
      structureAndClarity: { score: 5, evidence: "Ordered." },
    },
    questionsAnswered: 5,
    questionsSkipped: 1,
    endedEarly: false,
    createdAt: new Date("2026-12-20T10:00:00Z"),
    topicOutcomes: [
      {
        theme: "caching",
        topicLabel: "Cache invalidation",
        outcome: "partial",
      },
    ],
  };

  it("returns the rubric, topics, score, band, strongest and delta", () => {
    expect(toSessionEvaluationSummary(row, 57)).toEqual({
      score: 65,
      band: "good",
      strongest: "structureAndClarity",
      unscoredReason: null,
      delta: 8,
      level: "mid",
      rubric: row.rubric,
      questionsAnswered: 5,
      questionsSkipped: 1,
      endedEarly: false,
      topics: [
        { theme: "caching", topic: "Cache invalidation", outcome: "partial" },
      ],
      createdAt: row.createdAt,
    });
  });

  it("has no delta without an earlier score", () => {
    expect(toSessionEvaluationSummary(row, null)?.delta).toBeNull();
  });

  it("has no delta when this interview has no score", () => {
    expect(
      toSessionEvaluationSummary({ ...row, endedEarly: true }, 40),
    ).toMatchObject({
      score: null,
      unscoredReason: "ended_early",
      delta: null,
    });
  });

  it("hides a malformed stored rubric", () => {
    expect(
      toSessionEvaluationSummary({ ...row, rubric: { tradeOffs: 3 } }, null),
    ).toBeNull();
  });
});
