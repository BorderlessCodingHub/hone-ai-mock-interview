import { describe, expect, it } from "vitest";

import { study as en } from "../../app-locale/messages/en/study";
import type { FlashcardSchedule } from "@/types/flashcards";
import type { ReviewItem } from "@/types/review-items";

import {
  buildDeck,
  earliestDue,
  endOfLocalDay,
  formatNextReview,
  initialSession,
  parseFlashcardsSource,
  sessionCounts,
  sessionReducer,
} from "./flashcard-deck";

function item(overrides: Partial<ReviewItem> = {}): ReviewItem {
  return {
    id: "rv-idem",
    sessionId: "s-1",
    topic: "Idempotency keys",
    angle: "detecting a repeated request",
    description: "You couldn't explain how a repeated payment is detected.",
    priority: "high",
    status: "active",
    learnedAt: null,
    createdAt: "2026-12-18T12:00:00Z",
    updatedAt: "2026-12-18T12:00:00Z",
    roadmap: {
      done: {
        watch: false,
        understand: false,
        notes: true,
        alone: false,
        practice: false,
      },
      notes: {
        definition: "Same effect when repeated.",
        example: "",
        tradeOff: "Keys cost storage.",
      },
      updatedAt: "2026-12-20T12:00:00Z",
    },
    ...overrides,
  };
}

function schedule(
  field: FlashcardSchedule["field"],
  reviewItemId = "rv-idem",
): FlashcardSchedule {
  return { reviewItemId, field, intervalDays: 0, dueAt: null };
}

describe("buildDeck", () => {
  it("builds the automatic card from the interview and note cards from the user's notes", () => {
    const deck = buildDeck(
      [schedule("auto"), schedule("definition"), schedule("trade_off")],
      [item()],
      en.flashcards.front,
    );

    expect(
      deck.map(({ field, front, back }) => ({ field, front, back })),
    ).toEqual([
      {
        field: "auto",
        front: "Idempotency keys: what was missing from your answer?",
        back: "You couldn't explain how a repeated payment is detected.",
      },
      {
        field: "definition",
        front: "What is Idempotency keys?",
        back: "Same effect when repeated.",
      },
      {
        field: "trade_off",
        front: "When NOT to use Idempotency keys?",
        back: "Keys cost storage.",
      },
    ]);
    expect(deck[0]?.key).toBe("rv-idem:auto");
  });

  it("leaves out cards whose item or note is gone", () => {
    const deck = buildDeck(
      [schedule("example"), schedule("auto", "deleted"), schedule("auto")],
      [item()],
      en.flashcards.front,
    );
    expect(deck.map((card) => card.key)).toEqual(["rv-idem:auto"]);
  });

  it("uses the example copy for example cards", () => {
    const deck = buildDeck(
      [schedule("example")],
      [
        item({
          roadmap: {
            ...item().roadmap!,
            notes: {
              definition: "",
              example: "Checkout retries.",
              tradeOff: "",
            },
          },
        }),
      ],
      en.flashcards.front,
    );
    expect(deck[0]?.front).toBe("Give an example of Idempotency keys");
  });
});

describe("sessionReducer", () => {
  const deck = buildDeck(
    [schedule("auto"), schedule("definition")],
    [item()],
    en.flashcards.front,
  );

  it("needs a flip before an answer counts", () => {
    const start = initialSession();
    expect(
      sessionReducer(deck, start, { type: "answer", result: "remembered" }),
    ).toBe(start);

    const flipped = sessionReducer(deck, start, { type: "flip" });
    expect(flipped.flipped).toBe(true);
    // Flipping twice does nothing.
    expect(sessionReducer(deck, flipped, { type: "flip" })).toBe(flipped);
  });

  it("moves to the next card, remembering the answer and its direction", () => {
    let state = sessionReducer(deck, initialSession(), { type: "flip" });
    state = sessionReducer(deck, state, { type: "answer", result: "forgot" });
    expect(state).toMatchObject({ index: 1, flipped: false, direction: -1 });

    state = sessionReducer(deck, state, { type: "flip" });
    state = sessionReducer(deck, state, {
      type: "answer",
      result: "remembered",
    });
    expect(state.index).toBe(2);
    expect(state.direction).toBe(1);
    expect(state.answers).toEqual([
      { key: "rv-idem:auto", field: "auto", result: "forgot" },
      { key: "rv-idem:definition", field: "definition", result: "remembered" },
    ]);
    expect(sessionCounts(state.answers)).toEqual({
      reviewed: 2,
      remembered: 1,
      forgot: 1,
    });

    // Past the last card nothing changes.
    expect(sessionReducer(deck, state, { type: "flip" })).toBe(state);
  });
});

