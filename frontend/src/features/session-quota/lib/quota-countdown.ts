import type { AppLocale } from "../../app-locale/app-locale";
import { formatRetryAfter } from "../format-retry-after";

import { countdownCopy } from "./quota-copy";

/**
 * At or under this many seconds the countdown shows seconds and ticks every
 * second ("9m 05s"). Above it, it shows whole minutes and only re-renders
 * when the minute changes ("32m", "1h 20m").
 */
export const SECONDS_PRECISION_THRESHOLD = 600;

/**
 * Wall-clock time at which the next slot frees up. `retryAfterSeconds` is
 * relative to when the quota was fetched (`dataUpdatedAt`), never a server
 * timestamp, so the user's clock and timezone don't matter (SCQ edge cases).
 */
export function nextSlotAt(
  retryAfterSeconds: number | null | undefined,
  dataUpdatedAt: number | null | undefined,
): number | null {
  if (retryAfterSeconds == null || !dataUpdatedAt) {
    return null;
  }
  return dataUpdatedAt + Math.max(0, retryAfterSeconds) * 1000;
}

/** Whole seconds left until `target`, rounded up (0 once it has passed). */
export function secondsUntil(target: number, now: number): number {
  return Math.max(0, Math.ceil((target - now) / 1000));
}

/**
 * "1h 20m", "32m" above ten minutes; "9m 05s", "45s" at or under it.
 * Minutes round up so the label never says "0m" while still blocked.
 * PT uses "min" for minutes ("1h 20min", "9min 05s").
 */
export function formatCountdown(
  seconds: number,
  locale: AppLocale = "en",
): string {
  const copy = countdownCopy(locale);
  const total = Math.max(0, Math.ceil(seconds));

  if (total > SECONDS_PRECISION_THRESHOLD) {
    return formatRetryAfter(total, locale);
  }

  const minutes = Math.floor(total / 60);
  const secs = total % 60;

  if (minutes === 0) {
    return copy.seconds(secs);
  }

  return copy.minutesSeconds(minutes, String(secs).padStart(2, "0"));
}

/**
 * Milliseconds until `formatCountdown` would print something different, so
 * the countdown re-renders once a second under ten minutes and once a minute
 * above it. Returns null when the countdown is over (nothing left to tick).
 */
export function nextTickDelay(remainingMs: number): number | null {
  if (remainingMs <= 0) {
    return null;
  }

  const seconds = Math.ceil(remainingMs / 1000);
  // Time until the whole-second count drops by one: (0, 1000].
  const toNextSecond = remainingMs - (seconds - 1) * 1000;

  if (seconds <= SECONDS_PRECISION_THRESHOLD) {
    return toNextSecond;
  }

  // Minutes are shown rounded up, so the label changes when the seconds
  // reach the previous multiple of 60, or the per-second threshold first.
  const changesAt = Math.max(
    (Math.ceil(seconds / 60) - 1) * 60,
    SECONDS_PRECISION_THRESHOLD,
  );

  return (seconds - changesAt - 1) * 1000 + toNextSecond;
}
