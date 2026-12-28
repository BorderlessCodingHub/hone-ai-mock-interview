import { afterEach, describe, expect, it, vi } from "vitest";

const trackEvent = vi.hoisted(() => vi.fn());
vi.mock("../../../lib/analytics", () => ({ trackEvent }));

import {
  trackFlashcardAnswered,
  trackFlashcardsOpened,
  trackFlashcardsSessionCompleted,
} from "./flashcards-analytics";

describe("flashcards analytics", () => {
  afterEach(() => trackEvent.mockReset());

  it("sends flashcards_opened with the counts and the source", () => {
    trackFlashcardsOpened(4, 9, "study_hub");
    expect(trackEvent).toHaveBeenCalledWith({
      name: "flashcards_opened",
      properties: { due_count: 4, total_cards: 9, source: "study_hub" },
    });
  });

  it("sends flashcard_answered with the result, the card type and the new interval", () => {
    trackFlashcardAnswered("trade_off", "remembered", 7);
    expect(trackEvent).toHaveBeenCalledWith({
      name: "flashcard_answered",
      properties: {
        result: "remembered",
        card_type: "trade_off",
        interval_days_after: 7,
      },
    });
  });

  it("sends flashcards_session_completed with counts and whole seconds", () => {
    trackFlashcardsSessionCompleted(
      [
        { key: "a:auto", field: "auto", result: "remembered" },
        { key: "a:definition", field: "definition", result: "forgot" },
        { key: "b:auto", field: "auto", result: "remembered" },
      ],
      42_600,
    );
    expect(trackEvent).toHaveBeenCalledWith({
      name: "flashcards_session_completed",
      properties: {
        cards_reviewed: 3,
        remembered_count: 2,
        forgot_count: 1,
        duration_seconds: 43,
      },
    });
  });

  it("never sends card text", () => {
    trackFlashcardAnswered("auto", "forgot", 1);
    const [{ properties }] = trackEvent.mock.calls[0]!;
    expect(
      Object.values(properties).every(
        (value) => typeof value !== "string" || value.length < 16,
      ),
    ).toBe(true);
  });
});
