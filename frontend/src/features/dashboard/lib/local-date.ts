/**
 * Calendar-day helpers in the user's time zone. Days are "YYYY-MM-DD" keys so
 * arithmetic on them never crosses a DST jump or the UTC date line.
 */

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** The browser's time zone, or UTC when the runtime does not report one. */
export function defaultTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

/** The calendar day of `value` in `timeZone`; null for an invalid date. */
export function localDateKey(
  value: Date | string,
  timeZone: string,
): string | null {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function keyToUtc(key: string): number {
  const [year, month, day] = key.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

function utcToKey(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** `key` moved by `days` calendar days (negative goes back). */
export function addDays(key: string, days: number): string {
  return utcToKey(keyToUtc(key) + days * MS_PER_DAY);
}

/** The Monday that starts the week of `key`. */
export function weekStartKey(key: string): string {
  const weekday = new Date(keyToUtc(key)).getUTCDay(); // 0 = Sunday
  const sinceMonday = (weekday + 6) % 7;
  return addDays(key, -sinceMonday);
}

/** "YYYY-MM" of a day key. */
export function monthKey(key: string): string {
  return key.slice(0, 7);
}
