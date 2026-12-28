import { trackEvent } from "../../../lib/analytics";
import type { FlashcardField, FlashcardResult } from "@/types/flashcards";

import {
  sessionCounts,
  type FlashcardsSource,
  type SessionAnswer,
} from "./flashcard-deck";

// Only counts and enums: never card text, notes or topic names.

export function trackFlashcardsOpened(
  dueCount: number,
  totalCards: number,
  source: FlashcardsSource,
) {
  trackEvent({
    name: "flashcards_opened",
    properties: { due_count: dueCount, total_cards: totalCards, source },
  });
}

export function trackFlashcardAnswered(
  field: FlashcardField,
  result: FlashcardResult,
  intervalDaysAfter: number,
) {
  trackEvent({
    name: "flashcard_answered",
    properties: {
      result,
      card_type: field,
      interval_days_after: intervalDaysAfter,
    },
  });
}

export function trackFlashcardsSessionCompleted(
  answers: SessionAnswer[],
  durationMs: number,
) {
  const counts = sessionCounts(answers);
  trackEvent({
    name: "flashcards_session_completed",
    properties: {
      cards_reviewed: counts.reviewed,
      remembered_count: counts.remembered,
      forgot_count: counts.forgot,
      duration_seconds: Math.max(0, Math.round(durationMs / 1000)),
    },
  });
}
