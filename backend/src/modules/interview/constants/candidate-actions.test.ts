import { describe, expect, it } from "vitest";

import {
  countsAsTurn,
  describeEndedEarly,
  formatInterviewTranscript,
} from "./candidate-actions";

describe("countsAsTurn", () => {
  it("counts answers and skips, not repeats or ends", () => {
    expect(countsAsTurn("answer")).toBe(true);
    expect(countsAsTurn("skip")).toBe(true);
    expect(countsAsTurn("repeat")).toBe(false);
    expect(countsAsTurn("end")).toBe(false);
  });
});

describe("describeEndedEarly", () => {
  it("excludes the automatic ready turn from both counts", () => {
    // turnCount 3 = ready + 2 responses; maxTurns 6 = ready + 5 questions.
    expect(describeEndedEarly(3, 6)).toContain(
      "after 2 of 5 planned questions",
    );
  });

  it("never reports a negative count", () => {
    expect(describeEndedEarly(0, 6)).toContain("after 0 of 5");
  });
});

describe("formatInterviewTranscript", () => {
  const messages = [
    {
      role: "ai" as const,
      kind: "answer" as const,
      content: "What is a cache?",
    },
    { role: "human" as const, kind: "repeat" as const, content: "[repeat]" },
    {
      role: "ai" as const,
      kind: "answer" as const,
      content: "Explain caching.",
    },
    { role: "human" as const, kind: "skip" as const, content: "[skip]" },
    {
      role: "ai" as const,
      kind: "answer" as const,
      content: "Tell me about queues.",
    },
    {
      role: "human" as const,
      kind: "answer" as const,
      content: "Queues decouple.",
    },
    { role: "human" as const, kind: "end" as const, content: "[end]" },
  ];

  it("renders answers verbatim and actions as explicit non-answers", () => {
    const transcript = formatInterviewTranscript(messages);

    expect(transcript).toContain("ai: What is a cache?");
    expect(transcript).toContain("human: Queues decouple.");
    expect(transcript).toContain(
      "human: [skip] (candidate skipped this question — NOT ANSWERED)",
    );
    expect(transcript).toContain(
      "human: [repeat] (candidate asked to repeat the question",
    );
    expect(transcript).toContain(
      "human: [end] (candidate ended the interview early)",
    );
    expect(transcript).not.toContain("[note]");
  });

  it("treats messages without a kind as answers", () => {
    expect(
      formatInterviewTranscript([{ role: "human", content: "Hello" }]),
    ).toBe("human: Hello");
  });

  it("appends an early-end note when the session ended early", () => {
    const transcript = formatInterviewTranscript(messages, {
      endedEarly: true,
      turnCount: 3,
      maxTurns: 6,
    });

    expect(transcript.split("\n").at(-1)).toBe(
      `[note] ${describeEndedEarly(3, 6)}`,
    );
  });
});
