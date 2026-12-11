import type { AsyncStorage } from "@tanstack/react-query-persist-client";
import { clear, createStore, del, get, set, type UseStore } from "idb-keyval";

// Own database: the origin (labs.borderlesscoding.com) is shared with other
// apps, so idb-keyval's default "keyval-store" must not be used.
const DB_NAME = "hone-offline-history";
const STORE_NAME = "queries";

let store: UseStore | null = null;

function getStore(): UseStore | null {
  if (typeof indexedDB === "undefined") return null;
  store ??= createStore(DB_NAME, STORE_NAME);
  return store;
}

/**
 * IndexedDB storage for one user's persisted query cache. Failures (private
 * mode, quota, blocked IndexedDB) only cost the offline copy, never the app.
 *
 * `isCurrentUser` guards writes: a throttled save that lands after sign-out
 * (or after another user signed in) is dropped instead of re-creating the
 * history that sign-out just cleared.
 */
export function createOfflineHistoryStorage(
  userId: string,
  isCurrentUser: (userId: string) => boolean,
): AsyncStorage<string> {
  return {
    getItem: async (key) => {
      const db = getStore();
      if (!db) return null;
      try {
        return (await get<string>(key, db)) ?? null;
      } catch {
        return null;
      }
    },
    setItem: async (key, value) => {
      const db = getStore();
      if (!db || !isCurrentUser(userId)) return;
      try {
        await set(key, value, db);
      } catch {
        // Keep the app working without an offline copy.
      }
    },
    removeItem: async (key) => {
      const db = getStore();
      if (!db) return;
      try {
        await del(key, db);
      } catch {
        // Nothing to clean up.
      }
    },
  };
}

/** Deletes every user's persisted history from this device. */
export async function clearOfflineHistoryStore(): Promise<void> {
  const db = getStore();
  if (!db) return;
  try {
    await clear(db);
  } catch {
    // IndexedDB unavailable: nothing was stored.
  }
}
