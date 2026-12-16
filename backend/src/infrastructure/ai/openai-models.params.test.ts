import { afterEach, describe, expect, it, vi } from "vitest";

import { env } from "@/config/env";

import { createInterviewModel, createTranslationModel } from "./openai-models";

// Uses the real ChatOpenAI (no request is made) to check what reaches OpenAI:
// the library drops or renames some options depending on the model name.
vi.mock("@/config/env", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/config/env")>();
  return { env: { ...original.env } };
});

const original = { ...env };

describe("request parameters sent to OpenAI", () => {
  afterEach(() => {
    Object.assign(env, original);
  });

  it.each(["gpt-6-luna", "gpt-6.2-sol", "gpt-5.5"])(
    "translation with %s asks for low reasoning effort",
    (model) => {
      Object.assign(env, { OPENAI_MODEL_REVIEW: model });

      const params = createTranslationModel().invocationParams({});

      expect(params).toMatchObject({ model, reasoning_effort: "low" });
    },
  );

  it("translation with a non-reasoning model sends no reasoning effort", () => {
    Object.assign(env, { OPENAI_MODEL_REVIEW: "gpt-4o" });

    const params = createTranslationModel().invocationParams({});

    expect(params).not.toHaveProperty("reasoning_effort");
  });

  it("interview with gpt-6.2-sol sends no parameter the model dropped", () => {
    Object.assign(env, { OPENAI_MODEL_INTERVIEW: "gpt-6.2-sol" });

    const params = JSON.parse(
      JSON.stringify(createInterviewModel().invocationParams({})),
    );

    expect(params.model).toBe("gpt-6.2-sol");
    expect(params).not.toHaveProperty("prompt_cache_retention");
    expect(params).not.toHaveProperty("temperature");
    expect(params).not.toHaveProperty("top_p");
  });
});
