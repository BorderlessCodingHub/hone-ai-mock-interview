"use client";

import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/**
 * `navigator.onLine`, kept current by the `online` / `offline` events.
 * False means certainly offline; true only means a network is attached.
 */
export function useOnlineStatus(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
}

/** Non-hook read of the same signal, for code outside React (query cache). */
export function isOffline(): boolean {
  return typeof navigator !== "undefined" && !navigator.onLine;
}
