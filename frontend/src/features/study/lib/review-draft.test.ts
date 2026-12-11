import { describe, expect, it } from "vitest";

import { dropTurnMessage, isDraftTurnSaved } from "./review-draft";
import type { ReviewDisplayMessage } from "./review-display-messages";

const at = "2026-12-09T00:00:00.000Z";
const ai = (id: string, content: string): ReviewDisplayMessage => ({
  id,
  kind: "ai",
  content,
  createdAt: at,
});
const human = (
  id: string,
  content: string,
  turnId?: string,
): ReviewDisplayMessage => ({
  id,
  kind: "human",
  content,
  createdAt: at,
  ...(turnId ? { turnId } : {}),
});

describe("isDraftTurnSaved", () => {
  it("finds the draft's turn by its turn id", () => {
    const items = [
      { turns: [{ question: "Q1", answer: "Other text", turnId: "t-1" }] },
    ];
    expect(isDraftTurnSaved(items, { turnId: "t-1", text: "Mine" })).toBe(true);
  });

  it("does not match the text of a turn sent with another id", () => {
    const items = [
      { turns: [{ question: "Q1", answer: "Same answer", turnId: "t-1" }] },
    ];
    expect(
      isDraftTurnSaved(items, { turnId: "t-2", text: "Same answer" }),
    ).toBe(false);
  });

  it("matches turns saved without an id by text (older sessions)", () => {
    const items = [
      { turns: [{ question: "Q1", answer: "First answer" }] },
      { turns: [{ question: "Q2", answer: "```js\nx()\n```" }] },
    ];
    expect(
      isDraftTurnSaved(items, { turnId: "t-1", text: "  First answer\n" }),
    ).toBe(true);
    expect(
      isDraftTurnSaved(items, { turnId: "t-1", text: "```js\nx()\n```" }),
    ).toBe(true);
    expect(
      isDraftTurnSaved(items, { turnId: "t-1", text: "Something else" }),
    ).toBe(false);
    expect(isDraftTurnSaved(items, { turnId: "t-1", text: "   " })).toBe(false);
  });

  it("never matches an action marker by text", () => {
    const items = [
      { turns: [{ question: "Q1", answer: "[skip]", kind: "skip" as const }] },
    ];
    expect(isDraftTurnSaved(items, { turnId: "t-1", text: "[skip]" })).toBe(
      false,
    );
  });

  it("is false for an empty session", () => {
    expect(isDraftTurnSaved([], { turnId: "t-1", text: "Mine" })).toBe(false);
  });
});

describe("dropTurnMessage", () => {
  it("removes the candidate message sent with that turn id", () => {
    const messages = [
      ai("a1", "Q1"),
      human("h1", "x", "t-1"),
      ai("a2", "Q2"),
      human("h2", "x", "t-2"),
    ];
    expect(dropTurnMessage(messages, "t-2").map((m) => m.id)).toEqual([
      "a1",
      "h1",
      "a2",
    ]);
  });

  it("leaves the chat alone when no message has that turn id", () => {
    const messages = [ai("a1", "Q1"), human("h1", "mine")];
    expect(dropTurnMessage(messages, "t-9")).toEqual(messages);
  });
});
