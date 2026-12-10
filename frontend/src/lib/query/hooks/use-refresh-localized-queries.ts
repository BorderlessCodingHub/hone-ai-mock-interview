"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import type { AppLocale } from "@/features/app-locale/app-locale";
import { currentLocale } from "@/lib/api/error-copy";

import {
  createLocaleChangeTracker,
  refreshLocalizedQueries,
} from "../localized-queries";

// Module-level: the query cache outlives the app layout (e.g. a trip to the
// landing page, where the language can also be switched), so the last locale
// must too.
const localeChanged = createLocaleChangeTracker();

/**
 * Refetches AI-generated content (study, review, weak answers) when the UI
 * language changes, so it comes back translated. Requests read the locale
 * from the cookie, which is the value compared here (the rendered `locale`
 * briefly holds the server default during hydration).
 */
export function useRefreshLocalizedQueries(locale: AppLocale) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (localeChanged(currentLocale())) {
      void refreshLocalizedQueries(queryClient);
    }
  }, [locale, queryClient]);
}
