import type { ReviewItem, ReviewPriority } from "@/types/review-items";

import { localDateKey, monthKey } from "./local-date";

export type StudyProgress = {
  total: number;
  learned: number;
  open: number;
  /** Share of topics learned, 0–100, rounded down so 100 means all. */
  learnedPercent: number;
  /** Topics marked learned in the current calendar month (local time). */
  learnedThisMonth: number;
  openByPriority: Record<ReviewPriority, number>;
};

/** Learned vs open study topics, from the full list (both statuses). */
export function deriveStudyProgress(
  items: ReviewItem[],
  { now, timeZone }: { now: Date; timeZone: string },
): StudyProgress {
  const openByPriority: Record<ReviewPriority, number> = {
    high: 0,
    medium: 0,
    low: 0,
  };
  const todayKey = localDateKey(now, timeZone);
  const currentMonth = todayKey ? monthKey(todayKey) : null;
  let learned = 0;
  let learnedThisMonth = 0;

  for (const item of items) {
    if (item.status === "learned") {
      learned += 1;
      const learnedKey = item.learnedAt
        ? localDateKey(item.learnedAt, timeZone)
        : null;
      if (learnedKey && currentMonth && monthKey(learnedKey) === currentMonth) {
        learnedThisMonth += 1;
      }
    } else {
      openByPriority[item.priority] += 1;
    }
  }

  const total = items.length;
  return {
    total,
    learned,
    open: total - learned,
    learnedPercent: total === 0 ? 0 : Math.floor((learned / total) * 100),
    learnedThisMonth,
    openByPriority,
  };
}
