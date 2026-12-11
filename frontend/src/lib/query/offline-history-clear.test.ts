import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

import { queryKeys } from "./keys";
import { clearOfflineHistory } from "./offline-history-clear";

function fakeCaches(names: string[]) {
  const remaining = new Set(names);
  return {
    remaining,
    storage: {
      keys: vi.fn(async () => [...remaining]),
      delete: vi.fn(async (name: string) => remaining.delete(name)),
    },
  };
}

describe("clearOfflineHistory", () => {
  it("drops the query cache, the IndexedDB copy and cached app pages", async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(queryKeys.weakAnswers, []);
    const clearStore = vi.fn(async () => {});
    const caches = fakeCaches([
      "hone-pages-v3",
      "hone-static-v3",
      "hone-precache-v3",
      "other-app-cache",
    ]);

    await clearOfflineHistory(queryClient, {
      clearStore,
      cacheStorage: caches.storage,
    });

    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
    expect(clearStore).toHaveBeenCalledOnce();
    expect([...caches.remaining]).toEqual([
      "hone-static-v3",
      "hone-precache-v3",
      "other-app-cache",
    ]);
  });

  it("still clears the rest when storage fails or caches are missing", async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(queryKeys.sessions, { sessions: [] });

    await expect(
      clearOfflineHistory(queryClient, {
        clearStore: () => Promise.reject(new Error("blocked")),
        cacheStorage: undefined,
      }),
    ).resolves.toBeUndefined();
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  });
});
