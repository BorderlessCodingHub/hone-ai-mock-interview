import type { AppLocale } from "@/features/app-locale/app-locale";

/** Size of the recorded app screen the boxes are measured in (CSS px). */
export const APP_FRAME = { width: 390, height: 844 } as const;

/**
 * Where a tour story points in its clip: a box in APP_FRAME pixels, shown
 * between `from` and `until` seconds of the clip (whole clip by default).
 */
export type Highlight = {
  x: number;
  y: number;
  width: number;
  height: number;
  from?: number;
  until?: number;
  /** `pill` for buttons, `card` for panels and bars. */
  shape?: "pill" | "card";
};

/**
 * The dashboard tour as stories: one per old tour step, each with a phone
 * clip of that area of the app (public/onboarding, `.mp4` + `.webp`) and
 * the box of the element it talks about, measured in the 390x844
 * recording. Times are seconds into the clip. A clip recorded in another
 * app language (lib/clips.ts) has its own boxes in `localeHighlights` when
 * its longer labels move things.
 */
export const TOUR_STORIES = [
  { id: "welcome", kind: "phone", video: "/onboarding/tour-dashboard" },
  {
    id: "startPractice",
    kind: "phone",
    video: "/onboarding/tour-start",
    highlight: {
      x: 36,
      y: 283,
      width: 133,
      height: 44,
      until: 2,
      shape: "pill",
    },
    localeHighlights: {
      pt: {
        x: 36,
        y: 340,
        width: 167,
        height: 44,
        until: 2,
        shape: "pill",
      },
    },
  },
  {
    id: "stats",
    kind: "phone",
    video: "/onboarding/tour-stats",
    highlight: { x: 16, y: 72, width: 358, height: 299, from: 1.9 },
    localeHighlights: {
      pt: { x: 16, y: 72, width: 358, height: 330, from: 1.9 },
    },
  },
  {
    id: "reviewItems",
    kind: "phone",
    video: "/onboarding/tour-review",
    highlight: { x: 16, y: 76, width: 358, height: 332, from: 2.1, until: 5.2 },
    localeHighlights: {
      pt: { x: 16, y: 76, width: 358, height: 390, from: 2.1, until: 5.2 },
    },
  },
  {
    id: "sessions",
    kind: "phone",
    video: "/onboarding/tour-sessions",
    highlight: {
      x: 16,
      y: 468,
      width: 358,
      height: 284,
      from: 2.2,
      until: 4.9,
    },
    localeHighlights: {
      pt: {
        x: 16,
        y: 468,
        width: 358,
        height: 284,
        from: 2.2,
        until: 4.8,
      },
    },
  },
  {
    id: "mobileNav",
    kind: "phone",
    video: "/onboarding/tour-nav",
    highlight: { x: 0, y: 787, width: 390, height: 57 },
  },
  { id: "done", kind: "finale" },
] as const satisfies readonly {
  id: string;
  kind: "phone" | "finale";
  video?: string;
  highlight?: Highlight;
  localeHighlights?: Partial<Record<AppLocale, Highlight>>;
}[];

export type TourStoryId = (typeof TOUR_STORIES)[number]["id"];

/**
 * The box a tour story points at in the clip played for the app language:
 * that recording's own box when its labels moved things, else the English
 * one.
 */
export function highlightForLocale(
  story: (typeof TOUR_STORIES)[number],
  locale: AppLocale,
): Highlight | undefined {
  if (!("highlight" in story)) return undefined;
  const localized: Partial<Record<AppLocale, Highlight>> =
    "localeHighlights" in story ? story.localeHighlights : {};
  return localized[locale] ?? story.highlight;
}
