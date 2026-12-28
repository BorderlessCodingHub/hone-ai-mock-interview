import { describe, expect, it } from "vitest";

import { THEMES, isTheme, themeSchema } from "./interview-themes";

describe("THEMES", () => {
  it("holds the 24 fixed themes without duplicates", () => {
    expect(THEMES).toHaveLength(24);
    expect(new Set(THEMES).size).toBe(THEMES.length);
  });

  it("uses lowercase kebab-case slugs", () => {
    for (const theme of THEMES) {
      expect(theme).toMatch(/^[a-z]+(-[a-z]+)*$/);
    }
  });

  it("accepts only listed themes", () => {
    expect(isTheme("testing")).toBe(true);
    expect(isTheme("system-design")).toBe(true);
    expect(isTheme("Testing")).toBe(false);
    expect(isTheme("made-up-theme")).toBe(false);
    expect(isTheme(null)).toBe(false);
    expect(themeSchema.safeParse("caching").success).toBe(true);
  });
});
