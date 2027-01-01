import type { BaseCallbackHandler } from "@langchain/core/callbacks/base";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import type { ChatOpenAI } from "@langchain/openai";
import { z } from "zod";

import { createReviewModel } from "@/infrastructure/ai/openai-models";
import {
  buildReviewItemThemeClassifierPrompt,
  type ReviewItemForThemeClassification,
} from "@/modules/review-items/prompts/review-item-theme-classifier-prompt";

/**
 * The theme is a plain string, not an enum, so one bad value does not fail
 * the whole batch; the adapter keeps only valid themes.
 */
export const reviewItemThemeClassifierOutputSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      theme: z.string(),
    }),
  ),
});

export type ReviewItemThemeClassifierOutput = z.infer<
  typeof reviewItemThemeClassifierOutputSchema
>;

/**
 * Most one classification call may take, retries included. The review
 * model's own limits (OPENAI_TIMEOUT_MS / OPENAI_MAX_RETRIES) still apply
 * per attempt.
 */
export const THEME_CLASSIFIER_TIMEOUT_MS = 60_000;

export type StructuredThemeClassifierModel = {
  invoke: (input: unknown) => Promise<unknown>;
};

export type ReviewItemThemeClassifierNodeDeps = {
  model?: ChatOpenAI;
  structuredModel?: StructuredThemeClassifierModel;
};

export function createReviewItemThemeClassifierNode(
  deps: ReviewItemThemeClassifierNodeDeps = {},
) {
  const structuredModel =
    deps.structuredModel ??
    (deps.model ?? createReviewModel()).withStructuredOutput(
      reviewItemThemeClassifierOutputSchema,
      { name: "review_item_themes" },
    );

  return async function reviewItemThemeClassifierNode(
    items: ReviewItemForThemeClassification[],
    callbacks?: BaseCallbackHandler[],
  ): Promise<ReviewItemThemeClassifierOutput> {
    const promptText = buildReviewItemThemeClassifierPrompt(items);

    // Pass the prompt as a template variable so braces in the content are
    // not parsed as LangChain placeholders.
    const promptTemplate = ChatPromptTemplate.fromMessages([
      ["human", "{prompt}"],
    ]);
    const chain = promptTemplate.pipe(structuredModel);
    const raw = await chain.invoke(
      { prompt: promptText },
      {
        runName: "review-item-theme-classifier",
        tags: ["review-item-theme-backfill"],
        timeout: THEME_CLASSIFIER_TIMEOUT_MS,
        ...(callbacks ? { callbacks } : {}),
      },
    );
    return reviewItemThemeClassifierOutputSchema.parse(raw);
  };
}
