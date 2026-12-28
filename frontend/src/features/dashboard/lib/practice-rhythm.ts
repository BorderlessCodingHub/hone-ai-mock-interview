import type { SessionSummary } from "@/types/interview";

import { addDays, localDateKey, weekStartKey } from "./local-date";

export type PracticeWeek = {
  /** Monday of the week, "YYYY-MM-DD" in the user's time zone. */
  start: string;
  /** Interviews finished that week. */
  count: number;
  isCurrent: boolean;
};

export type PracticeRhythm = {
  /** Oldest first, the current week last. */
  weeks: PracticeWeek[];
  /** Interviews finished across `weeks`. */
  finishedInRange: number;
  /** Consecutive days with practice, ending today or yesterday. */
  streakDays: number;
  practicedToday: boolean;
};

/**
 * A session counts as practice on the day it started once the candidate
 * answered at least one question (the first turn is the AI's ready message)
 * or it is finished. Sessions only carry `createdAt`, so that is the day.
 */
function isPractice(session: SessionSummary): boolean {
  return session.isFinished || session.turnCount > 1;
}

/**
 * Finished interviews per week for the last `weeks` weeks (Monday start) and
 * the current practice streak, both in `timeZone`.
 */
export function derivePracticeRhythm(
  sessions: SessionSummary[],
  { now, timeZone, weeks = 6 }: { now: Date; timeZone: string; weeks?: number },
): PracticeRhythm {
  const todayKey = localDateKey(now, timeZone);
  if (!todayKey) {
    return {
      weeks: [],
      finishedInRange: 0,
      streakDays: 0,
      practicedToday: false,
    };
  }

  const currentWeek = weekStartKey(todayKey);
  const starts = Array.from({ length: weeks }, (_, index) =>
    addDays(currentWeek, -7 * (weeks - 1 - index)),
  );
  const counts = new Map(starts.map((start) => [start, 0]));
  const practiceDays = new Set<string>();

  for (const session of sessions) {
    const dayKey = localDateKey(session.createdAt, timeZone);
    if (!dayKey) continue;
    if (isPractice(session)) practiceDays.add(dayKey);
    if (!session.isFinished) continue;
    const week = weekStartKey(dayKey);
    const count = counts.get(week);
    if (count !== undefined) counts.set(week, count + 1);
  }

  const practicedToday = practiceDays.has(todayKey);
  // A streak stays alive through today until the day is over.
  let cursor = practicedToday ? todayKey : addDays(todayKey, -1);
  let streakDays = 0;
  while (practiceDays.has(cursor)) {
    streakDays += 1;
    cursor = addDays(cursor, -1);
  }

  const weekList = starts.map((start) => ({
    start,
    count: counts.get(start) ?? 0,
    isCurrent: start === currentWeek,
  }));
  return {
    weeks: weekList,
    finishedInRange: weekList.reduce((sum, week) => sum + week.count, 0),
    streakDays,
    practicedToday,
  };
}
