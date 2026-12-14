import { describe, expect, it } from "vitest";

import { clipForLocale, LOCALIZED_CLIPS } from "./clips";
import { STORIES } from "./stories";
import { TOUR_STORIES } from "./tour-stories";

describe("clipForLocale", () => {
  it("plays the Portuguese recording in Portuguese", () => {
    expect(clipForLocale("/onboarding/tour-start", "pt")).toBe(
      "/onboarding/tour-start.pt",
    );
  });

  it("keeps the English recording in English", () => {
    expect(clipForLocale("/onboarding/tour-start", "en")).toBe(
      "/onboarding/tour-start",
    );
  });

  it("falls back to English when a clip has no recording in the language", () => {
    expect(clipForLocale("/landing/videos/mobile-practice", "pt")).toBe(
      "/landing/videos/mobile-practice",
    );
  });

  it("has a Portuguese recording of every phone clip", () => {
    const phoneClips = [...STORIES, ...TOUR_STORIES].flatMap((story) =>
      story.kind === "phone" ? [story.video] : [],
    );
    expect([...(LOCALIZED_CLIPS.pt ?? [])].sort()).toEqual(phoneClips.sort());
  });
});
