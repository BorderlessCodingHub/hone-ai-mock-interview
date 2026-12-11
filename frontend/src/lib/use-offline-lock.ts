"use client";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";

import { useOnlineStatus } from "./use-online-status";

/**
 * For actions that need the network (starting a session, uploading,
 * deleting): `offline` says to disable the control, `hint` is the short
 * tooltip to show on it (undefined while online).
 */
export function useOfflineLock(): {
  offline: boolean;
  hint: string | undefined;
} {
  const { t } = useAppLocale();
  const offline = !useOnlineStatus();
  return { offline, hint: offline ? t.common.offlineHint : undefined };
}
