import { describe, expect, it } from "vitest";

import { en } from "../app-locale/messages/en";
import { pt } from "../app-locale/messages/pt";

import { LEVEL_ANCHORS, LEVEL_ORDER, levelHref } from "./levels";

describe("level expectations", () => {
  it.each([
    ["en", en],
    ["pt", pt],
  ])("gives every level a sentence and 2-3 bullets in %s", (_, messages) => {
    for (const level of LEVEL_ORDER) {
      const item = messages.guide.levels.items[level];
      const bullets = Object.values(item.bullets);
      expect(item.sentence.trim().length).toBeGreaterThan(20);
      expect(bullets.length).toBeGreaterThanOrEqual(2);
      expect(bullets.length).toBeLessThanOrEqual(3);
      for (const bullet of bullets) {
        expect(bullet.trim()).not.toBe("");
      }
    }
  });

  it("keeps the agreed Portuguese sentences", () => {
    expect(pt.guide.levels.items.entry.sentence).toMatch(
      /^Foque nos fundamentos e na lógica\./,
    );
    expect(pt.guide.levels.items.mid.sentence).toMatch(
      /^Treine sua autonomia\./,
    );
    expect(pt.guide.levels.items.senior.sentence).toMatch(
      /^O jogo aqui é arquitetura e trade-offs\./,
    );
  });

  it("links each level to its own anchor on the guide page", () => {
    expect(levelHref("mid")).toBe("/how-to-do-well#level-mid");
    expect(new Set(Object.values(LEVEL_ANCHORS)).size).toBe(3);
  });
});
