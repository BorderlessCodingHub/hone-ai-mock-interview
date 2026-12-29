/**
 * Calendar-day helpers in the user's time zone. Days are "YYYY-MM-DD" keys so
 * arithmetic on them never crosses a DST jump or the UTC date line. Same
 * rules as the dashboard's client helpers, so both count the same weeks.
 */

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** True when the runtime knows `timeZone` (an IANA name such as "UTC"). */
export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

/** The calendar day of `date` in `timeZone`. */
export function localDateKey(date: Date, timeZone: string): string {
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
  return Date.UTC(year!, month! - 1, day!);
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
  return addDays(key, -((weekday + 6) % 7));
}

/** "YYYY-MM" of a day key. */
export function monthKey(key: string): string {
  return key.slice(0, 7);
}

/** `month` ("YYYY-MM") moved by `months` (negative goes back). */
export function addMonths(month: string, months: number): string {
  const [year, monthNumber] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year!, monthNumber! - 1 + months, 1));
  return date.toISOString().slice(0, 7);
}
