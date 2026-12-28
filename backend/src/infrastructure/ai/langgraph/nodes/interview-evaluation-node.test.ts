import type { HumanMessage } from "@langchain/core/messages";
import { RunnableLambda } from "@langchain/core/runnables";
import { describe, expect, it, vi } from "vitest";

import { EVALUATION_RUBRIC_HEADER } from "@/modules/interview/prompts/interview-evaluation-prompt";
import type { StructuredSummary } from "@/modules/resumes/validations/resume-schemas";

import { createInterviewEvaluationNode } from "./interview-evaluation-node";
import type { StructuredReviewModel } from "./review-items-generator-node";

const structuredSummary: StructuredSummary = {
  personal_info: { name: "Maya Okafor", title: "Engineer", about: "" },
  skills: ["TypeScript"],
  experiences: [],
  projects: [],
  certifications: [],
};

const baseInput = {
  transcript:
    "ai: How do you invalidate a cache? {not a placeholder}\nhuman: TTLs.",
  structuredSummary,
  interviewLocale: "en" as const,
  level: "mid" as const,
};

const validOutput = {
  rubric: {
    answersTheQuestion: { score: 3, evidence: "Answered directly." },
    evidenceAndImpact: { score: null, evidence: "No examples." },
    tradeOffs: { score: 2, evidence: "No alternatives." },
    technicalDepth: { score: 3, evidence: "Correct basics." },
    structureAndClarity: { score: 4, evidence: "Clear." },
  },
  topics: [
    { theme: "caching", topic: "Cache invalidation", outcome: "partial" },
  ],
};

function promptFrom(input: unknown): string {
  if (
    typeof input === "object" &&
    input !== null &&
    "toChatMessages" in input &&
    typeof input.toChatMessages === "function"
  ) {
    const messages = input.toChatMessages() as HumanMessage[];
    return String(messages[0]?.content ?? "");
  }
  return "";
}

function nodeWith(invoke: (input: unknown) => unknown) {
  return createInterviewEvaluationNode({
    structuredModel: RunnableLambda.from(
      invoke,
    ) as unknown as StructuredReviewModel,
  });
}

describe("createInterviewEvaluationNode", () => {
  it("sends the rendered prompt (braces kept as text) and returns the parsed output", async () => {
    const invoke = vi.fn().mockResolvedValue(validOutput);

    const result = await nodeWith(invoke)(baseInput);

    expect(invoke).toHaveBeenCalledOnce();
    const prompt = promptFrom(invoke.mock.calls[0]?.[0]);
    expect(prompt).toContain(EVALUATION_RUBRIC_HEADER);
    expect(prompt).toContain("{not a placeholder}");
    expect(result).toEqual(validOutput);
  });

  it.each([
    ["a score above 5", { answersTheQuestion: { score: 6, evidence: "" } }],
    [
      "a fractional score",
      { answersTheQuestion: { score: 3.5, evidence: "" } },
    ],
  ])("rejects %s", async (_label, rubricPatch) => {
    const invoke = vi.fn().mockResolvedValue({
      ...validOutput,
      rubric: { ...validOutput.rubric, ...rubricPatch },
    });

    await expect(nodeWith(invoke)(baseInput)).rejects.toThrow();
  });

  it("rejects a theme outside the fixed list", async () => {
    const invoke = vi.fn().mockResolvedValue({
      ...validOutput,
      topics: [{ theme: "blockchain", topic: "Ledgers", outcome: "missed" }],
    });

    await expect(nodeWith(invoke)(baseInput)).rejects.toThrow();
  });

  it("rejects a missing criterion", async () => {
    const { tradeOffs: _omitted, ...rubric } = validOutput.rubric;
    const invoke = vi.fn().mockResolvedValue({ ...validOutput, rubric });

    await expect(nodeWith(invoke)(baseInput)).rejects.toThrow();
  });
});
