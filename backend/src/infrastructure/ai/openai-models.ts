import { ChatOpenAI } from "@langchain/openai";

import { env } from "@/config/env";

/**
 * Heuristic for OpenAI reasoning models (gpt-5 family).
 * Reasoning models reject `temperature`/`top_p` with HTTP 400.
 *
 * @see https://platform.openai.com/docs/guides/reasoning
 */
export function isReasoningModel(model: string): boolean {
  return /^gpt-5/.test(model) && !model.includes("-chat-latest");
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
    // Extended retention for multi-turn sessions that may pause (pre-gpt-5.6 models).
    promptCacheRetention: "24h",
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
 * review model, with minimal reasoning (translation needs none) and at most
 * one retry, so a slow call fails fast instead of piling up.
 */
export function createTranslationModel(): ChatOpenAI {
  const model = env.OPENAI_MODEL_REVIEW;
  return new ChatOpenAI({
    model,
    apiKey: env.OPENAI_API_KEY,
    timeout: Math.min(env.OPENAI_TIMEOUT_MS, TRANSLATION_TIMEOUT_MS),
    maxRetries: Math.min(env.OPENAI_MAX_RETRIES, 1),
    ...(isReasoningModel(model) ? { reasoning: { effort: "minimal" } } : {}),
  });
}
