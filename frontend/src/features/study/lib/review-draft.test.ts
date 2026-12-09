import { describe, expect, it } from "vitest";

import { dropUnsentAnswer, isAnswerSaved } from "./review-draft";
import type { ReviewDisplayMessage } from "./review-display-messages";

const at = "2026-12-09T00:00:00.000Z";
const ai = (id: string, content: string): ReviewDisplayMessage => ({
  id,
  kind: "ai",
  content,
  createdAt: at,
});
const human = (id: string, content: string): ReviewDisplayMessage => ({
  id,
  kind: "human",
  content,
  createdAt: at,
});

describe("isAnswerSaved", () => {
  const items = [
    { turns: [{ question: "Q1", answer: "First answer" }] },
    { turns: [{ question: "Q2", answer: "```js\nx()\n```" }] },
  ];

  it("finds a saved answer by text, ignoring surrounding space", () => {
    expect(isAnswerSaved(items, "  First answer\n")).toBe(true);
    expect(isAnswerSaved(items, "```js\nx()\n```")).toBe(true);
  });

  it("is false for new or blank text", () => {
    expect(isAnswerSaved(items, "Something else")).toBe(false);
    expect(isAnswerSaved(items, "   ")).toBe(false);
    expect(isAnswerSaved([], "First answer")).toBe(false);
  });
});

describe("dropUnsentAnswer", () => {
  it("removes the candidate's last bubble with that text", () => {
    const messages = [ai("a1", "Q1"), human("h1", "x"), ai("a2", "Q2"), human("h2", "x")];
    expect(dropUnsentAnswer(messages, "x").map((m) => m.id)).toEqual([
      "a1",
      "h1",
      "a2",
    ]);
  });

  it("also removes a replay of the question after it", () => {
    const messages = [ai("a1", "Q1"), human("h1", "mine"), ai("a2", "Q1")];
    expect(dropUnsentAnswer(messages, "mine").map((m) => m.id)).toEqual(["a1"]);
  });

  it("keeps a new question after it", () => {
    const messages = [ai("a1", "Q1"), human("h1", "mine"), ai("a2", "Q2")];
    expect(dropUnsentAnswer(messages, "mine").map((m) => m.id)).toEqual([
      "a1",
      "a2",
    ]);
  });

  it("leaves the chat alone when the answer is not there", () => {
    const messages = [ai("a1", "Q1")];
    expect(dropUnsentAnswer(messages, "mine")).toEqual(messages);
  });
});
