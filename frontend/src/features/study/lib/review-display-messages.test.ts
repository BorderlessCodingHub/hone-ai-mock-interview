import { describe, expect, it } from "vitest";

import { getTurnAction, toChatDisplayMessage } from "./review-display-messages";
import { turnsToDisplayMessages } from "./turns-to-display-messages";

describe("getTurnAction", () => {
  it("reads the action from the kind", () => {
    expect(getTurnAction({ kind: "repeat" })).toBe("repeat");
    expect(getTurnAction({ kind: "skip" })).toBe("skip");
    expect(getTurnAction({ kind: "end" })).toBe("end");
  });

  it("treats answers and turns without a kind as answers", () => {
    expect(getTurnAction({ kind: "answer" })).toBeNull();
    expect(getTurnAction({})).toBeNull();
  });
});

describe("toChatDisplayMessage", () => {
  it("turns an action into the message kind", () => {
    expect(
      toChatDisplayMessage({
        id: "h1",
        kind: "human",
        content: "",
        createdAt: "",
        action: "skip",
      }),
    ).toEqual({
      id: "h1",
      role: "human",
      content: "",
      createdAt: "",
      kind: "skip",
    });
  });

  it("keeps answers and questions as they are", () => {
    expect(
      toChatDisplayMessage({
        id: "h1",
        kind: "human",
        content: "Mine",
        createdAt: "",
      }),
    ).toEqual({ id: "h1", role: "human", content: "Mine", createdAt: "" });
    expect(
      toChatDisplayMessage({
        id: "a1",
        kind: "ai",
        content: "Q",
        createdAt: "",
        streaming: true,
      }),
    ).toEqual({
      id: "a1",
      role: "ai",
      content: "Q",
      createdAt: "",
      streaming: true,
    });
  });
});

describe("turnsToDisplayMessages", () => {
  const item = {
    id: "i1",
    topic: "system design",
    angle: "sharding",
    turns: [
      { question: "Q1", answer: "[repeat]", kind: "repeat" as const },
      { question: "Q1", answer: "By tenant", kind: "answer" as const },
      { question: "Q2", answer: "[skip]", kind: "skip" as const },
    ],
  };

  it("renders action turns by kind, never by their marker text", () => {
    const messages = turnsToDisplayMessages([item]);
    const humans = messages.filter((m) => m.kind === "human");
    expect(humans).toEqual([
      expect.objectContaining({ content: "", action: "repeat" }),
      expect.objectContaining({ content: "By tenant" }),
      expect.objectContaining({ content: "", action: "skip" }),
    ]);
    expect(humans[1]).not.toHaveProperty("action");
    expect(
      messages.some((m) => "content" in m && m.content.includes("[")),
    ).toBe(false);
  });

  it("reads old turns without a kind as answers", () => {
    const messages = turnsToDisplayMessages([
      { ...item, turns: [{ question: "Q1", answer: "Old answer" }] },
    ]);
    expect(messages.at(-1)).toEqual(
      expect.objectContaining({ kind: "human", content: "Old answer" }),
    );
    expect(messages.at(-1)).not.toHaveProperty("action");
  });
});
