import { intlLocale, type AppLocale } from "../app-locale";

type DateInput = Date | string | number;

/**
 * Locale-aware date formatting (EN → "Dec 9, 2026", PT → "9 de dez. de 2026").
 * Pass `Intl.DateTimeFormat` options to change the shape; the default is a
 * medium date. Invalid input returns "".
 */
export function formatDate(
  locale: AppLocale,
  value: DateInput,
  options: Intl.DateTimeFormatOptions = { dateStyle: "medium" },
): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(intlLocale(locale), options).format(date);
}

/** Locale-aware number formatting (EN "1,234.5", PT "1.234,5"). */
export function formatNumber(
  locale: AppLocale,
  value: number,
  options?: Intl.NumberFormatOptions,
): string {
  return new Intl.NumberFormat(intlLocale(locale), options).format(value);
}

/**
 * Relative time from `value` to `now` ("3 days ago" / "há 3 dias"), picking
 * the largest whole unit up to years.
 */
export function formatRelativeTime(
  locale: AppLocale,
  value: DateInput,
  now: DateInput = Date.now(),
): string {
  const date = value instanceof Date ? value : new Date(value);
  const base = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(date.getTime()) || Number.isNaN(base.getTime())) return "";

  const seconds = Math.round((date.getTime() - base.getTime()) / 1000);
  const rtf = new Intl.RelativeTimeFormat(intlLocale(locale), {
    numeric: "auto",
  });
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 60 * 60 * 24 * 365],
    ["month", 60 * 60 * 24 * 30],
    ["week", 60 * 60 * 24 * 7],
    ["day", 60 * 60 * 24],
    ["hour", 60 * 60],
    ["minute", 60],
  ];
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) {
      return rtf.format(Math.trunc(seconds / size), unit);
    }
  }
  return rtf.format(seconds, "second");
}
