import { ChatPromptTemplate } from "@langchain/core/prompts";
import type { RunnableConfig } from "@langchain/core/runnables";
import type { ChatOpenAI } from "@langchain/openai";

import type { StructuredReviewModel } from "@/infrastructure/ai/langgraph/nodes/review-items-generator-node";
import { createReviewModel } from "@/infrastructure/ai/openai-models";
import {
  buildInterviewEvaluationPrompt,
  type BuildInterviewEvaluationPromptParams,
} from "@/modules/interview/prompts/interview-evaluation-prompt";
import {
  interviewEvaluationModelOutputSchema,
  interviewEvaluationStructuredOutputSchema,
  normalizeEvaluationOutput,
  type InterviewEvaluationGeneratorOutput,
} from "@/modules/interview/validations/interview-evaluation-schemas";

export type InterviewEvaluationNodeDeps = {
  model?: ChatOpenAI;
  structuredModel?: StructuredReviewModel;
};

/**
 * Structured post-interview evaluation. Always the review model (the same one
 * that writes the review items), so scores stay comparable between
 * interviews; the output is validated with zod and normalized.
 */
export function createInterviewEvaluationNode(
  deps: InterviewEvaluationNodeDeps = {},
) {
  const structuredModel =
    deps.structuredModel ??
    (deps.model ?? createReviewModel()).withStructuredOutput(
      interviewEvaluationStructuredOutputSchema,
    );

  return async function interviewEvaluationNode(
    input: BuildInterviewEvaluationPromptParams,
    config?: RunnableConfig,
  ): Promise<InterviewEvaluationGeneratorOutput> {
    const promptText = buildInterviewEvaluationPrompt(input);

    // Pass the prompt as a template variable so braces in the transcript or
    // résumé are not parsed as LangChain placeholders.
    const chain = ChatPromptTemplate.fromMessages([["human", "{prompt}"]]).pipe(
      structuredModel,
    );
    const invokeInput = { prompt: promptText };
    const raw = config
      ? await chain.invoke(invokeInput, config)
      : await chain.invoke(invokeInput);
    return normalizeEvaluationOutput(
      interviewEvaluationModelOutputSchema.parse(raw),
    );
  };
}
