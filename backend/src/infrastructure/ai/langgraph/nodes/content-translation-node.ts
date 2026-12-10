import { ChatPromptTemplate } from "@langchain/core/prompts";
import type { ChatOpenAI } from "@langchain/openai";
import { z } from "zod";

import { createTranslationModel } from "@/infrastructure/ai/openai-models";
import { buildContentTranslationPrompt } from "@/modules/content-translation/prompts/content-translation-prompt";
import type { TranslationSegment } from "@/modules/content-translation/protocols/content-translator";
import type { InterviewLocale } from "@/shared";

export const contentTranslationOutputSchema = z.object({
  translations: z.array(
    z.object({
      id: z.string(),
      text: z.string(),
    }),
  ),
});

export type ContentTranslationOutput = z.infer<
  typeof contentTranslationOutputSchema
>;

export type StructuredTranslationModel = {
  invoke: (input: unknown) => Promise<unknown>;
};

export type ContentTranslationNodeDeps = {
  model?: ChatOpenAI;
  structuredModel?: StructuredTranslationModel;
};

export function createContentTranslationNode(
  deps: ContentTranslationNodeDeps = {},
) {
  const structuredModel =
    deps.structuredModel ??
    (deps.model ?? createTranslationModel()).withStructuredOutput(
      contentTranslationOutputSchema,
      { name: "content_translation" },
    );

  return async function contentTranslationNode(
    segments: TranslationSegment[],
    targetLocale: InterviewLocale,
  ): Promise<ContentTranslationOutput> {
    const promptText = buildContentTranslationPrompt(segments, targetLocale);

    // Pass the prompt as a template variable so braces in the content are
    // not parsed as LangChain placeholders.
    const promptTemplate = ChatPromptTemplate.fromMessages([
      ["human", "{prompt}"],
    ]);
    const chain = promptTemplate.pipe(structuredModel);
    const raw = await chain.invoke(
      { prompt: promptText },
      { runName: "content-translation", tags: ["content-translation"] },
    );
    return contentTranslationOutputSchema.parse(raw);
  };
}
