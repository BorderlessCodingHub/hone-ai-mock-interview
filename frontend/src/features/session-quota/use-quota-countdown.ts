"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { queryKeys } from "@/lib/query/keys";

import { nextTickDelay, secondsUntil } from "./lib/quota-countdown";

/**
 * Seconds left until `target` (epoch ms), re-rendering only when the shown
 * label changes: once a minute above ten minutes, once a second below. When
 * it reaches zero the quota is refetched once, so Start comes back on its
 * own as soon as the server frees the slot.
 */
export function useQuotaCountdown(target: number | null): number | null {
  const queryClient = useQueryClient();
  const [now, setNow] = useState(() => Date.now());
  const shownTarget = useRef<number | null>(null);
  const refetchedFor = useRef<number | null>(null);

  useEffect(() => {
    if (target == null) {
      return;
    }

    // A new target (fresh GET) is re-read right away; otherwise wait for
    // the moment the label would change.
    const isNewTarget = shownTarget.current !== target;
    shownTarget.current = target;
    const delay = isNewTarget ? 0 : nextTickDelay(target - Date.now());

    if (delay == null) {
      if (refetchedFor.current !== target) {
        refetchedFor.current = target;
        void queryClient.invalidateQueries({
          queryKey: queryKeys.sessionQuota,
        });
      }
      return;
    }

    const id = window.setTimeout(() => setNow(Date.now()), delay);
    return () => window.clearTimeout(id);
  }, [target, now, queryClient]);

  return target == null ? null : secondsUntil(target, now);
}
