import type { ApplyReviewSessionRequest } from "@/types/review-sessions";

import type { ReportCardState } from "./report-card-state";

/** An active card has no priority; `topic` names it for the UI message. */
export class ApplyPayloadValidationError extends Error {
  readonly topic: string;

  constructor(topic: string) {
    super(`Active card "${topic}" is missing priority`);
    this.name = "ApplyPayloadValidationError";
    this.topic = topic;
  }
}

export function buildApplyPayload(
  cards: ReportCardState[],
): ApplyReviewSessionRequest {
  for (const card of cards) {
    if (card.status === "active" && card.priority === null) {
      throw new ApplyPayloadValidationError(card.topic);
    }
  }

  return {
    items: cards.map((card) => ({
      reviewSessionItemId: card.reviewSessionItemId,
      status: card.status,
      ...(card.status === "active" ? { priority: card.priority! } : {}),
    })),
  };
}
