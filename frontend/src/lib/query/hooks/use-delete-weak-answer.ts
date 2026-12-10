"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { useAuth } from "@/features/auth/session-provider";
import { weakAnswersApi } from "@/lib/api/weak-answers";

import { queryKeys } from "../keys";
import { getErrorMessage } from "@/components/app/app-error-state";

export function useDeleteWeakAnswer() {
  const queryClient = useQueryClient();
  const { fetchWithAuth } = useAuth();
  const { t, locale } = useAppLocale();

  return useMutation({
    mutationFn: (id: string) =>
      fetchWithAuth((token) => weakAnswersApi.delete(token, id)),
    onError: (err) => {
      toast.error(
        getErrorMessage(err, t.study.toasts.answerDeleteFailed, locale),
      );
    },
    onSuccess: () => {
      toast.success(t.study.toasts.answerDeleted);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.weakAnswers });
    },
  });
}
