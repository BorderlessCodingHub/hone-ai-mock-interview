import type { AppLocale } from "../../features/app-locale/app-locale";

import { currentLocale } from "./error-copy";

/**
 * Header that tells the Hone API which UI language to return AI-generated
 * text in (study material, weak-answer notes, review recaps). Independent of
 * the interview language, which stays on the user/session.
 */
export const LOCALE_HEADER = "X-Hone-Locale";

/** True when `url` points at the Hone API (same origin and path prefix). */
export function isHoneApiUrl(url: string, apiBaseUrl: string): boolean {
  const base = apiBaseUrl.replace(/\/+$/, "");
  if (!base || !url.startsWith(base)) return false;
  const next = url.charAt(base.length);
  return next === "" || next === "/" || next === "?" || next === "#";
}

/**
 * `{ "X-Hone-Locale": <locale> }` for requests to the Hone API, `{}` for any
 * other URL so the UI language never leaks to third parties. The locale is
 * read from the shared locale cookie at call time (English when missing or
 * outside the browser), so callers outside React stay in sync with the UI.
 */
export function localeHeaderFor(
  url: string,
  apiBaseUrl: string,
  locale: AppLocale = currentLocale(),
): Record<string, string> {
  return isHoneApiUrl(url, apiBaseUrl) ? { [LOCALE_HEADER]: locale } : {};
}
