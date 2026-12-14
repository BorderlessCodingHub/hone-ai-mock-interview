/**
 * "How it works" stories: one product clip per screen, played like
 * Instagram/WhatsApp stories. Pure helpers for timing and gestures.
 */

/**
 * `video` is a stem in public/landing/videos (`.mp4` + `.webp` poster).
 * The clips are landscape: `fill` crops one to the whole phone screen;
 * `window` shows a crop of it (`aspect`, `focus`) over its blurred poster,
 * like a story re-posting a landscape video.
 */
export const STORIES = [
  { id: "practice", video: "mobile-practice", fit: "fill", focus: "46% 40%" },
  {
    id: "tailored",
    video: "interview-chat",
    fit: "window",
    aspect: "0.78",
    focus: "100% 45%",
  },
  {
    id: "feedback",
    video: "interview-review",
    fit: "window",
    aspect: "0.82",
    focus: "40% 0%",
  },
] as const;

/**
 * Full-bleed clip behind the stories in the light looks (served from
 * public/, so prefix the basePath). Swap the file here.
 */
export const STORIES_BACKGROUND_VIDEO = "/onboarding/stories-bg.mp4";

export type StoryId = (typeof STORIES)[number]["id"];

/** Seconds a story stays up when its clip length is unknown. */
export const DEFAULT_STORY_SECONDS = 7;
export const MIN_STORY_SECONDS = 5;
export const MAX_STORY_SECONDS = 10;

/** Story length: the clip's, kept between the min and max. */
export function storyDuration(videoSeconds: number | undefined): number {
  if (!videoSeconds || !Number.isFinite(videoSeconds)) {
    return DEFAULT_STORY_SECONDS;
  }
  return Math.min(MAX_STORY_SECONDS, Math.max(MIN_STORY_SECONDS, videoSeconds));
}

/** How full each top segment is (0–1) for the current story's progress. */
export function segmentFill(
  index: number,
  current: number,
  progress: number,
): number {
  if (index < current) return 1;
  if (index > current) return 0;
  return Math.min(1, Math.max(0, progress));
}

/** A press longer than this pauses instead of tapping. */
export const HOLD_MS = 220;
/** Minimum travel for a swipe, in CSS pixels. */
export const SWIPE_PX = 60;

export type StoryGesture = "next" | "previous" | "close" | "none";

/**
 * What a finished pointer press means: a swipe down closes, a horizontal
 * swipe moves, a quick tap moves by side (left third goes back), and a hold
 * only paused, so it does nothing on release.
 */
export function classifyGesture(input: {
  dx: number;
  dy: number;
  durationMs: number;
  /** Where the press started, from the left edge. */
  x: number;
  width: number;
}): StoryGesture {
  const { dx, dy, durationMs, x, width } = input;
  if (dy > SWIPE_PX && dy > Math.abs(dx)) return "close";
  if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy)) {
    return dx < 0 ? "next" : "previous";
  }
  if (Math.abs(dx) > 10 || Math.abs(dy) > 10) return "none";
  if (durationMs >= HOLD_MS) return "none";
  return x < width / 3 ? "previous" : "next";
}
