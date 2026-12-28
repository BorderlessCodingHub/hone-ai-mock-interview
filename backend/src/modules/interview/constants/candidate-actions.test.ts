import { describe, expect, it } from "vitest";

import {
  buildClosingFeedbackPrompt,
  CLOSING_CANDIDATE_ACTIONS_HEADER,
  CLOSING_ENDED_EARLY_HEADER,
} from "@/modules/interview/prompts/closing-feedback-prompt";
import {
  buildInterviewContextPrompt,
  buildInterviewerSystemPrompt,
  CANDIDATE_ACTIONS_SECTION_HEADER,
  CURRENT_ACTION_SECTION_HEADER,
} from "@/modules/interview/prompts/interviewer-system-prompt";
import { buildReviewItemsGeneratorPrompt } from "@/modules/interview/prompts/review-items-generator-prompt";
import { buildTopicCoverageGeneratorPrompt } from "@/modules/interview/prompts/topic-coverage-generator-prompt";
import { buildWeakAnswersGeneratorPrompt } from "@/modules/interview/prompts/weak-answers-generator-prompt";
import { streamMessageSchema } from "@/modules/interview/validations/interview-schemas";
import type { StructuredSummary } from "@/modules/resumes/validations/resume-schemas";

import {
  CANDIDATE_ACTION_MARKERS,
  countQuestionResponses,
  countsAsTurn,
  describeEndedEarly,
  formatInterviewTranscript,
} from "./candidate-actions";

const resumeSummary: StructuredSummary = {
  personal_info: { name: "Jane", title: "Engineer", about: "" },
  skills: ["TypeScript"],
  experiences: [],
  projects: [],
  certifications: [],
};

describe("countsAsTurn", () => {
  it("counts answers and skips, not repeats or ends", () => {
    expect(countsAsTurn("answer")).toBe(true);
    expect(countsAsTurn("skip")).toBe(true);
    expect(countsAsTurn("repeat")).toBe(false);
    expect(countsAsTurn("end")).toBe(false);
  });
});

