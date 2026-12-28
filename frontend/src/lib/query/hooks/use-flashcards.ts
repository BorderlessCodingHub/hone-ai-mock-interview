"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAuth } from "@/features/auth/session-provider";
import { endOfLocalDay } from "@/features/study/flashcards/flashcard-deck";
import { reviewItemsApi } from "@/lib/api/review-items";
import type { FlashcardField, FlashcardResult } from "@/types/flashcards";

import { queryKeys } from "../keys";

/** Cards due by the end of the user's local day. */
export function useFlashcards() {
  const { fetchWithAuth, isAuthenticated } = useAuth();
  return useQuery({
    queryKey: queryKeys.flashcards,
    queryFn: () =>
      fetchWithAuth((token) =>
        reviewItemsApi.listFlashcards(
          token,
          endOfLocalDay(new Date()).toISOString(),
        ),
      ),
    enabled: isAuthenticated,
  });
}

export function useAnswerFlashcard() {
  const { fetchWithAuth } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      reviewItemId: string;
      field: FlashcardField;
      result: FlashcardResult;
    }) => fetchWithAuth((token) => reviewItemsApi.answerFlashcard(token, body)),
    onSettled: () => {
      // The due count on Study follows; the open session keeps its deck.
      void queryClient.invalidateQueries({
        queryKey: queryKeys.flashcards,
        refetchType: "none",
      });
    },
  });
}
