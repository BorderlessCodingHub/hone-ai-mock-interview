"use client";

import { createContext, useContext, useMemo } from "react";

import { useLocaleCookie } from "@/features/site-locale/locale-cookie-store";
import { SiteLocaleProvider } from "@/features/site-locale/site-locale-provider";
import { useRefreshLocalizedQueries } from "@/lib/query/hooks/use-refresh-localized-queries";

import { DEFAULT_APP_LOCALE, type AppLocale } from "./app-locale";
import { APP_MESSAGES, type AppMessages } from "./messages";

type AppLocaleContextValue = {
  locale: AppLocale;
  setLocale: (locale: AppLocale) => void;
  /** Messages for the current locale, by namespace: `t.shell.signOut`. */
  t: AppMessages;
};

// Without a provider (tests, stray usage) the app stays in English.
const AppLocaleContext = createContext<AppLocaleContextValue>({
  locale: DEFAULT_APP_LOCALE,
  setLocale: () => {},
  t: APP_MESSAGES[DEFAULT_APP_LOCALE],
});

/**
 * UI language of the logged-in app, backed by the same cookie as the public
 * site. Also mounts a SiteLocaleProvider on the same cookie so shared
 * components that read the site copy (ComingSoonBadge, ComingSoonDialog)
 * follow the app language too; that provider keeps `<html lang>` in sync.
 *
 * No flash: app screens render only after AuthGuard sees the client session,
 * i.e. after hydration, when the store already reads the cookie. Only the
 * hydrated AuthGuard loader uses `initialLocale` for one frame.
 */
export function AppLocaleProvider({
  initialLocale = DEFAULT_APP_LOCALE,
  children,
}: {
  initialLocale?: AppLocale;
  children: React.ReactNode;
}) {
  const [locale, setLocale] = useLocaleCookie(initialLocale);
  // AI-generated content comes from the API in the UI language: refetch it.
  useRefreshLocalizedQueries(locale);

  const value = useMemo(
    () => ({ locale, setLocale, t: APP_MESSAGES[locale] }),
    [locale, setLocale],
  );

  return (
    <AppLocaleContext.Provider value={value}>
      <SiteLocaleProvider initialLocale={initialLocale}>
        {children}
      </SiteLocaleProvider>
    </AppLocaleContext.Provider>
  );
}

export function useAppLocale(): AppLocaleContextValue {
  return useContext(AppLocaleContext);
}
