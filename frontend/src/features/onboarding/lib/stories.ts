/**
 * "How it works" stories: one product clip per screen, played like
 * Instagram/WhatsApp stories. Pure helpers for timing and gestures.
 */

/**
 * `video` is a path stem in public/ (`.mp4` + `.webp` poster).
 * `hero`: a landscape clip of a person, shown as a rounded card with the
 * copy over it (never inside the phone). `phone`: a portrait recording of
 * the app, shown full screen in the phone frame.
 */
export const STORIES = [
  {
    id: "practice",
    kind: "hero",
    video: "/landing/videos/mobile-practice",
    focus: "46% 40%",
  },
  { id: "tailored", kind: "phone", video: "/onboarding/app-practice" },
  { id: "feedback", kind: "phone", video: "/onboarding/app-feedback" },
  { id: "study", kind: "phone", video: "/onboarding/app-study" },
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