describe("countQuestionResponses", () => {
  it("leaves out the automatic ready message, repeats and ends", () => {
    expect(
      countQuestionResponses([
        { role: "human", kind: "answer" },
        { role: "ai" },
        { role: "human", kind: "answer" },
        { role: "ai" },
        { role: "human", kind: "repeat" },
        { role: "ai" },
        { role: "human", kind: "skip" },
        { role: "ai" },
        { role: "human" },
        { role: "ai" },
        { role: "human", kind: "end" },
        { role: "ai" },
      ]),
    ).toEqual({ answered: 2, skipped: 1 });
  });

  it("never reports a negative count", () => {
    expect(countQuestionResponses([])).toEqual({ answered: 0, skipped: 0 });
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

describe("streamMessageSchema actions", () => {
  it("defaults the action to answer", () => {
    const result = streamMessageSchema.safeParse({
      content: "Hi",
      interviewLocale: "en",
    });
    expect(result.success && result.data.action).toBe("answer");
  });

  it("rejects an answer without content", () => {
    const result = streamMessageSchema.safeParse({
      interviewLocale: "en",
      action: "answer",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(
        "Message content is required",
      );
    }
  });

  it.each(["repeat", "skip", "end"] as const)(
    "accepts %s without content",
    (action) => {
      const result = streamMessageSchema.safeParse({
        interviewLocale: "pt",
        action,
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.action).toBe(action);
        expect(result.data.content).toBeUndefined();
      }
    },
  );

  it("rejects an unknown action", () => {
    const result = streamMessageSchema.safeParse({
      content: "Hi",
      interviewLocale: "en",
      action: "pause",
    });
    expect(result.success).toBe(false);
  });
});

describe("interviewer prompt candidate actions", () => {
  it("explains the action markers in the session-stable system prompt", () => {
    const prompt = buildInterviewerSystemPrompt({
      level: "mid",
      resumeSummary,
    });

    expect(prompt).toContain(CANDIDATE_ACTIONS_SECTION_HEADER);
    for (const marker of Object.values(CANDIDATE_ACTION_MARKERS)) {
      expect(prompt).toContain(marker);
    }
  });

  it("adds no per-turn action instruction for a normal answer", () => {
    expect(buildInterviewContextPrompt(2, 6, "answer")).not.toContain(
      CURRENT_ACTION_SECTION_HEADER,
    );
    expect(buildInterviewContextPrompt(2, 6)).not.toContain(
      CURRENT_ACTION_SECTION_HEADER,
    );
  });

  it("tells the model to restate the same question on repeat", () => {
    const context = buildInterviewContextPrompt(2, 6, "repeat");

    expect(context).toContain(CURRENT_ACTION_SECTION_HEADER);
    expect(context).toContain("Restate the SAME question");
    expect(context).toContain("do not ask a new or additional question");
  });

  it("tells the model to acknowledge neutrally and move on after a skip", () => {
    const context = buildInterviewContextPrompt(2, 6, "skip");

    expect(context).toContain("skip your last question");
    expect(context).toContain("no feedback");
    expect(context).toContain("ask your next question");
  });
});

describe("closing feedback prompt candidate actions", () => {
  const baseParams = {
    level: "mid" as const,
    resumeSummary,
    maxTurns: 6,
    interviewLocale: "en" as const,
  };

  it("always explains skipped questions as not answered", () => {
    const prompt = buildClosingFeedbackPrompt(baseParams);

    expect(prompt).toContain(CLOSING_CANDIDATE_ACTIONS_HEADER);
    expect(prompt).toContain(CANDIDATE_ACTION_MARKERS.skip);
    expect(prompt).toContain("Skipped: <question topic>");
    expect(prompt).toContain("NOT ANSWERED");
    expect(prompt).not.toContain(CLOSING_ENDED_EARLY_HEADER);
  });

  it("describes an early end with answered vs planned questions", () => {
    const prompt = buildClosingFeedbackPrompt({
      ...baseParams,
      endedEarly: true,
      turnCount: 3,
    });

    expect(prompt).toContain(CLOSING_ENDED_EARLY_HEADER);
    expect(prompt).toContain(
      "The candidate ended the interview after 2 of 5 planned questions",
    );
    expect(prompt).toContain("Do not penalise the unasked questions");
    // Word budget follows the questions actually reached, not the plan.
    expect(prompt).toContain("This session had 2 candidate turns.");
  });

  it("asks for a short note when the candidate ended before answering anything", () => {
    const prompt = buildClosingFeedbackPrompt({
      ...baseParams,
      endedEarly: true,
      turnCount: 1,
    });

    expect(prompt).toContain("No interview question was answered");
  });
});

describe("post-session generator prompts understand action markers", () => {
  const transcript = formatInterviewTranscript([
    { role: "ai", content: "How do you scale reads?" },
    { role: "human", kind: "skip", content: "[skip]" },
  ]);

  it("weak answers: never grades a skipped question", () => {
    const prompt = buildWeakAnswersGeneratorPrompt({
      transcript,
      structuredSummary: resumeSummary,
    });

    expect(prompt).toContain(CANDIDATE_ACTION_MARKERS.skip);
    expect(prompt).toContain("Never emit an item for a skipped question");
  });

  it("review items: does not treat a skip as a wrong answer", () => {
    const prompt = buildReviewItemsGeneratorPrompt({
      transcript,
      existingItems: [],
      structuredSummary: resumeSummary,
      level: "mid",
    });

    expect(prompt).toContain(
      "A skipped question is not evidence of a wrong answer",
    );
  });

  it("topic coverage: does not extract skipped questions", () => {
    const prompt = buildTopicCoverageGeneratorPrompt({ transcript });

    expect(prompt).toContain(
      "A question the candidate skipped was not genuinely discussed",
    );
  });
});
