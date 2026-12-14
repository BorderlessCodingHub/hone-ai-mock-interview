import { describe, expect, it } from "vitest";

import { onboarding as en } from "../../app-locale/messages/en/onboarding";
import { onboarding as pt } from "../../app-locale/messages/pt/onboarding";

import { clipForLocale } from "./clips";
import {
  APP_FRAME,
  activeHighlight,
  highlightsForLocale,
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

  it("keeps every highlight inside the recorded screen, in clip order", () => {
    for (const story of TOUR_STORIES) {
      for (const locale of ["en", "pt"] as const) {
        let previousUntil = 0;
        for (const highlight of highlightsForLocale(story, locale)) {
          const { x, y, width, height, from = 0, until = Infinity } = highlight;
          expect(x).toBeGreaterThanOrEqual(0);
          expect(y).toBeGreaterThanOrEqual(0);
          expect(x + width).toBeLessThanOrEqual(APP_FRAME.width);
          expect(y + height).toBeLessThanOrEqual(APP_FRAME.height);
          expect(from).toBeLessThan(until);
          expect(from).toBeGreaterThanOrEqual(previousUntil);
          previousUntil = until;
        }
      }
    }
  });

  it("asks for the resume before starting a practice", () => {
    const ids = TOUR_STORIES.map((story) => story.id);
    expect(ids.indexOf("uploadResume")).toBe(ids.indexOf("startPractice") - 1);
  });

  it("points at the Portuguese clip's own boxes where its labels move things", () => {
    const start = TOUR_STORIES.find((story) => story.id === "startPractice");
    if (!start) throw new Error("no startPractice story");
    expect(highlightsForLocale(start, "en")[0]).toMatchObject({ y: 283 });
    expect(highlightsForLocale(start, "pt")[0]).toMatchObject({ y: 340 });
  });

  it("keeps the English boxes when a language has none of its own", () => {
    const nav = TOUR_STORIES.find((story) => story.id === "mobileNav");
    if (!nav) throw new Error("no mobileNav story");
    expect(highlightsForLocale(nav, "pt")).toEqual(nav.highlights);
  });

  it("has boxes of its own only for a clip recorded in that language", () => {
    for (const story of TOUR_STORIES) {
      if (!("localeHighlights" in story)) continue;
      const localized: Partial<Record<"en" | "pt", readonly Highlight[]>> =
        story.localeHighlights;
      for (const locale of Object.keys(localized) as ("en" | "pt")[]) {
        expect(clipForLocale(story.video, locale)).not.toBe(story.video);
      }
    }
  });
});

describe("activeHighlight", () => {
  const boxes: Highlight[] = [
    { x: 0, y: 0, width: 10, height: 10, until: 2 },
    { x: 0, y: 20, width: 10, height: 10, from: 3, until: 5 },
  ];

  it("shows the box whose window holds the clip time", () => {
    expect(activeHighlight(boxes, 1, false)).toBe(boxes[0]);
    expect(activeHighlight(boxes, 4, false)).toBe(boxes[1]);
  });

  it("shows none between windows", () => {
    expect(activeHighlight(boxes, 2.5, false)).toBeUndefined();
    expect(activeHighlight(boxes, 6, false)).toBeUndefined();
  });

  it("keeps the first box with reduced motion, on the poster", () => {
    expect(activeHighlight(boxes, 4, true)).toBe(boxes[0]);
  });
});

describe("tour copy", () => {
  it("has a title and text for every story in both languages", () => {
    for (const messages of [en, pt]) {
      for (const story of TOUR_STORIES) {
        expect(messages.steps[story.id].title).not.toBe("");
        expect(messages.steps[story.id].content).not.toBe("");
      }
    }
  });
});
