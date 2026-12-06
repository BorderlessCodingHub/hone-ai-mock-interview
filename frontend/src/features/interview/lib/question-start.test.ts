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
});
