import type { QueryClient } from "@tanstack/react-query";

import { clearOfflineHistoryStore } from "./offline-history-storage";

/** Service worker cache of visited app pages (see public/sw.js). */
export const PAGES_CACHE_PREFIX = "hone-pages-";

type ClearOptions = {
  clearStore?: () => Promise<void>;
  cacheStorage?: Pick<CacheStorage, "keys" | "delete">;
};

/**
 * Removes everything kept for offline reading when the session ends (sign-out
 * or an expired session): the in-memory query cache (so the next user never
 * sees it, nor gets it saved under their name), the IndexedDB copy and the
 * service worker's cached app pages. Best effort: a failure never blocks
 * sign-out.
 */
export async function clearOfflineHistory(
  queryClient: QueryClient,
  {
    clearStore = clearOfflineHistoryStore,
    cacheStorage = typeof caches === "undefined" ? undefined : caches,
  }: ClearOptions = {},
): Promise<void> {
  queryClient.clear();

  await Promise.all([
    clearStore().catch(() => {}),
    (async () => {
      if (!cacheStorage) return;
      const names = await cacheStorage.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith(PAGES_CACHE_PREFIX))
          .map((name) => cacheStorage.delete(name)),
      );
    })().catch(() => {}),
  ]);
}
