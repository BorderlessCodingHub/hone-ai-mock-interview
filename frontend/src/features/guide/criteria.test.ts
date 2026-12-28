import { describe, expect, it } from "vitest";

import { en } from "../app-locale/messages/en";
import { pt } from "../app-locale/messages/pt";

import { CRITERIA, CRITERION_ANCHORS, criterionHref } from "./criteria";

describe("evaluation criteria", () => {
  it("uses the backend rubric keys, in order", () => {
    expect(CRITERIA).toEqual([
      "answersTheQuestion",
      "evidenceAndImpact",
      "tradeOffs",
      "technicalDepth",
      "structureAndClarity",
    ]);
  });

  it("links each criterion to its anchor on the guide page", () => {
    expect(criterionHref("evidenceAndImpact")).toBe("/how-to-do-well#evidence");
    expect(new Set(Object.values(CRITERION_ANCHORS)).size).toBe(5);
  });

  it("names the criteria the same way everywhere", () => {
    expect(CRITERIA.map((c) => en.guide.criteria[c].name)).toEqual([
      "Answers the question",
      "Evidence and impact",
      "Trade-offs",
      "Technical depth",
      "Structure and clarity",
    ]);
    expect(CRITERIA.map((c) => pt.guide.criteria[c].name)).toEqual([
      "Responde à pergunta",
      "Evidência e impacto",
      "Trade-offs",
      "Profundidade técnica",
      "Estrutura e clareza",
    ]);
  });
});
