import type { QueryClient, QueryKey } from "@tanstack/react-query";

import type { AppLocale } from "../../features/app-locale/app-locale";

/**
 * Query-key roots whose responses carry AI-generated text that the API
 * translates into the UI language (`X-Hone-Locale`): study topics and review
 * items (also the feedback page's and dashboard's review lists), review
 * sessions (questions, evaluations, recaps/reports) and weak answers.
 *
 * An interview's messages count too: the API translates the closing feedback
 * (the last AI message of a finished interview) inside them.
 *
 * Interview session lists/summaries, resumes, quota and the user are not
 * localized: they hold no translated text, so a language switch must not
 * refetch them.
 */
export const LOCALIZED_QUERY_ROOTS = [
  "review-items",
  "review-sessions",
  "weak-answers",
] as const;

/** `["interview", "sessions", id, "messages"]`: a session's chat messages. */
function isInterviewMessagesKey(queryKey: QueryKey): boolean {
  return (
    queryKey[0] === "interview" &&
    queryKey[1] === "sessions" &&
    queryKey[3] === "messages"
  );
}

/** True when the query's data depends on the UI language. */
export function isLocalizedQueryKey(queryKey: QueryKey): boolean {
  const root = queryKey[0];
  return (
    (typeof root === "string" &&
      (LOCALIZED_QUERY_ROOTS as readonly string[]).includes(root)) ||
    isInterviewMessagesKey(queryKey)
  );
}

/** When the UI language last changed (0: not in this page load). */
let lastLocaleRefreshAt = 0;

/**
 * Meta flag for localized queries whose screens show their own note when the
 * translated refetch fails (the original text stays on screen), so the
 * global "couldn't refresh" toast is not shown on top of it.
 */
export const TRANSLATION_NOTICE_META = { showsTranslationNotice: true };

/**
 * True when a failed fetch was the translation after a language switch of a
 * query whose screen reports it itself: its data predates the switch.
 */
export function isNoticedTranslationFailure(query: {
  meta?: Record<string, unknown>;
  state: { dataUpdatedAt: number };
}): boolean {
  return (
    query.meta?.showsTranslationNotice === true &&
    query.state.dataUpdatedAt < lastLocaleRefreshAt
  );
}

const localizedPredicate = (query: { queryKey: QueryKey }) =>
  isLocalizedQueryKey(query.queryKey);

/**
 * After the UI language changes: drop cached localized data nobody is
 * showing (so a later visit loads it fresh instead of flashing the old
 * language), and refetch what is on screen. On-screen queries keep their
 * previous data while the translated version loads (`isFetching` is true),
 * so the page doesn't fall back to a skeleton. In-flight requests that still
 * carry the old locale are cancelled by the refetch.
 */
export async function refreshLocalizedQueries(
  queryClient: QueryClient,
): Promise<void> {
  lastLocaleRefreshAt = Date.now();
  queryClient.removeQueries({
    predicate: localizedPredicate,
    type: "inactive",
  });
  await queryClient.invalidateQueries({
    predicate: localizedPredicate,
    refetchType: "active",
  });
}

/**
 * Remembers the last locale seen and reports whether a new one is a change.
 * The first call only records the locale (nothing is cached in another
 * language yet).
 */
export function createLocaleChangeTracker() {
  let last: AppLocale | null = null;
  return (next: AppLocale): boolean => {
    const changed = last !== null && last !== next;
    last = next;
    return changed;
  };
}
