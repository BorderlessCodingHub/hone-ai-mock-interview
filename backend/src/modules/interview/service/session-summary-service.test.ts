import { describe, expect, it, vi } from "vitest";

import type { EvaluationScoringRow } from "@/modules/interview/repository/interview-evaluation-repository";
import type {
  InterviewSessionWithFeedback,
  SessionEvaluationRow,
} from "@/modules/interview/repository/session-repository";
import type { Rubric } from "@/modules/interview/validations/interview-evaluation-schemas";

import { SessionSummaryService } from "./session-summary-service";

function rubricOf(score: number): Rubric {
  const criterion = { score, evidence: "" };
  return {
    answersTheQuestion: criterion,
    evidenceAndImpact: criterion,
    tradeOffs: criterion,
    technicalDepth: criterion,
    structureAndClarity: criterion,
  };
}

function session(
  id: string,
  level: "entry" | "mid" | "senior",
  createdAt: string,
  rubricScore?: number,
): InterviewSessionWithFeedback {
  const evaluation: SessionEvaluationRow | null =
    rubricScore === undefined
      ? null
      : {
          id: `evaluation-${id}`,
          sessionId: id,
          userId: 1,
          level,
          rubric: rubricOf(rubricScore),
          questionsAnswered: 4,
          questionsSkipped: 0,
          endedEarly: false,
          createdAt: new Date(createdAt),
          topicOutcomes: [],
        };
  return {
    id,
    userId: 1,
    resumeId: null,
    resumeName: "CV.pdf",
    level,
    jobDescription: null,
    interviewLocale: "en",
    turnCount: 5,
    maxTurns: 5,
    isFinished: true,
    endedEarly: false,
    reviewGenerationStatus: "ready",
    reviewGenerationError: null,
    createdAt: new Date(createdAt),
    interviewFeedbacks: [],
    evaluation,
  };
}

function historyOf(
  ...rows: Array<[string, "entry" | "mid" | "senior", number]>
): EvaluationScoringRow[] {
  return rows.map(([sessionId, level, score]) => ({
    sessionId,
    level,
    rubric: rubricOf(score),
    questionsAnswered: 4,
    endedEarly: false,
    sessionCreatedAt: new Date(),
  }));
}

describe("SessionSummaryService", () => {
  it("loads the score history once for the whole page and fills the deltas", async () => {
    const listScoringHistory = vi.fn().mockResolvedValue(
      historyOf(
        ["older", "mid", 3], // 50, outside the page
        ["s1", "mid", 4], // 75
        ["s2", "senior", 2], // 25
        ["s3", "mid", 5], // 100
      ),
    );
    const service = new SessionSummaryService({ listScoringHistory });

    const summaries = await service.toSummaries(1, [
      session("s4", "mid", "2026-12-24T10:00:00Z"),
      session("s3", "mid", "2026-12-23T10:00:00Z", 5),
      session("s2", "senior", "2026-12-22T10:00:00Z", 2),
      session("s1", "mid", "2026-12-21T10:00:00Z", 4),
    ]);

    expect(listScoringHistory).toHaveBeenCalledOnce();
    expect(listScoringHistory).toHaveBeenCalledWith(1, {
      levels: ["mid", "senior"],
      until: new Date("2026-12-23T10:00:00Z"),
    });
    expect(
      summaries.map((summary) => summary.evaluation?.score ?? null),
    ).toEqual([null, 100, 25, 75]);
    expect(
      summaries.map((summary) => summary.evaluation?.delta ?? null),
    ).toEqual([null, 25, null, 25]);
    expect(summaries[0]!.evaluation).toBeNull();
  });

  it("skips the history query when no session has an evaluation", async () => {
    const listScoringHistory = vi.fn();
    const service = new SessionSummaryService({ listScoringHistory });

    const [summary] = await service.toSummaries(1, [
      session("s1", "mid", "2026-12-21T10:00:00Z"),
    ]);

    expect(listScoringHistory).not.toHaveBeenCalled();
    expect(summary!.evaluation).toBeNull();
  });

  it("builds a single summary", async () => {
    const service = new SessionSummaryService({
      listScoringHistory: vi
        .fn()
        .mockResolvedValue(historyOf(["s1", "entry", 3])),
    });

    const summary = await service.toSummary(
      1,
      session("s1", "entry", "2026-12-21T10:00:00Z", 3),
    );

    expect(summary.evaluation).toMatchObject({
      score: 50,
      band: "good",
      delta: null,
      level: "entry",
    });
  });
});
