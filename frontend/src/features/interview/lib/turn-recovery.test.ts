import { describe, expect, it } from "vitest";

import type { SessionMessage } from "../../../types/interview";

import { getUnansweredTurn } from "./turn-recovery";

function msg(
  id: string,
  role: SessionMessage["role"],
  extra: Partial<SessionMessage> = {},
): SessionMessage {
  return {
    id,
    role,
    content: `${role} ${id}`,
    createdAt: "2026-01-01T00:00:00.000Z",
    ...extra,
  };
}

describe("getUnansweredTurn", () => {
  it("is null when the interviewer spoke last", () => {
    expect(
      getUnansweredTurn({
        messages: [msg("1", "human"), msg("2", "ai")],
        isFinished: false,
        isBusy: false,
      }),
    ).toBeNull();
  });

  it("offers to resend an answer left without a reply, with its turn id", () => {
    const result = getUnansweredTurn({
      messages: [
        msg("1", "ai"),
        msg("2", "human", { content: "My answer", turnId: "t-2" }),
      ],
      isFinished: false,
      isBusy: false,
    });

    expect(result?.resend).toEqual({
      turn: { content: "My answer" },
      turnId: "t-2",
    });
  });

  it("resends an action as the action, not its marker text", () => {
    const result = getUnansweredTurn({
      messages: [
        msg("1", "ai"),
        msg("2", "human", { kind: "skip", content: "[skip]", turnId: "t" }),
      ],
      isFinished: false,
      isBusy: false,
    });

    expect(result?.resend?.turn).toEqual({ action: "skip" });
  });

  it("does not resend older messages without a turn id", () => {
    const result = getUnansweredTurn({
      messages: [msg("1", "ai"), msg("2", "human")],
      isFinished: false,
      isBusy: false,
    });

    expect(result?.message.id).toBe("2");
    expect(result?.resend).toBeNull();
  });

  it("stays out of the way while a turn runs or after the end", () => {
    const messages = [msg("1", "human", { turnId: "t" })];
    expect(
      getUnansweredTurn({ messages, isFinished: false, isBusy: true }),
    ).toBeNull();
    expect(
      getUnansweredTurn({ messages, isFinished: true, isBusy: false }),
    ).toBeNull();
  });
});
