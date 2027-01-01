import type { Theme } from "@/shared/interview-themes/interview-themes";

import type { ThemeCase } from "./theme-cases";

export type ThemeEvalAnswer = ThemeCase & { actual: Theme | null };

export type ThemeEvalSummary = {
  total: number;
  correct: number;
  accuracy: number;
  perTheme: Map<Theme, { correct: number; total: number }>;
  /** Wrong or missing answers, grouped by expected theme. */
  confusions: ThemeEvalAnswer[];
};

export function summarizeThemeEval(
  answers: ThemeEvalAnswer[],
): ThemeEvalSummary {
  const perTheme = new Map<Theme, { correct: number; total: number }>();
  let correct = 0;

  for (const answer of answers) {
    const hit = answer.actual === answer.expected;
    const recall = perTheme.get(answer.expected) ?? { correct: 0, total: 0 };
    recall.total += 1;
    if (hit) {
      recall.correct += 1;
      correct += 1;
    }
    perTheme.set(answer.expected, recall);
  }

  return {
    total: answers.length,
    correct,
    accuracy: answers.length === 0 ? 0 : correct / answers.length,
    perTheme,
    confusions: answers
      .filter((answer) => answer.actual !== answer.expected)
      .sort((a, b) => a.expected.localeCompare(b.expected)),
  };
}
