import {
  DEFAULT_SITE_LOCALE,
  HTML_LANG,
  SITE_LOCALES,
  type SiteLocale,
} from "../site-locale/site-locale";

/**
 * UI language of the logged-in app. Same value and cookie as the public-site
 * locale, so a choice on the landing carries into the app and vice versa.
 * Not the interview language (features/interview-locale), which is stored on
 * the user and decides what language the AI interviews in.
 */
export type AppLocale = SiteLocale;

export const APP_LOCALES = SITE_LOCALES;
export const DEFAULT_APP_LOCALE = DEFAULT_SITE_LOCALE;

/** BCP 47 tag for `Intl` APIs and `<html lang>` ("en" / "pt-BR"). */
export function intlLocale(locale: AppLocale): string {
  return HTML_LANG[locale];
}
