import { ChatOpenAI } from "@langchain/openai";
import { describe, expect, it } from "vitest";
import type { z } from "zod";

import { reviewItemThemeClassifierModelOutputSchema } from "@/infrastructure/ai/langgraph/nodes/review-item-theme-classifier-node";
import { interviewEvaluationStructuredOutputSchema } from "@/modules/interview/validations/interview-evaluation-schemas";
import { reviewItemsGeneratorModelOutputSchema } from "@/modules/interview/validations/interview-schemas";
import { THEMES } from "@/shared/interview-themes/interview-themes";

type SentResponseFormat = {
  type: string;
  json_schema: { strict?: boolean; schema: Record<string, unknown> };
};

/**
 * Calls withStructuredOutput the way the nodes do (no options) against a
 * stubbed fetch, and returns the response_format the installed
 * @langchain/openai actually sent. No network call is made.
 */
async function sentResponseFormat(
  schema: z.ZodType,
): Promise<SentResponseFormat> {
  let body: { response_format?: SentResponseFormat } | undefined;
  const fakeFetch = async (_url: unknown, init?: { body?: unknown }) => {
    body = JSON.parse(String(init?.body));
    // The reply does not matter: only the request is checked.
    return new Response(JSON.stringify({ error: { message: "stub" } }), {
      status: 400,
      headers: { "content-type": "application/json" },
    });
  };
  const model = new ChatOpenAI({
    model: "gpt-6-luna",
    apiKey: "test-key",
    maxRetries: 0,
    configuration: { fetch: fakeFetch as unknown as typeof fetch },
  });

  await model
    .withStructuredOutput(schema)
    .invoke("classify")
    .catch(() => undefined);

  if (!body?.response_format) throw new Error("no response_format sent");
  return body.response_format;
}

function themeEnumsIn(node: unknown): unknown[][] {
  if (typeof node !== "object" || node === null) return [];
  const record = node as Record<string, unknown>;
  const properties = record.properties as
    | Record<string, { enum?: unknown[] }>
    | undefined;
  const found: unknown[][] = properties?.theme?.enum
    ? [properties.theme.enum]
    : [];
  for (const value of Object.values(record)) found.push(...themeEnumsIn(value));
  return found;
}

describe.each([
  ["review items generator", reviewItemsGeneratorModelOutputSchema],
  ["interview evaluation", interviewEvaluationStructuredOutputSchema],
  ["theme backfill", reviewItemThemeClassifierModelOutputSchema],
])("%s structured output", (_name, schema) => {
  it("is sent as a strict json_schema whose theme is the THEMES enum", async () => {
    const format = await sentResponseFormat(schema);

    expect(format.type).toBe("json_schema");
    expect(format.json_schema.strict).toBe(true);
    expect(themeEnumsIn(format.json_schema.schema)).toEqual([[...THEMES]]);
  });
});
