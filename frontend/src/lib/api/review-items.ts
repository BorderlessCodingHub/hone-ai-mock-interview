import type {
  ListReviewItemsResponse,
  ReviewItem,
  ReviewItemStatus,
  ReviewItemsStatusFilter,
  StudyRoadmap,
  StudyRoadmapResponse,
} from "@/types/review-items";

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
    roadmap: Pick<StudyRoadmap, "done" | "notes">,
  ) {
    return apiRequest<StudyRoadmapResponse>(
      `/api/review-items/${encodeURIComponent(id)}/roadmap`,
      {
        method: "PUT",
        body: { done: roadmap.done, notes: roadmap.notes },
        token,
      },
    );
  },

  delete(token: string, id: string) {
    return apiRequest<void>(`/api/review-items/${id}`, {
      method: "DELETE",
      token,
    });
  },
};
