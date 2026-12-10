"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";

import {
  HTML_LANG,
  SITE_LOCALE_COOKIE,
  parseSiteLocale,
  type SiteLocale,
} from "./site-locale";

/**
 * Cookie-backed UI-language store shared by the public site
 * (SiteLocaleProvider) and the logged-in app (features/app-locale), so a
 * choice made on either side carries over to the other. One listener set for
 * the whole page: every mounted provider re-renders when the cookie changes.
 */

const ONE_YEAR_S = 60 * 60 * 24 * 365;
// Scope the cookie to Hone's basePath on the shared Labs origin.
const COOKIE_PATH = process.env.__NEXT_ROUTER_BASEPATH || "/";

const listeners = new Set<() => void>();

function readCookieLocale(): SiteLocale {
  const match = document.cookie
    .split("; ")
    .find((part) => part.startsWith(`${SITE_LOCALE_COOKIE}=`));
  return parseSiteLocale(match?.split("=")[1]);
}

function writeCookieLocale(locale: SiteLocale) {
  document.cookie = `${SITE_LOCALE_COOKIE}=${locale}; path=${COOKIE_PATH}; max-age=${ONE_YEAR_S}; samesite=lax`;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Current UI locale from the cookie. `initialLocale` is only used for the
 * server render and hydration; afterwards the cookie is the source of truth.
 */
export function useLocaleCookie(
  initialLocale: SiteLocale,
): [SiteLocale, (locale: SiteLocale) => void] {
  const locale = useSyncExternalStore(
    subscribe,
    readCookieLocale,
    () => initialLocale,
  );
  const setLocale = useCallback((next: SiteLocale) => {
    writeCookieLocale(next);
  }, []);
  return [locale, setLocale];
}

/**
 * <html lang> is rendered by the root layout (shared by site and app), so
 * providers patch it on the client and restore it when they unmount.
 */
export function useHtmlLang(locale: SiteLocale) {
  useEffect(() => {
    const html = document.documentElement;
    const previous = html.lang;
    html.lang = HTML_LANG[locale];
    return () => {
      html.lang = previous;
    };
  }, [locale]);
}
