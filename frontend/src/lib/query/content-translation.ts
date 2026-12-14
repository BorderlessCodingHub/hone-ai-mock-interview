import type { AppLocale } from "../../features/app-locale/app-locale";

/**
 * Where a localized list stands after a language switch:
 * - `idle`: the text on screen is in the current UI language (or nothing is
 *   shown yet);
 * - `translating`: the text is still in the previous language and the
 *   refetch that brings it translated is in flight;
 * - `failed`: that refetch failed, so the previous-language text stays.
 */
export type ContentTranslationStatus = "idle" | "translating" | "failed";

export type ContentTranslationInput = {
  /** The query has data on screen. */
  hasData: boolean;
  isFetching: boolean;
  isError: boolean;
  /** UI language the data on screen was fetched in (null: none yet). */
  dataLocale: AppLocale | null;
  /** Current UI language. */
  locale: AppLocale;
};

/**
 * The API translates AI-generated text inside the request itself, so the
 * only "pending translation" signal is a refetch of data that was fetched in
 * another language. A background refetch of data already in the current
 * language (window focus, invalidation after a mutation) is not a
 * translation and stays `idle`.
 */
export function getContentTranslationStatus({
  hasData,
  isFetching,
  isError,
  dataLocale,
  locale,
}: ContentTranslationInput): ContentTranslationStatus {
  if (!hasData || dataLocale === null || dataLocale === locale) return "idle";
  if (isFetching) return "translating";
  if (isError) return "failed";
  return "idle";
}
