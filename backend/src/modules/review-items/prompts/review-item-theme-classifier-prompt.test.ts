import { describe, expect, it } from "vitest";

import {
  THEME_DESCRIPTIONS,
  THEMES,
  buildThemeRuleForPrompt,
} from "@/shared/interview-themes/interview-themes";

import {
  buildReviewItemThemeClassifierPrompt,
  INSTRUCTIONS_SECTION_HEADER,
  ITEMS_SECTION_HEADER,
  PERSONA_SECTION_HEADER,
  THEME_CLASSIFIER_DESCRIPTION_MAX_CHARS,
} from "./review-item-theme-classifier-prompt";

const item = {
  id: "item-1",
  topic: "caching",
  angle: "write-path invalidation",
  description: "Practice cache invalidation on writes.",
};

describe("buildReviewItemThemeClassifierPrompt", () => {
  it("orders role, items and instructions", () => {
    const prompt = buildReviewItemThemeClassifierPrompt([item]);

    const role = prompt.indexOf(PERSONA_SECTION_HEADER);
    const items = prompt.indexOf(ITEMS_SECTION_HEADER);
    const instructions = prompt.indexOf(INSTRUCTIONS_SECTION_HEADER);

    expect(role).toBe(0);
    expect(items).toBeGreaterThan(role);
    expect(instructions).toBeGreaterThan(items);
  });

  it("lists every theme with its description, as the generator does", () => {
    const prompt = buildReviewItemThemeClassifierPrompt([item]);

    expect(prompt).toContain(buildThemeRuleForPrompt());
    for (const theme of THEMES) {
      expect(prompt).toContain(`- ${theme}: ${THEME_DESCRIPTIONS[theme]}`);
    }
  });

  it("sends id, topic, angle and description of each item as JSON", () => {
    const prompt = buildReviewItemThemeClassifierPrompt([
      item,
      { ...item, id: "item-2", topic: "testes", angle: "mocks" },
    ]);

    expect(prompt).toContain('"id": "item-1"');
    expect(prompt).toContain('"id": "item-2"');
    expect(prompt).toContain('"angle": "write-path invalidation"');
    expect(prompt).toContain('"description": "Practice cache invalidation');
  });

  it("truncates long descriptions", () => {
    const long = "x".repeat(THEME_CLASSIFIER_DESCRIPTION_MAX_CHARS + 50);
    const prompt = buildReviewItemThemeClassifierPrompt([
      { ...item, description: long },
    ]);

    expect(prompt).toContain(
      `"${"x".repeat(THEME_CLASSIFIER_DESCRIPTION_MAX_CHARS)}…"`,
    );
    expect(prompt).not.toContain(long);
  });
});
