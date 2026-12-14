import { describe, expect, it } from "vitest";

import { onboarding as en } from "../../app-locale/messages/en/onboarding";
import { onboarding as pt } from "../../app-locale/messages/pt/onboarding";

import { APP_FRAME, TOUR_STORIES } from "./tour-stories";

describe("TOUR_STORIES", () => {
  it("ends on the closing story and plays a clip before it", () => {
    expect(TOUR_STORIES.at(-1)?.kind).toBe("finale");
    for (const story of TOUR_STORIES.slice(0, -1)) {
      expect(story.kind).toBe("phone");
    }
  });

  it("keeps every highlight inside the recorded screen", () => {
    for (const story of TOUR_STORIES) {
      if (!("highlight" in story)) continue;
      const { x, y, width, height } = story.highlight;
      expect(x).toBeGreaterThanOrEqual(0);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(x + width).toBeLessThanOrEqual(APP_FRAME.width);
      expect(y + height).toBeLessThanOrEqual(APP_FRAME.height);
      const { from = 0, until = Infinity } = story.highlight as {
        from?: number;
        until?: number;
      };
      expect(from).toBeLessThan(until);
    }
  });

  it("has a title and text for every story in both languages", () => {
    for (const messages of [en, pt]) {
      for (const story of TOUR_STORIES) {
        expect(messages.steps[story.id].title).not.toBe("");
        expect(messages.steps[story.id].content).not.toBe("");
      }
    }
  });
});
