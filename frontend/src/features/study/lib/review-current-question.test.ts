import { describe, expect, it } from "vitest";

import type { ReviewDisplayMessage } from "./review-display-messages";
import { getReviewCurrentQuestion } from "./review-current-question";

const at = "2026-01-01T00:00:00.000Z";

function ai(id: string, content = `question ${id}`): ReviewDisplayMessage {
  return { id, kind: "ai", content, createdAt: at };
}

function human(id: string): ReviewDisplayMessage {
  return { id, kind: "human", content: `answer ${id}`, createdAt: at };
}

function topic(id: string, itemIndex: number): ReviewDisplayMessage {
  return { id, kind: "topic", topic: `Topic ${itemIndex}`, itemIndex };
}

const idle = { isStreaming: false, isEvaluating: false };

describe("getReviewCurrentQuestion", () => {
  it("returns null before the first question", () => {
    expect(getReviewCurrentQuestion({ messages: [], ...idle })).toBeNull();
  });

  it("returns the interviewer's last question while it is unanswered", () => {
    const question = ai("2");
    const messages = [ai("1"), human("1"), question];

    expect(getReviewCurrentQuestion({ messages, ...idle })).toBe(question);
  });

  it("returns the first question of a new topic, after its divider", () => {
    const question = ai("3");
    const messages = [ai("1"), human("1"), topic("t", 1), question];

    expect(getReviewCurrentQuestion({ messages, ...idle })).toBe(question);
  });

  it("returns null once the answer is sent", () => {
    const messages = [ai("1"), human("1")];

    expect(getReviewCurrentQuestion({ messages, ...idle })).toBeNull();
  });

  it("returns null when a topic divider is the last entry after an answer", () => {
    const messages = [ai("1"), human("1"), topic("t", 1)];

    expect(getReviewCurrentQuestion({ messages, ...idle })).toBeNull();
  });

  it("returns null while a reply streams", () => {
    const messages = [ai("1")];

    expect(
      getReviewCurrentQuestion({ messages, ...idle, isStreaming: true }),
    ).toBeNull();
  });

  it("returns null during the evaluation", () => {
    const messages = [ai("1")];

    expect(
      getReviewCurrentQuestion({ messages, ...idle, isEvaluating: true }),
    ).toBeNull();
  });

  it("skips a message still marked as streaming", () => {
    const messages: ReviewDisplayMessage[] = [
      {
        id: "1",
        kind: "ai",
        content: "partial",
        createdAt: at,
        streaming: true,
      },
    ];

    expect(getReviewCurrentQuestion({ messages, ...idle })).toBeNull();
  });
});