describe("dates", () => {
  it("ends the local day at 23:59:59.999", () => {
    const end = endOfLocalDay(new Date(2026, 11, 28, 9, 30));
    expect([
      end.getDate(),
      end.getHours(),
      end.getMinutes(),
      end.getMilliseconds(),
    ]).toEqual([28, 23, 59, 999]);
  });

  it("formats the next review in local calendar days", () => {
    const now = new Date(2026, 11, 28, 22, 0);
    const when = en.flashcards.when;
    expect(
      formatNextReview(new Date(2026, 11, 28, 23, 0).toISOString(), now, when),
    ).toBe("later today");
    expect(
      formatNextReview(new Date(2026, 11, 29, 8, 0).toISOString(), now, when),
    ).toBe("tomorrow");
    expect(
      formatNextReview(new Date(2026, 11, 31, 8, 0).toISOString(), now, when),
    ).toBe("in 3 days");
  });

  it("picks the earliest due date", () => {
    expect(
      earliestDue(["2026-12-31T00:00:00Z", null, "2026-12-29T00:00:00Z"]),
    ).toBe("2026-12-29T00:00:00Z");
    expect(earliestDue([null, undefined])).toBeNull();
  });
});

describe("parseFlashcardsSource", () => {
  it("maps ?from= to the analytics source", () => {
    expect(parseFlashcardsSource("study")).toBe("study_hub");
    expect(parseFlashcardsSource("dashboard")).toBe("dashboard");
    expect(parseFlashcardsSource(null)).toBe("other");
    expect(parseFlashcardsSource("email")).toBe("other");
  });
});

describe("buildDeck topic loop cards", () => {
  const linked = item({
    weakAnswer: {
      id: "wa-1",
      question: "How do you stop a payment from being charged twice?",
      userAnswer: "I check the database.",
      evaluation: "incomplete",
      feedback: "Explain idempotency keys.",
      topic: "payments",
      strongerAnswer: [
        "Start by saying you use an idempotency key per request.",
        "Bring an example from your checkout work.",
      ],
    },
    roadmap: {
      ...item().roadmap!,
      argument: {
        direct: "One key per request, stored with the result.",
        evidence: "",
        tradeOff: "Keys cost storage.",
        whenNot: "",
      },
    },
  });

  it("asks the interviewer's question with the stronger structure behind it", () => {
    const [card] = buildDeck(
      [schedule("question")],
      [linked],
      en.flashcards.front,
      en.flashcards.argumentParts,
    );
    expect(card).toMatchObject({
      field: "question",
      front: "How do you stop a payment from being charged twice?",
      back:
        "• Start by saying you use an idempotency key per request.\n• Bring an example from your checkout work.",
    });
  });

  it("turns the user's argument into labeled lines, skipping blank parts", () => {
    const [card] = buildDeck(
      [schedule("argument")],
      [linked],
      en.flashcards.front,
      en.flashcards.argumentParts,
    );
    expect(card).toMatchObject({
      field: "argument",
      front: "How would you answer about Idempotency keys?",
      back:
        "Direct answer: One key per request, stored with the result.\nTrade-off: Keys cost storage.",
    });
  });

  it("leaves out question and argument cards without text (older items)", () => {
    expect(
      buildDeck(
        [schedule("question"), schedule("argument")],
        [item()],
        en.flashcards.front,
        en.flashcards.argumentParts,
      ),
    ).toEqual([]);
  });
});
