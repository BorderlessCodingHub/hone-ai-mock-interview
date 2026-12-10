"use client";

import { createContext, useContext, useMemo } from "react";

import { useHtmlLang, useLocaleCookie } from "./locale-cookie-store";
import { en, type SiteMessages } from "./messages/en";
import { pt } from "./messages/pt";
import { DEFAULT_SITE_LOCALE, type SiteLocale } from "./site-locale";

const MESSAGES: Record<SiteLocale, SiteMessages> = { en, pt };

type SiteLocaleContextValue = {
  locale: SiteLocale;
  t: SiteMessages;
  setLocale: (locale: SiteLocale) => void;
};

// Without a provider shared components stay in English. The logged-in app
// mounts one through AppLocaleProvider (features/app-locale).
const SiteLocaleContext = createContext<SiteLocaleContextValue>({
  locale: DEFAULT_SITE_LOCALE,
  t: en,
  setLocale: () => {},
});

/**
 * Public-site (landing / download) UI language. Independent of the user's
 * interview language (features/interview-locale).
 *
 * `initialLocale` comes from the cookie read on the server, so PT visitors get
 * Portuguese HTML with no flash; after hydration the cookie is the source of
 * truth (covers pages restored from the client router cache).
 */
export function SiteLocaleProvider({
  initialLocale,
  children,
}: {
  initialLocale: SiteLocale;
  children: React.ReactNode;
}) {
  const [locale, setLocale] = useLocaleCookie(initialLocale);
  useHtmlLang(locale);

  const value = useMemo(
    () => ({ locale, t: MESSAGES[locale], setLocale }),
    [locale, setLocale],
  );

  return (
    <SiteLocaleContext.Provider value={value}>
      {children}
    </SiteLocaleContext.Provider>
  );
}

export function useSiteLocale(): SiteLocaleContextValue {
  return useContext(SiteLocaleContext);
}
