"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { useAuth } from "@/features/auth/session-provider";
import { ApiError } from "@/lib/api/client";
import { reviewItemsApi } from "@/lib/api/review-items";
import type { ReviewItemStatus } from "@/types/review-items";

import {
  cancelReviewItemsQueries,
  optimisticUpdateReviewItemStatus,
  restoreReviewItems,
  type ReviewItemsSnapshots,
} from "../optimistic-review-items";

type UpdateReviewItemStatusVars = {
  itemId: string;
  status: ReviewItemStatus;
};

export function useUpdateReviewItemStatus() {
  const queryClient = useQueryClient();
  const { fetchWithAuth } = useAuth();
  const { t } = useAppLocale();

  return useMutation({
    mutationFn: ({ itemId, status }: UpdateReviewItemStatusVars) =>
      fetchWithAuth((token) =>
        reviewItemsApi.patchStatus(token, itemId, status),
      ),
    onMutate: async ({
      itemId,
      status,
    }): Promise<{ previous: ReviewItemsSnapshots }> => {
      await cancelReviewItemsQueries(queryClient);
      const previous = optimisticUpdateReviewItemStatus(
        queryClient,
        itemId,
        status,
      );
      return { previous };
    },
    onError: (err, vars, context) => {
      if (context?.previous) {
        restoreReviewItems(queryClient, context.previous);
      }
      toast.error(
        err instanceof ApiError
          ? err.message
          : vars.status === "learned"
            ? t.study.toasts.markLearnedFailed
            : t.study.toasts.reactivateFailed,
      );
    },
    onSuccess: (_data, vars) => {
      toast.success(
        vars.status === "learned"
          ? t.study.toasts.markedLearned
          : t.study.toasts.reactivated,
      );
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["review-items"] });
    },
  });
}
