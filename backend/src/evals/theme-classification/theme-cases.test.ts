import { describe, expect, it } from "vitest";

import { THEMES } from "@/shared/interview-themes/interview-themes";

import { summarizeThemeEval } from "./summarize-theme-eval";
import { THEME_CASES } from "./theme-cases";

// Checks the labeled set and the scoring only; the eval itself (paid calls)
// runs by hand with `bun run eval:themes`.
describe("THEME_CASES", () => {
  it("has 60-80 cases covering every theme at least twice", () => {
    expect(THEME_CASES.length).toBeGreaterThanOrEqual(60);
    expect(THEME_CASES.length).toBeLessThanOrEqual(80);
    for (const theme of THEMES) {
      const count = THEME_CASES.filter((item) => item.expected === theme);
      expect(count.length, theme).toBeGreaterThanOrEqual(2);
    }
  });

  it("has no duplicate (topic, angle) pairs", () => {
    const keys = THEME_CASES.map((item) => `${item.topic}|${item.angle}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("summarizeThemeEval", () => {
  it("counts accuracy, per-theme recall and confusions", () => {
    const [a, b, c] = THEME_CASES;
    const summary = summarizeThemeEval([
      { ...a!, actual: a!.expected },
      { ...b!, actual: "caching" },
      { ...c!, actual: null },
    ]);

    expect(summary.total).toBe(3);
    expect(summary.correct).toBe(1);
    expect(summary.accuracy).toBeCloseTo(1 / 3);
    expect(summary.perTheme.get(a!.expected)).toEqual({
      correct: 1,
      total: 3,
    });
    expect(summary.confusions.map((item) => item.actual)).toEqual([
      "caching",
      null,
    ]);
  });
});
