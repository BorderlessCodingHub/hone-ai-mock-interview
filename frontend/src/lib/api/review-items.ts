import type {
  ListReviewItemsResponse,
  ReviewItem,
  ReviewItemStatus,
  ReviewItemsStatusFilter,
  StudyRoadmap,
  StudyRoadmapResponse,
  TopicLoopResponse,
} from "@/types/review-items";

import type {
  AnswerFlashcardResponse,
  FlashcardField,
  FlashcardResult,
  ListFlashcardsResponse,
} from "@/types/flashcards";

import { apiRequest } from "./client";

export const reviewItemsApi = {
  list(token: string, status?: ReviewItemsStatusFilter) {
    const query = status ? `?status=${encodeURIComponent(status)}` : "";
    return apiRequest<ListReviewItemsResponse>(`/api/review-items${query}`, {
      token,
    });
  },

  patchStatus(token: string, id: string, status: ReviewItemStatus) {
    return apiRequest<ReviewItem>(`/api/review-items/${id}`, {
      method: "PATCH",
      body: { status },
      token,
    });
  },

  getRoadmap(token: string, id: string) {
    return apiRequest<StudyRoadmapResponse>(
      `/api/review-items/${encodeURIComponent(id)}/roadmap`,
      { token },
    );
  },

  putRoadmap(
    token: string,
    id: string,
    roadmap: Pick<StudyRoadmap, "done" | "notes" | "argument">,
  ) {
    return apiRequest<StudyRoadmapResponse>(
      `/api/review-items/${encodeURIComponent(id)}/roadmap`,
      {
        method: "PUT",
        body: {
          done: roadmap.done,
          notes: roadmap.notes,
          ...(roadmap.argument && { argument: roadmap.argument }),
        },
        token,
      },
    );
  },

  /** The topic's latest practice and whether its flashcards were reviewed. */
  getTopicLoop(token: string, id: string) {
    return apiRequest<TopicLoopResponse>(
      `/api/review-items/${encodeURIComponent(id)}/loop`,
      { token },
    );
  },

  /** Due flashcards; `until` is the end of the user's local day. */
  listFlashcards(token: string, until: string) {
    return apiRequest<ListFlashcardsResponse>(
      `/api/review-items/flashcards?until=${encodeURIComponent(until)}`,
      { token },
    );
  },

  answerFlashcard(
    token: string,
    body: {
      reviewItemId: string;
      field: FlashcardField;
      result: FlashcardResult;
    },
  ) {
    return apiRequest<AnswerFlashcardResponse>(
      "/api/review-items/flashcards/answers",
      { method: "POST", body, token },
    );
  },

  delete(token: string, id: string) {
    return apiRequest<void>(`/api/review-items/${id}`, {
      method: "DELETE",
      token,
    });
  },
};
