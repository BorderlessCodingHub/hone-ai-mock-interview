"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { useAuth } from "@/features/auth/session-provider";
import { reviewSessionsApi } from "@/lib/api/review-sessions";
import { getErrorMessage } from "@/components/app/app-error-state";

export function useDeleteReviewSession() {
  const queryClient = useQueryClient();
  const { fetchWithAuth } = useAuth();
  const { t, locale } = useAppLocale();

  return useMutation({
    mutationFn: (sessionId: string) =>
      fetchWithAuth((token) => reviewSessionsApi.delete(token, sessionId)),
    onError: (err) => {
      toast.error(
        getErrorMessage(err, t.study.toasts.sessionDeleteFailed, locale),
      );
    },
    onSuccess: () => {
      toast.success(t.study.toasts.sessionDeleted);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["review-sessions"] });
    },
  });
}
