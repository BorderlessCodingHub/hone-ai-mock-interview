import { describe, expect, it } from "vitest";

import {
  THEME_DESCRIPTIONS,
  THEMES,
  formatThemeListForPrompt,
  isTheme,
  themeSchema,
} from "./interview-themes";

// Stored on InterviewTopicOutcome / ReviewItem rows: never rename or remove.
const STORED_THEMES = [
  "algorithms-data-structures",
  "language-fundamentals",
  "testing",
  "api-design",
  "protocols-realtime",
  "databases-modeling",
  "databases-performance",
  "caching",
  "concurrency-async",
  "distributed-systems",
  "messaging-queues",
  "system-design",
  "architecture-patterns",
  "domain-modeling",
  "security-auth",
  "observability",
  "performance-frontend",
  "frontend-architecture",
  "devops-ci-cd",
  "cloud-infrastructure",
  "reliability-incidents",
  "ai-llm-engineering",
  "product-thinking",
  "collaboration-leadership",
];

describe("THEMES", () => {
  it("holds the 27 fixed themes without duplicates", () => {
    expect(THEMES).toHaveLength(27);
    expect(new Set(THEMES).size).toBe(THEMES.length);
  });

  it("keeps every stored theme id and adds the new ones", () => {
    expect(THEMES).toEqual(expect.arrayContaining(STORED_THEMES));
    expect(THEMES).toEqual(
      expect.arrayContaining([
        "mobile-development",
        "data-engineering",
        "machine-learning",
      ]),
    );
  });

  it("uses lowercase kebab-case slugs", () => {
    for (const theme of THEMES) {
      expect(theme).toMatch(/^[a-z]+(-[a-z]+)*$/);
    }
  });

  it("accepts only listed themes", () => {
    expect(isTheme("testing")).toBe(true);
    expect(isTheme("system-design")).toBe(true);
    expect(isTheme("machine-learning")).toBe(true);
    expect(isTheme("Testing")).toBe(false);
    expect(isTheme("made-up-theme")).toBe(false);
    expect(isTheme(null)).toBe(false);
    expect(themeSchema.safeParse("caching").success).toBe(true);
  });
});

describe("THEME_DESCRIPTIONS", () => {
  it("describes every theme in one non-empty line", () => {
    expect(Object.keys(THEME_DESCRIPTIONS).sort()).toEqual([...THEMES].sort());
    for (const description of Object.values(THEME_DESCRIPTIONS)) {
      expect(description.trim().length).toBeGreaterThan(20);
      expect(description).not.toContain("\n");
    }
  });

  it("only points to themes that exist", () => {
    // "... goes to X" / "... go to X" name the theme an item belongs to instead.
    const mentioned = Object.values(THEME_DESCRIPTIONS).flatMap((description) =>
      [...description.matchAll(/\bgoe?s? to ([a-z]+(?:-[a-z]+)*)/g)].map(
        (match) => match[1],
      ),
    );
    expect(mentioned.length).toBeGreaterThan(5);
    for (const theme of mentioned) {
      expect(isTheme(theme)).toBe(true);
    }
  });
});

describe("formatThemeListForPrompt", () => {
  it("renders one line per theme with its description", () => {
    const lines = formatThemeListForPrompt().split("\n");

    expect(lines).toHaveLength(THEMES.length);
    THEMES.forEach((theme, index) => {
      expect(lines[index]).toBe(`  - ${theme}: ${THEME_DESCRIPTIONS[theme]}`);
    });
  });

  it("uses the given indent", () => {
    expect(formatThemeListForPrompt("").startsWith("- ")).toBe(true);
  });
});
