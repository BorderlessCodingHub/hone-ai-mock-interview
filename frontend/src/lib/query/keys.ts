import type { ReviewItemsStatusFilter } from "@/types/review-items";

export const queryKeys = {
  sessions: ["interview", "sessions"] as const,
  sessionsList: ["interview", "sessions", "list"] as const,
  session: (sessionId: string) => ["interview", "sessions", sessionId] as const,
  sessionMessages: (sessionId: string) =>
    ["interview", "sessions", sessionId, "messages"] as const,
  reviewItems: (status: ReviewItemsStatusFilter = "active") =>
    ["review-items", status] as const,
  // Not under "review-items": invalidating the lists must not refetch it
  // and overwrite what the user is typing.
  studyRoadmap: (itemId: string) => ["study-roadmap", itemId] as const,
  topicLoop: (itemId: string) => ["topic-loop", itemId] as const,
  flashcards: ["flashcards"] as const,
  dashboardEvolution: ["dashboard", "evolution"] as const,
  reviewSession: (sessionId: string) => ["review-sessions", sessionId] as const,
  reviewSessionsList: (filter: string) =>
    ["review-sessions", "list", filter] as const,
  resume: (id: string) => ["resumes", id] as const,
  resumes: ["resumes"] as const,
  sessionQuota: ["session-quota"] as const,
  weakAnswers: ["weak-answers"] as const,
};
