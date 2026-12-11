"use client";

import { IsRestoringProvider, useQueryClient } from "@tanstack/react-query";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import {
  persistQueryClientRestore,
  persistQueryClientSubscribe,
  type PersistQueryClientOptions,
} from "@tanstack/react-query-persist-client";
import { useEffect, useState } from "react";

import { useAuth } from "@/features/auth/session-provider";
import { getStoredSession } from "@/features/auth/session-storage";

import {
  OFFLINE_HISTORY_MAX_AGE,
  offlineHistoryBuster,
  offlineHistoryStorageKey,
  shouldPersistQuery,
} from "./offline-history";
import { createOfflineHistoryStorage } from "./offline-history-storage";

// IndexedDB can hang (e.g. an open blocked by another tab): never hold the
// app back for longer than this; a late restore only fills in older data.
const RESTORE_TIMEOUT_MS = 3000;

const isSignedInAs = (userId: string) => getStoredSession()?.user.id === userId;

function persistOptions(
  queryClient: PersistQueryClientOptions["queryClient"],
  userId: string,
): PersistQueryClientOptions {
  return {
    queryClient,
    persister: createAsyncStoragePersister({
      storage: createOfflineHistoryStorage(userId, isSignedInAs),
      key: offlineHistoryStorageKey(userId),
    }),
    maxAge: OFFLINE_HISTORY_MAX_AGE,
    buster: offlineHistoryBuster(userId),
    dehydrateOptions: {
      shouldDehydrateQuery: (query) => shouldPersistQuery(query),
      shouldDehydrateMutation: () => false,
    },
  };
}

/**
 * Restores the signed-in user's practice and study history from IndexedDB
 * (so it renders offline, even after a cold start) and keeps it saved while
 * they stay signed in. Queries wait for the restore before fetching, like
 * PersistQueryClientProvider, but the tree is not remounted when the user
 * signs in or out.
 */
export function OfflineHistoryProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const queryClient = useQueryClient();
  const userId = useAuth().user?.id ?? null;
  const [restoredFor, setRestoredFor] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    const options = persistOptions(queryClient, userId);
    let active = true;
    let unsubscribe: (() => void) | undefined;

    Promise.race([
      persistQueryClientRestore(options),
      new Promise<void>((resolve) => setTimeout(resolve, RESTORE_TIMEOUT_MS)),
    ])
      .catch(() => {
        // A broken copy is discarded by the restore; start from the network.
      })
      .finally(() => {
        if (!active) return;
        unsubscribe = persistQueryClientSubscribe(options);
        setRestoredFor(userId);
      });

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [queryClient, userId]);

  const isRestoring = userId !== null && restoredFor !== userId;

  return (
    <IsRestoringProvider value={isRestoring}>{children}</IsRestoringProvider>
  );
}
