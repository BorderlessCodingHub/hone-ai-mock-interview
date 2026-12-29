import { describe, expect, it } from "vitest";

import type { SessionEvaluation } from "@/types/interview";

import { hasScore } from "./score";

const scored = { score: 71, band: "good" } as SessionEvaluation;

describe("hasScore", () => {
  it("is true only for an evaluation with a score and a band", () => {
    expect(hasScore(scored)).toBe(true);
    expect(hasScore({ ...scored, score: null, band: null })).toBe(false);
    expect(hasScore(null)).toBe(false);
    expect(hasScore(undefined)).toBe(false);
  });
});
