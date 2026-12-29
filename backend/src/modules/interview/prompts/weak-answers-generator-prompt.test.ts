import { describe, expect, it } from "vitest";

import { REVIEW_LEVEL_BAR } from "@/modules/interview/prompts/review-items-generator-prompt";
import {
  buildWeakAnswersGeneratorPrompt,
  INSTRUCTIONS_SECTION_HEADER,
  LEVEL_SECTION_HEADER,
  STRONGER_ANSWER_LEVEL_FOCUS,
  STRONGER_ANSWER_SECTION_HEADER,
} from "@/modules/interview/prompts/weak-answers-generator-prompt";
import { buildInterviewLocalePromptBlock } from "@/shared/interview-locale/interview-locale";

const structuredSummary = {
  personal_info: { name: "Maya Okafor", title: "Engineer", about: "" },
  skills: ["TypeScript"],
  experiences: [{ company: "Example Co", role: "Dev", highlights: ["APIs"] }],
  projects: [],
  certifications: [],
};

const baseParams = {
  transcript: "AI: How would you cache reads?\nHuman: With Redis.",
  structuredSummary,
};

describe("buildWeakAnswersGeneratorPrompt", () => {
  it("asks for the stronger answer as a guided structure, not a script", () => {
    const prompt = buildWeakAnswersGeneratorPrompt(baseParams);

    expect(prompt).toContain(STRONGER_ANSWER_SECTION_HEADER);
    expect(prompt).toContain("- strongerAnswer:");
    expect(prompt).toContain("never a script to memorize");
    expect(prompt).toContain(
      "direct answer → evidence and impact → trade-off → technical depth",
    );
    expect(prompt).toContain('"Start by saying…"');
  });

  it("forbids invented experience and asks for the kind of example instead", () => {
    const prompt = buildWeakAnswersGeneratorPrompt(baseParams);

    expect(prompt).toContain(
      "ONLY in the candidate's résumé and in what they said in the transcript",
    );
    expect(prompt).toContain("Never invent an employer, project, metric or experience");
    expect(prompt).toContain("describe the kind of example to bring instead");
  });

  it.each(["entry", "mid", "senior"] as const)(
    "adapts the bar and the stronger answer to the %s level",
    (level) => {
      const prompt = buildWeakAnswersGeneratorPrompt({ ...baseParams, level });

      expect(prompt).toContain(`${LEVEL_SECTION_HEADER}\n${level} — ${REVIEW_LEVEL_BAR[level]}`);
      expect(prompt).toContain(STRONGER_ANSWER_LEVEL_FOCUS[level]);
      for (const other of (["entry", "mid", "senior"] as const).filter(
        (value) => value !== level,
      )) {
        expect(prompt).not.toContain(STRONGER_ANSWER_LEVEL_FOCUS[other]);
      }
    },
  );

  it("defaults to the mid level and English for older callers", () => {
    const prompt = buildWeakAnswersGeneratorPrompt(baseParams);

    expect(prompt).toContain(STRONGER_ANSWER_LEVEL_FOCUS.mid);
    expect(prompt.endsWith(buildInterviewLocalePromptBlock("en"))).toBe(true);
  });

  it.each(["en", "pt"] as const)(
    "ends with the %s language block and keeps question and answer verbatim",
    (interviewLocale) => {
      const prompt = buildWeakAnswersGeneratorPrompt({
        ...baseParams,
        interviewLocale,
      });

      expect(prompt.endsWith(buildInterviewLocalePromptBlock(interviewLocale))).toBe(true);
      expect(prompt).toContain("verbatim from the transcript (never translated)");
      expect(prompt).toContain(
        "The language rule below applies to feedback, topic and strongerAnswer",
      );
    },
  );

  it("keeps the instructions before the stronger-answer block", () => {
    const prompt = buildWeakAnswersGeneratorPrompt({
      ...baseParams,
      jobDescription: "Backend engineer at Example Co",
    });

    expect(prompt.indexOf(INSTRUCTIONS_SECTION_HEADER)).toBeLessThan(
      prompt.indexOf(STRONGER_ANSWER_SECTION_HEADER),
    );
    expect(prompt).toContain("Backend engineer at Example Co");
  });
});
