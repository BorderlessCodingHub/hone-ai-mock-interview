import type { SessionSummary } from "@/types/interview";
import type { ReviewItem } from "@/types/review-items";

/** A finished interview; override what the test is about. */
export function makeSession(
  overrides: Partial<SessionSummary> = {},
): SessionSummary {
  return {
    id: "session-1",
    resumeId: "resume-1",
    resumeName: "maya-okafor-cv.pdf",
    level: "mid",
    turnCount: 6,
    maxTurns: 6,
    isFinished: true,
    hasJobDescription: false,
    createdAt: "2026-12-20T15:00:00Z",
    reviewGenerationStatus: "ready",
    reviewGenerationError: null,
    ...overrides,
  };
}

/** An open medium-priority study topic; override what the test is about. */
export function makeReviewItem(
  overrides: Partial<ReviewItem> = {},
): ReviewItem {
  return {
    id: "item-1",
    sessionId: "session-1",
    topic: "System design",
    angle: "Caching",
    description: "Explain cache invalidation trade-offs.",
    priority: "medium",
    status: "active",
    learnedAt: null,
    createdAt: "2026-12-20T15:30:00Z",
    updatedAt: "2026-12-20T15:30:00Z",
    ...overrides,
  };
}
