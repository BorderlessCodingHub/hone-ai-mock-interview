import { ChatOpenAI } from "@langchain/openai";

import { env } from "@/config/env";

/**
 * Heuristic for OpenAI reasoning models (gpt-5 and later generations).
 * Reasoning models reject `temperature`/`top_p` with HTTP 400.
 *
 * @see https://platform.openai.com/docs/guides/reasoning
 */
export function isReasoningModel(model: string): boolean {
  const generation = Number(/^gpt-(\d+)/.exec(model)?.[1] ?? 0);
  return generation >= 5 && !model.includes("-chat-latest");
}

function createBaseOpenAIModel(model: string): ChatOpenAI {
  return new ChatOpenAI({
    model,
    apiKey: env.OPENAI_API_KEY,
  });
}

/**
 * Bounds each OpenAI call so a hung request fails (and the user sees a
 * clear error) instead of hanging the turn through LangChain's default
 * 6 retries with backoff.
 */
function requestLimits(): { timeout: number; maxRetries: number } {
  return {
    timeout: env.OPENAI_TIMEOUT_MS,
    maxRetries: env.OPENAI_MAX_RETRIES,
  };
}

export function createInterviewModel(): ChatOpenAI {
  return new ChatOpenAI({
    model: env.OPENAI_MODEL_INTERVIEW,
    apiKey: env.OPENAI_API_KEY,
    // No promptCacheRetention: gpt-5.6 and later replaced it with
    // prompt_cache_options.ttl, whose default (30m) is what we want.
    ...requestLimits(),
  });
}

export function createExtractionModel(): ChatOpenAI {
  return createBaseOpenAIModel(env.OPENAI_MODEL_EXTRACTION);
}

export function createReviewModel(): ChatOpenAI {
  return new ChatOpenAI({
    model: env.OPENAI_MODEL_REVIEW,
    apiKey: env.OPENAI_API_KEY,
    ...requestLimits(),
  });
}

/** Most a single translation call may take; list pages stop waiting sooner. */
const TRANSLATION_TIMEOUT_MS = 45_000;

/**
 * Model for translating stored AI content into the UI language: the cheap
 * review model, with low reasoning (the lowest effort every current model
 * accepts; gpt-6 dropped "minimal") and at most one retry, so a slow call
 * fails fast instead of piling up.
 */
export function createTranslationModel(): ChatOpenAI {
  const model = env.OPENAI_MODEL_REVIEW;
  return new ChatOpenAI({
    model,
    apiKey: env.OPENAI_API_KEY,
    timeout: Math.min(env.OPENAI_TIMEOUT_MS, TRANSLATION_TIMEOUT_MS),
    maxRetries: Math.min(env.OPENAI_MAX_RETRIES, 1),
    // Sent through modelKwargs because @langchain/openai 1.4 silently drops
    // `reasoning` for models it does not know as reasoning models (gpt-6).
    ...(isReasoningModel(model)
      ? { modelKwargs: { reasoning_effort: "low" } }
      : {}),
  });
}
