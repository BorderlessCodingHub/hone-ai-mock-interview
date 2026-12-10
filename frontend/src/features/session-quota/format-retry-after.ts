import type { AppLocale } from "../app-locale/app-locale";

import { countdownCopy } from "./lib/quota-copy";

/** "1h 20m" / "32m" (PT "1h 20min" / "32min"), minutes rounded up. */
export function formatRetryAfter(
  seconds: number,
  locale: AppLocale = "en",
): string {
  const copy = countdownCopy(locale);
  const total = Math.max(0, seconds);
  let hours = Math.floor(total / 3600);
  let minutes = Math.ceil((total % 3600) / 60);

  if (minutes === 60) {
    hours += 1;
    minutes = 0;
  }

  if (hours > 0) {
    return copy.hoursMinutes(hours, minutes);
  }

  return copy.minutes(minutes);
}
