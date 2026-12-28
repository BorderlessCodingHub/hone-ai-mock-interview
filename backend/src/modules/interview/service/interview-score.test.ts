import { describe, expect, it } from "vitest";

import type { Rubric } from "@/modules/interview/validations/interview-evaluation-schemas";

import { computeInterviewScore, scoreBand } from "./interview-score";

function rubric(
  scores: [
    number | null,
    number | null,
    number | null,
    number | null,
    number | null,
  ],
): Rubric {
  const [a, b, c, d, e] = scores;
  return {
    answersTheQuestion: { score: a, evidence: "" },
    evidenceAndImpact: { score: b, evidence: "" },
    tradeOffs: { score: c, evidence: "" },
    technicalDepth: { score: d, evidence: "" },
    structureAndClarity: { score: e, evidence: "" },
  };
}

const ENOUGH = { questionsAnswered: 4, endedEarly: false };

describe("computeInterviewScore", () => {
  it("maps the mean of the criteria to 0-100", () => {
    // mean 3.6 -> (3.6 - 1) / 4 * 100 = 65
    expect(computeInterviewScore(rubric([4, 3, 2, 4, 5]), ENOUGH)).toEqual({
      score: 65,
      band: "good",
      strongest: "structureAndClarity",
      unscoredReason: null,
    });
  });

  it("gives 0 for all ones and 100 for all fives", () => {
    expect(computeInterviewScore(rubric([1, 1, 1, 1, 1]), ENOUGH).score).toBe(
      0,
    );
    expect(computeInterviewScore(rubric([5, 5, 5, 5, 5]), ENOUGH).score).toBe(
      100,
    );
  });

  it("leaves null criteria out of the mean", () => {
    // mean of 4 and 2 = 3 -> 50
    expect(
      computeInterviewScore(rubric([4, null, 2, null, null]), ENOUGH),
    ).toMatchObject({
      score: 50,
      band: "good",
      strongest: "answersTheQuestion",
    });
  });

  it("scores from a single criterion when it is the only one with evidence", () => {
    expect(
      computeInterviewScore(rubric([null, null, null, 3, null]), ENOUGH),
    ).toMatchObject({ score: 50, strongest: "technicalDepth" });
  });

  it("rounds to the nearest integer", () => {
    // mean 3.5 -> 62.5 -> 63
    expect(
      computeInterviewScore(rubric([3, 4, 3, 4, null]), ENOUGH).score,
    ).toBe(63);
    // mean 7/3 -> 33.33 -> 33
    expect(
      computeInterviewScore(rubric([2, 2, 3, null, null]), ENOUGH).score,
    ).toBe(33);
  });

  it("picks the first criterion in rubric order on a tie", () => {
    expect(
      computeInterviewScore(rubric([3, 5, 2, 5, 5]), ENOUGH).strongest,
    ).toBe("evidenceAndImpact");
  });

  it("has no score when fewer than 2 questions were answered", () => {
    for (const questionsAnswered of [0, 1]) {
      expect(
        computeInterviewScore(rubric([5, 5, 5, 5, 5]), {
          questionsAnswered,
          endedEarly: false,
        }),
      ).toEqual({
        score: null,
        band: null,
        strongest: null,
        unscoredReason: "too_short",
      });
    }
    expect(
      computeInterviewScore(rubric([3, 3, 3, 3, 3]), {
        questionsAnswered: 2,
        endedEarly: false,
      }).score,
    ).toBe(50);
  });

  it("has no score when the interview ended early", () => {
    expect(
      computeInterviewScore(rubric([5, 5, 5, 5, 5]), {
        questionsAnswered: 6,
        endedEarly: true,
      }),
    ).toMatchObject({ score: null, unscoredReason: "ended_early" });
  });

  it("has no score when no criterion has evidence", () => {
    expect(
      computeInterviewScore(rubric([null, null, null, null, null]), ENOUGH),
    ).toMatchObject({ score: null, band: null, unscoredReason: "no_evidence" });
  });
});

describe("scoreBand", () => {
  it.each([
    [0, "developing"],
    [49, "developing"],
    [50, "good"],
    [74, "good"],
    [75, "ready"],
    [100, "ready"],
  ] as const)("puts %i in %s", (score, band) => {
    expect(scoreBand(score)).toBe(band);
  });
});
