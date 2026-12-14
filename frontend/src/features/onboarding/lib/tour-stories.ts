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
 * recording. Times are seconds into the clip.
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
  },
  {
    id: "stats",
    kind: "phone",
    video: "/onboarding/tour-stats",
    highlight: { x: 16, y: 72, width: 358, height: 299, from: 1.9 },
  },
  {
    id: "reviewItems",
    kind: "phone",
    video: "/onboarding/tour-review",
    highlight: { x: 16, y: 76, width: 358, height: 332, from: 2.1, until: 5.2 },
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
}[];

export type TourStoryId = (typeof TOUR_STORIES)[number]["id"];
