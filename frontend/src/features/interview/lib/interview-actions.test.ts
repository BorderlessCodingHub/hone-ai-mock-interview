import { describe, expect, it } from "vitest";

import type { SessionMessage } from "@/types/interview";

import { getInterviewActionsCopy } from "../interview-actions-copy";
import {
  buildStreamTurnBody,
  countSkippedQuestions,
  getActionAvailability,
  getMessageAction,
  getMessageKind,
  needsConfirmation,
} from "./interview-actions";

function message(
  id: string,
  role: SessionMessage["role"],
  kind?: SessionMessage["kind"],
): SessionMessage {
  return {
    id,
    role,
    content: `${role} ${id}`,
    createdAt: "2026-01-01T00:00:00.000Z",
    ...(kind ? { kind } : {}),
  };
}

describe("getMessageKind", () => {
  it("reads a missing kind as an answer (messages from before the field)", () => {
    expect(getMessageKind(message("1", "human"))).toBe("answer");
  });

  it("returns the candidate message's kind", () => {
    expect(getMessageKind(message("1", "human", "skip"))).toBe("skip");
    expect(getMessageKind(message("1", "human", "repeat"))).toBe("repeat");
    expect(getMessageKind(message("1", "human", "end"))).toBe("end");
  });

  it("treats AI messages as plain messages whatever they carry", () => {
    expect(getMessageKind(message("1", "ai", "skip"))).toBe("answer");
  });
});

describe("getMessageAction", () => {
  it("is null for answers and the action for action turns", () => {
    expect(getMessageAction(message("1", "human"))).toBeNull();
    expect(getMessageAction(message("1", "human", "answer"))).toBeNull();
    expect(getMessageAction(message("1", "human", "end"))).toBe("end");
  });
});

describe("countSkippedQuestions", () => {
  it("counts skip turns only", () => {
    const messages = [
      message("1", "human"),
      message("2", "ai"),
      message("3", "human", "skip"),
      message("4", "ai"),
      message("5", "human", "repeat"),
      message("6", "ai"),
      message("7", "human", "skip"),
    ];
    expect(countSkippedQuestions(messages)).toBe(2);
  });

  it("is zero for old transcripts without kinds", () => {
    expect(
      countSkippedQuestions([message("1", "human"), message("2", "ai")]),
    ).toBe(0);
  });
});

describe("getActionAvailability", () => {
  const idle = {
    isCompleted: false,
    isStreaming: false,
    isVoicePending: false,
    hasQuestion: true,
  };

  it("is shown and usable with a question on screen", () => {
    expect(getActionAvailability(idle)).toEqual({
      isVisible: true,
      isEnabled: true,
    });
  });

  it("stays in place but disabled while the interviewer replies", () => {
    expect(getActionAvailability({ ...idle, isStreaming: true })).toEqual({
      isVisible: true,
      isEnabled: false,
    });
  });

  it("is disabled while a voice answer waits for a decision", () => {
    expect(
      getActionAvailability({ ...idle, isVoicePending: true }).isEnabled,
    ).toBe(false);
  });

  it("is disabled before the first question arrives", () => {
    expect(
      getActionAvailability({ ...idle, hasQuestion: false }).isEnabled,
    ).toBe(false);
  });

  it("goes away once the interview is over", () => {
    expect(getActionAvailability({ ...idle, isCompleted: true })).toEqual({
      isVisible: false,
      isEnabled: false,
    });
  });
});

describe("needsConfirmation", () => {
  it("always confirms ending the interview", () => {
    expect(needsConfirmation("end", "")).toBe(true);
    expect(needsConfirmation("end", "a draft")).toBe(true);
  });

  it("confirms a skip only when it would discard a draft", () => {
    expect(needsConfirmation("skip", "")).toBe(false);
    expect(needsConfirmation("skip", "  \n ")).toBe(false);
    expect(needsConfirmation("skip", "half an answer")).toBe(true);
  });

  it("never confirms a repeat (the draft stays)", () => {
    expect(needsConfirmation("repeat", "half an answer")).toBe(false);
  });
});

describe("buildStreamTurnBody", () => {
  it("adds the turn id when there is one", () => {
    const turnId = "7d0f3c1e-2b4a-4c55-9d1e-0a6b5c4d3e2f";
    expect(buildStreamTurnBody({ content: "A" }, "en", turnId)).toEqual({
      content: "A",
      interviewLocale: "en",
      turnId,
    });
    expect(buildStreamTurnBody({ action: "repeat" }, "en", turnId)).toEqual({
      action: "repeat",
      interviewLocale: "en",
      turnId,
    });
  });

  it("keeps the answer body as before (no action field)", () => {
    expect(buildStreamTurnBody({ content: "My answer" }, "en")).toEqual({
      content: "My answer",
      interviewLocale: "en",
    });
  });

  it("sends an action without content", () => {
    expect(buildStreamTurnBody({ action: "skip" }, "pt")).toEqual({
      action: "skip",
      interviewLocale: "pt",
    });
  });
});

describe("interview actions copy", () => {
  it("formats the ended-early status in both locales", () => {
    expect(getInterviewActionsCopy("en").endedEarlyStatus(3, 8)).toBe(
      "Ended early · 3 of 8 questions",
    );
    expect(getInterviewActionsCopy("pt").endedEarlyStatus(1, 5)).toBe(
      "Encerrada antes · 1 de 5 perguntas",
    );
    expect(getInterviewActionsCopy("en").skippedCount(1)).toBe(
      "1 question skipped",
    );
  });
});
