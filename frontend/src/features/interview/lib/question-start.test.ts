import { describe, expect, it } from "vitest";

import { findQuestionStart } from "./question-start";

describe("findQuestionStart", () => {
  it("skips the feedback paragraph and starts at the question", () => {
    expect(
      findQuestionStart([
        "That's a solid answer — an idempotency key is exactly what I'd expect.",
        "Next question: how would you design a rate limiter for our public API?",
        "Take your time and think out loud.",
      ]),
    ).toBe(1);
  });

  it("starts at a list of sub-questions when the intro asks nothing", () => {
    expect(
      findQuestionStart([
        "Good call on the outbox pattern.",
        "Let's design a rate limiter:",
        "1. Which algorithm would you pick? 2. Where does its state live?",
        "Take your time.",
      ]),
    ).toBe(2);
  });

  it("returns the first block when the message is only a question", () => {
    expect(findQuestionStart(["How do you handle retries?"])).toBe(0);
  });

  it("works for Portuguese questions", () => {
    expect(
      findQuestionStart([
        "Boa resposta.",
        "Como você garantiria a idempotência dos pagamentos?",
      ]),
    ).toBe(1);
  });

  it("ignores a rhetorical question in the feedback before the real one", () => {
    expect(
      findQuestionStart([
        "Why does that matter? Because retries without a key double-charge the customer.",
        "How would you make the payment webhook idempotent?",
      ]),
    ).toBe(1);
  });

  it("ignores a rhetorical question in Portuguese feedback", () => {
    expect(
      findQuestionStart([
        "Por que isso importa? Porque sem chave de idempotência o cliente paga duas vezes.",
        "Como você projetaria o rate limiter da nossa API pública?",
        "Pense em voz alta.",
      ]),
    ).toBe(1);
  });

  it("starts at the first paragraph of a question split over paragraphs", () => {
    expect(
      findQuestionStart([
        "Good point about caching.",
        "How would you invalidate that cache when a price changes?",
        "And what happens to requests already in flight?",
      ]),
    ).toBe(1);
  });

  it("keeps a multi-sentence question together", () => {
    expect(
      findQuestionStart([
        "Nice, the queue absorbs the spikes.",
        "Suppose traffic grows ten times overnight. Which part breaks first, and why?",
      ]),
    ).toBe(1);
  });

  it("skips a short hint that follows the question", () => {
    expect(
      findQuestionStart([
        "Fair trade-off.",
        "**How would you detect a poison message in that queue?**",
        "Think about what you would log.",
      ]),
    ).toBe(1);
  });

  it("falls back to the last block when nothing ends in a question mark", () => {
    expect(
      findQuestionStart([
        "Nice, that covers the happy path.",
        "Walk me through how you'd roll out a breaking config change.",
      ]),
    ).toBe(1);
  });

  it("returns 0 for an empty message", () => {
    expect(findQuestionStart([])).toBe(0);
  });

  it("skips a code block whose operators contain a question mark", () => {
    expect(
      findQuestionStart([
        "Here is your function back:",
        { text: "const y = x ? a : b;", isCode: true },
        { text: "What happens when x is null?", isCode: false },
      ]),
    ).toBe(2);
  });

  it("falls back to the last prose block, not a trailing code block", () => {
    expect(
      findQuestionStart([
        "Good.",
        { text: "Implement debounce below.", isCode: false },
        { text: "function debounce(fn, ms) {}", isCode: true },
      ]),
    ).toBe(1);
  });

  it("keeps the last prose question when a code block with ? follows it", () => {
    expect(
      findQuestionStart([
        "Nice work on the edge cases.",
        "How would you make this function safe for null input?",
        { text: "const y = x ?? fallback;", isCode: true },
      ]),
    ).toBe(1);
  });

  it("does not walk back over a code block into earlier questions", () => {
    expect(
      findQuestionStart([
        "Why did you pick a map?",
        { text: "const seen = new Map();", isCode: true },
        "What is the time complexity of this lookup?",
      ]),
    ).toBe(2);
  });

  it("falls back to the last block when the message is only code", () => {
    expect(
      findQuestionStart([
        { text: "a?.b", isCode: true },
        { text: "c ?? d", isCode: true },
      ]),
    ).toBe(1);
  });
});
