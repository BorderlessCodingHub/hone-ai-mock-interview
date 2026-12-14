import { describe, expect, it } from "vitest";

import { onboarding as en } from "../../app-locale/messages/en/onboarding";
import { onboarding as pt } from "../../app-locale/messages/pt/onboarding";

import { clipForLocale } from "./clips";
import {
  APP_FRAME,
  highlightForLocale,
  TOUR_STORIES,
  type Highlight,
} from "./tour-stories";

describe("TOUR_STORIES", () => {
  it("ends on the closing story and plays a clip before it", () => {
    expect(TOUR_STORIES.at(-1)?.kind).toBe("finale");
    for (const story of TOUR_STORIES.slice(0, -1)) {
      expect(story.kind).toBe("phone");
    }
  });

  it("keeps every highlight inside the recorded screen", () => {
    for (const story of TOUR_STORIES) {
      for (const locale of ["en", "pt"] as const) {
        const highlight = highlightForLocale(story, locale);
        if (!highlight) continue;
        const { x, y, width, height, from = 0, until = Infinity } = highlight;
        expect(x).toBeGreaterThanOrEqual(0);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(x + width).toBeLessThanOrEqual(APP_FRAME.width);
        expect(y + height).toBeLessThanOrEqual(APP_FRAME.height);
        expect(from).toBeLessThan(until);
      }
    }
  });

  it("points at the Portuguese clip's own box where its labels move things", () => {
    const start = TOUR_STORIES.find((story) => story.id === "startPractice");
    if (!start) throw new Error("no startPractice story");
    expect(highlightForLocale(start, "en")).toMatchObject({ y: 283 });
    expect(highlightForLocale(start, "pt")).toMatchObject({ y: 340 });
  });

  it("keeps the English box when a language has none of its own", () => {
    const nav = TOUR_STORIES.find((story) => story.id === "mobileNav");
    if (!nav) throw new Error("no mobileNav story");
    expect(highlightForLocale(nav, "pt")).toEqual(nav.highlight);
  });

  it("has a box of its own only for a clip recorded in that language", () => {
    for (const story of TOUR_STORIES) {
      if (!("localeHighlights" in story)) continue;
      const localized: Partial<Record<"en" | "pt", Highlight>> =
        story.localeHighlights;
      for (const locale of Object.keys(localized) as ("en" | "pt")[]) {
        expect(clipForLocale(story.video, locale)).not.toBe(story.video);
      }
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
