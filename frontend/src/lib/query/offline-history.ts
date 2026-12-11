import type { Query, QueryKey } from "@tanstack/react-query";

/**
 * Offline history: the slice of the query cache kept in IndexedDB so past
 * interviews, feedback and study items stay readable without a network.
 *
 * Only practice and study history is kept: interview sessions (lists,
 * details, messages and closing feedback), review items (study backlog,
 * also shown on the feedback page), review sessions and weak answers.
 * Everything else (resumes, the session quota, the user/profile and any key
 * added later) stays in memory only unless it is added here on purpose.
 */

/** How long kept history stays readable without being refreshed. */
export const OFFLINE_HISTORY_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

/**
 * Bump when a persisted response shape changes, so older copies are
 * discarded instead of rendered by code that no longer understands them.
 */
export const OFFLINE_HISTORY_VERSION = "1";

/** Key roots (prefixes) of the persisted queries. */
export const OFFLINE_HISTORY_ROOTS = [
  ["interview", "sessions"],
  ["review-items"],
  ["review-sessions"],
  ["weak-answers"],
] as const satisfies readonly QueryKey[];

function startsWith(queryKey: QueryKey, root: readonly unknown[]): boolean {
  return root.every((part, index) => queryKey[index] === part);
}

/** True when the query belongs to the practice/study history kept offline. */
export function isOfflineHistoryKey(queryKey: QueryKey): boolean {
  return OFFLINE_HISTORY_ROOTS.some((root) => startsWith(queryKey, root));
}

/**
 * Whether a query is written to IndexedDB: history keys only, successful,
 * and refreshed within the last 7 days (older copies are dropped even when
 * the app keeps being opened).
 */
export function shouldPersistQuery(
  query: Pick<Query, "queryKey" | "state">,
  now: number = Date.now(),
): boolean {
  return (
    query.state.status === "success" &&
    isOfflineHistoryKey(query.queryKey) &&
    now - query.state.dataUpdatedAt < OFFLINE_HISTORY_MAX_AGE
  );
}

/** Ties a persisted copy to its user and data version. */
export function offlineHistoryBuster(userId: string): string {
  return `${OFFLINE_HISTORY_VERSION}:${userId}`;
}

/** IndexedDB entry holding one user's history. */
export function offlineHistoryStorageKey(userId: string): string {
  return `history:${userId}`;
}
