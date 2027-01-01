/**
 * Offline eval of the review item theme classifier (the backfill prompt and
 * schema) against the labeled THEME_CASES. Makes real, paid OpenAI calls with
 * OPENAI_MODEL_REVIEW: never run it in CI or the unit suite.
 *
 *   cd backend && bun run eval:themes
 *
 * Prints accuracy, per-theme recall, every wrong or missing answer and the
 * tokens used.
 */
import { createReviewItemThemeClassifierNode } from "@/infrastructure/ai/langgraph/nodes/review-item-theme-classifier-node";
import { ReviewItemThemeClassifierAdapter } from "@/infrastructure/ai/langgraph/review-item-theme-classifier-adapter";
import { THEME_BACKFILL_BATCH_SIZE } from "@/modules/review-items/service/review-item-theme-backfill-service";
import { THEMES } from "@/shared/interview-themes/interview-themes";

import {
  summarizeThemeEval,
  type ThemeEvalAnswer,
} from "./summarize-theme-eval";
import { THEME_CASES } from "./theme-cases";

async function main(): Promise<void> {
  const classifier = new ReviewItemThemeClassifierAdapter(
    createReviewItemThemeClassifierNode(),
  );
  const cases = THEME_CASES.map((item, index) => ({
    ...item,
    id: `case-${index + 1}`,
  }));
  const answers: ThemeEvalAnswer[] = [];
  let promptTokens = 0;
  let completionTokens = 0;

  // Same batch size as the backfill, so the eval measures what runs in prod.
  for (
    let start = 0;
    start < cases.length;
    start += THEME_BACKFILL_BATCH_SIZE
  ) {
    const batch = cases.slice(start, start + THEME_BACKFILL_BATCH_SIZE);
    const { themes, usage } = await classifier.classify(batch);
    promptTokens += usage?.promptTokens ?? 0;
    completionTokens += usage?.completionTokens ?? 0;
    for (const item of batch) {
      answers.push({ ...item, actual: themes.get(item.id) ?? null });
    }
    console.info(`Classified ${answers.length}/${cases.length}`);
  }

  const summary = summarizeThemeEval(answers);

  console.info(
    `\nAccuracy: ${summary.correct}/${summary.total} (${(summary.accuracy * 100).toFixed(1)}%)`,
  );
  console.info("\nRecall per theme:");
  for (const theme of THEMES) {
    const recall = summary.perTheme.get(theme);
    if (recall) {
      console.info(`  ${theme}: ${recall.correct}/${recall.total}`);
    }
  }
  console.info("\nConfusions (expected -> actual):");
  if (summary.confusions.length === 0) {
    console.info("  none");
  }
  for (const confusion of summary.confusions) {
    console.info(
      `  ${confusion.expected} -> ${confusion.actual ?? "(missing)"}  | ${confusion.topic} / ${confusion.angle}`,
    );
  }
  console.info(
    `\nTokens: ${promptTokens} prompt + ${completionTokens} completion`,
  );
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
