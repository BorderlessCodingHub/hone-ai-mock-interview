"use client";

import { useState } from "react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import type { AppLocale } from "@/features/app-locale/app-locale";

import {
  getContentTranslationStatus,
  type ContentTranslationStatus,
} from "../content-translation";

type LocalizedQuery = {
  data: unknown;
  dataUpdatedAt: number;
  isFetching: boolean;
  isError: boolean;
  error: Error | null;
  refetch: () => unknown;
};

export type ContentTranslation = {
  status: ContentTranslationStatus;
  translating: boolean;
  failed: boolean;
  error: Error | null;
  retry: () => void;
};

/**
 * Translation state of a localized query (see `localized-queries.ts`): after
 * a language switch the query is refetched and keeps its old-language data
 * until the translated response lands. The UI language is recorded each time
 * the data changes, so a later mismatch with the current language means the
 * text on screen is still the old one.
 */
export function useContentTranslation(
  query: LocalizedQuery,
): ContentTranslation {
  const { locale } = useAppLocale();
  const [snapshot, setSnapshot] = useState<{
    updatedAt: number;
    locale: AppLocale;
  }>(() => ({ updatedAt: query.dataUpdatedAt, locale }));

  // New data (or none yet): it was requested in the current language.
  // Adjusting state during render avoids a frame with the stale snapshot.
  if (snapshot.updatedAt !== query.dataUpdatedAt) {
    setSnapshot({ updatedAt: query.dataUpdatedAt, locale });
  }

  const status = getContentTranslationStatus({
    hasData: query.data !== undefined,
    isFetching: query.isFetching,
    isError: query.isError,
    dataLocale: query.dataUpdatedAt === 0 ? null : snapshot.locale,
    locale,
  });

  return {
    status,
    translating: status === "translating",
    failed: status === "failed",
    error: status === "failed" ? query.error : null,
    retry: () => void query.refetch(),
  };
}
