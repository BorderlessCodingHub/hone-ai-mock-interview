"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { useAuth } from "@/features/auth/session-provider";
import { getErrorMessage } from "@/components/app/app-error-state";
import { useInterviewLocale } from "@/features/interview-locale/use-interview-locale";
import { setLastReviewSessionId } from "@/features/study/lib/review-session-storage";
import { trackEvent } from "@/lib/analytics";
import { ApiError } from "@/lib/api/client";
import { reviewSessionsApi } from "@/lib/api/review-sessions";
import { queryKeys } from "@/lib/query/keys";

type StartOptions = {
  /** Called when one of the items no longer exists (API 404). */
  onNotFound?: () => void;
};

/**
 * Starts a review session for the given study topics (one or many) in the
 * user's interview language and opens it. Shared by the study hub's selection
 * bar and the per-card "Practice this topic" action.
 */
export function useStartReviewSession() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { getAccessToken } = useAuth();
  const { locale } = useInterviewLocale();
  const { t } = useAppLocale();
  const [startingIds, setStartingIds] = useState<string[] | null>(null);
  // Guards double clicks before React re-renders with isStarting.
  const inFlight = useRef(false);

  async function start(
    reviewItemIds: string[],
    { onNotFound }: StartOptions = {},
  ): Promise<boolean> {
    if (reviewItemIds.length === 0 || inFlight.current) {
      return false;
    }

    const token = await getAccessToken();
    if (!token) {
      toast.error(t.study.notAuthenticated);
      return false;
    }

    inFlight.current = true;
    setStartingIds(reviewItemIds);
    try {
      const response = await reviewSessionsApi.create(token, {
        reviewItemIds,
        interviewLocale: locale,
      });
      trackEvent({
        name: "review_session_started",
        properties: { items: reviewItemIds.length },
      });
      setLastReviewSessionId(response.id);
      void queryClient.invalidateQueries({ queryKey: queryKeys.sessionQuota });
      router.push(`/review-session/${response.id}`);
      return true;
    } catch (err) {
      toast.error(getErrorMessage(err, t.study.hub.startFailed));
      if (err instanceof ApiError && err.status === 404) {
        onNotFound?.();
        void queryClient.invalidateQueries({ queryKey: ["review-items"] });
      }
      if (err instanceof ApiError && err.status === 429) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.sessionQuota });
      }
      return false;
    } finally {
      inFlight.current = false;
      setStartingIds(null);
    }
  }

  return {
    start,
    isStarting: startingIds !== null,
    /** Whether a start that includes this item is in flight. */
    isStartingItem: (itemId: string) => startingIds?.includes(itemId) ?? false,
  };
}
