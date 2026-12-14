import { describe, expect, it } from "vitest";

import {
  classifyGesture,
  DEFAULT_STORY_SECONDS,
  MAX_STORY_SECONDS,
  MIN_STORY_SECONDS,
  segmentFill,
  storyDuration,
} from "./stories";

describe("storyDuration", () => {
  it("falls back to the default without a clip length", () => {
    expect(storyDuration(undefined)).toBe(DEFAULT_STORY_SECONDS);
    expect(storyDuration(Number.NaN)).toBe(DEFAULT_STORY_SECONDS);
    expect(storyDuration(Number.POSITIVE_INFINITY)).toBe(DEFAULT_STORY_SECONDS);
  });

  it("keeps the clip length between the bounds", () => {
    expect(storyDuration(2)).toBe(MIN_STORY_SECONDS);
    expect(storyDuration(8)).toBe(8);
    expect(storyDuration(40)).toBe(MAX_STORY_SECONDS);
  });
});

describe("segmentFill", () => {
  it("fills past stories, empties later ones and clamps the current", () => {
    expect(segmentFill(0, 1, 0.4)).toBe(1);
    expect(segmentFill(1, 1, 0.4)).toBe(0.4);
    expect(segmentFill(2, 1, 0.4)).toBe(0);
    expect(segmentFill(1, 1, 1.3)).toBe(1);
    expect(segmentFill(1, 1, -1)).toBe(0);
  });
});

describe("classifyGesture", () => {
  const base = { dx: 0, dy: 0, durationMs: 80, x: 300, width: 390 };

  it("taps the right side to go on and the left third to go back", () => {
    expect(classifyGesture(base)).toBe("next");
    expect(classifyGesture({ ...base, x: 60 })).toBe("previous");
  });

  it("does nothing after a hold (it only paused)", () => {
    expect(classifyGesture({ ...base, durationMs: 600 })).toBe("none");
  });

  it("closes on a swipe down", () => {
    expect(classifyGesture({ ...base, dy: 140, dx: 20 })).toBe("close");
  });

  it("moves on horizontal swipes", () => {
    expect(classifyGesture({ ...base, dx: -120 })).toBe("next");
    expect(classifyGesture({ ...base, dx: 120 })).toBe("previous");
  });

  it("ignores a short drag", () => {
    expect(classifyGesture({ ...base, dx: 30 })).toBe("none");
    expect(classifyGesture({ ...base, dy: -90 })).toBe("none");
  });
});
