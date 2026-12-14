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
 * The dashboard tour as stories: one per tour step, each with a phone clip
 * of that area of the app (public/onboarding, `.mp4` + `.webp`) and the
 * boxes of the elements it talks about, in the order the clip reaches
 * them, measured in the 390x844 recording. Times are seconds into the
 * clip. A clip recorded in another app language (lib/clips.ts) has its own
 * boxes in `localeHighlights` when its longer labels move things.
 */
export const TOUR_STORIES = [
  { id: "welcome", kind: "phone", video: "/onboarding/tour-dashboard" },
  {
    id: "uploadResume",
    kind: "phone",
    video: "/onboarding/tour-resume",
    highlights: [
      { x: 32, y: 232, width: 326, height: 150, until: 1.75 },
      {
        x: 32,
        y: 398,
        width: 326,
        height: 40,
        from: 2.15,
        until: 3.25,
        shape: "pill",
      },
      { x: 33, y: 617, width: 324, height: 133, from: 7.4 },
    ],
    localeHighlights: {
      pt: [
        { x: 32, y: 232, width: 326, height: 150, until: 1.75 },
        {
          x: 32,
          y: 398,
          width: 326,
          height: 40,
          from: 2.25,
          until: 3.35,
          shape: "pill",
        },
        { x: 33, y: 617, width: 324, height: 133, from: 7.65 },
      ],
    },
  },
  {
    id: "startPractice",
    kind: "phone",
    video: "/onboarding/tour-start",
    highlights: [
      { x: 36, y: 283, width: 133, height: 44, until: 1.85, shape: "pill" },
      { x: 16, y: 146, width: 358, height: 44, from: 2.9, until: 4.5 },
      {
        x: 16,
        y: 552,
        width: 358,
        height: 44,
        from: 5.45,
        until: 6.75,
        shape: "pill",
      },
    ],
    localeHighlights: {
      pt: [
        { x: 36, y: 340, width: 167, height: 44, until: 1.9, shape: "pill" },
        { x: 16, y: 146, width: 358, height: 44, from: 3, until: 4.6 },
        {
          x: 16,
          y: 552,
          width: 358,
          height: 44,
          from: 5.6,
          until: 6.85,
          shape: "pill",
        },
      ],
    },
  },
  {
    id: "stats",
    kind: "phone",
    video: "/onboarding/tour-stats",
    highlights: [{ x: 16, y: 72, width: 358, height: 299, from: 1.9 }],
    localeHighlights: {
      pt: [{ x: 16, y: 72, width: 358, height: 330, from: 1.9 }],
    },
  },
  {
    id: "reviewItems",
    kind: "phone",
    video: "/onboarding/tour-review",
    highlights: [
      { x: 16, y: 76, width: 358, height: 332, from: 2.1, until: 5.2 },
    ],
    localeHighlights: {
      pt: [{ x: 16, y: 76, width: 358, height: 390, from: 2.1, until: 5.2 }],
    },
  },
  {
    id: "sessions",
    kind: "phone",
    video: "/onboarding/tour-sessions",
    highlights: [
      { x: 16, y: 468, width: 358, height: 284, from: 2.2, until: 4.9 },
    ],
    localeHighlights: {
      pt: [{ x: 16, y: 468, width: 358, height: 284, from: 2.2, until: 4.8 }],
    },
  },
  {
    id: "mobileNav",
    kind: "phone",
    video: "/onboarding/tour-nav",
    highlights: [{ x: 0, y: 787, width: 390, height: 57 }],
  },
  { id: "done", kind: "finale" },
] as const satisfies readonly {
  id: string;
  kind: "phone" | "finale";
  video?: string;
  highlights?: readonly Highlight[];
  localeHighlights?: Partial<Record<AppLocale, readonly Highlight[]>>;
}[];

export type TourStoryId = (typeof TOUR_STORIES)[number]["id"];

/**
 * The boxes a tour story points at in the clip played for the app
 * language: that recording's own boxes when its labels moved things, else
 * the English ones.
 */
export function highlightsForLocale(
  story: (typeof TOUR_STORIES)[number],
  locale: AppLocale,
): readonly Highlight[] {
  if (!("highlights" in story)) return [];
  const localized: Partial<Record<AppLocale, readonly Highlight[]>> =
    "localeHighlights" in story ? story.localeHighlights : {};
  return localized[locale] ?? story.highlights;
}

/**
 * The box to show at a clip time: the one whose window holds it. With
 * reduced motion the clip stays on its poster, so the first box.
 */
export function activeHighlight(
  highlights: readonly Highlight[],
  time: number,
  reducedMotion: boolean,
): Highlight | undefined {
  if (reducedMotion) return highlights[0];
  return highlights.find(
    ({ from = 0, until = Infinity }) => time >= from && time < until,
  );
}
