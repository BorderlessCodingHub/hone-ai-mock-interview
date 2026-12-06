import { describe, expect, it } from "vitest";

import type { SessionMessage } from "@/types/interview";

import { getCurrentQuestion } from "./current-question";

function message(
  id: string,
  role: SessionMessage["role"],
  content = `${role} ${id}`,
): SessionMessage {
  return { id, role, content, createdAt: "2026-01-01T00:00:00.000Z" };
}

const idle = { isCompleted: false, isStreaming: false, hasPendingHuman: false };

describe("getCurrentQuestion", () => {
  it("returns null when there are no messages yet", () => {
    expect(getCurrentQuestion({ messages: [], ...idle })).toBeNull();
  });

  it("returns the last AI message when the interview is idle", () => {
    const question = message("2", "ai", "Tell me about a hard bug.");
    const messages = [message("1", "human"), question];

    expect(getCurrentQuestion({ messages, ...idle })).toBe(question);
  });

  it("returns the only message when it is the opening AI question", () => {
    const question = message("1", "ai");

    expect(getCurrentQuestion({ messages: [question], ...idle })).toBe(
      question,
    );
  });

  it("picks the latest AI message among several", () => {
    const latest = message("5", "ai", "Latest question");
    const messages = [
      message("1", "ai", "First question"),
      message("2", "human"),
      message("3", "ai", "Second question"),
      message("4", "human"),
      latest,
    ];

    expect(getCurrentQuestion({ messages, ...idle })).toBe(latest);
  });

  it("returns null when the last message is the candidate's answer", () => {
    const messages = [message("1", "ai"), message("2", "human")];

    expect(getCurrentQuestion({ messages, ...idle })).toBeNull();
  });

  it("hides the question while the AI reply is streaming", () => {
    const messages = [message("1", "ai")];

    expect(
      getCurrentQuestion({ messages, ...idle, isStreaming: true }),
    ).toBeNull();
  });

  it("hides the question while a human message is pending", () => {
    const messages = [message("1", "ai")];

    expect(
      getCurrentQuestion({ messages, ...idle, hasPendingHuman: true }),
    ).toBeNull();
  });

  it("hides the question once the interview is completed", () => {
    const messages = [message("1", "human"), message("2", "ai", "Thanks!")];

    expect(
      getCurrentQuestion({ messages, ...idle, isCompleted: true }),
    ).toBeNull();
  });

  it("does not mutate the messages array", () => {
    const messages = [message("1", "human"), message("2", "ai")];
    const snapshot = [...messages];

    getCurrentQuestion({ messages, ...idle });

    expect(messages).toEqual(snapshot);
  });
});
