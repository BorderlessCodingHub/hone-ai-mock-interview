import { describe, expect, it } from "vitest";

import {
  MAX_RELEVANCE_QUERIES,
  MAX_RELEVANCE_QUERY_CHARS,
  buildReviewItemRelevanceQueries,
} from "@/infrastructure/ai/langgraph/review-items-relevance-queries";
import { formatInterviewTranscript } from "@/modules/interview/constants/candidate-actions";

describe("buildReviewItemRelevanceQueries", () => {
  it("turns each interview turn into a phrase, keeping multi-line turns whole", () => {
    const transcript = formatInterviewTranscript([
      { role: "ai", content: "How would you cache this endpoint?" },
      {
        role: "human",
        content: "I'd use Redis.\nThen invalidate on writes.",
      },
    ]);

    expect(buildReviewItemRelevanceQueries({ transcript })).toEqual([
      "How would you cache this endpoint?",
      "I'd use Redis.\nThen invalidate on writes.",
    ]);
  });

  it("drops UI action markers, empty turns and the ended-early note", () => {
    const transcript = formatInterviewTranscript(
      [
        { role: "ai", content: "Explain database indexes." },
        { role: "human", kind: "repeat", content: "[repeat]" },
        { role: "ai", content: "Explain database indexes." },
        { role: "human", kind: "skip", content: "[skip]" },
        { role: "human", content: "   " },
        { role: "human", kind: "end", content: "[end]" },
      ],
      { endedEarly: true, turnCount: 3, maxTurns: 6 },
    );

    expect(buildReviewItemRelevanceQueries({ transcript })).toEqual([
      "Explain database indexes.",
      "Explain database indexes.",
    ]);
  });

  it("adds the job description after the turns", () => {
    expect(
      buildReviewItemRelevanceQueries({
        transcript: "ai: Tell me about Kafka.",
        jobDescription: "  Senior backend engineer  ",
      }),
    ).toEqual(["Tell me about Kafka.", "Senior backend engineer"]);
  });

  it("returns no phrases for an empty interview without a job description", () => {
    expect(
      buildReviewItemRelevanceQueries({ transcript: "", jobDescription: null }),
    ).toEqual([]);
  });

  it("cuts long phrases and caps their number, always keeping the job description", () => {
    const transcript = Array.from(
      { length: MAX_RELEVANCE_QUERIES + 5 },
      (_, index) => `ai: question ${index} ${"x".repeat(MAX_RELEVANCE_QUERY_CHARS)}`,
    ).join("\n");

    const queries = buildReviewItemRelevanceQueries({
      transcript,
      jobDescription: "Platform engineer",
    });

    expect(queries).toHaveLength(MAX_RELEVANCE_QUERIES);
    expect(queries.at(-1)).toBe("Platform engineer");
    expect(queries[0]).toHaveLength(MAX_RELEVANCE_QUERY_CHARS);
    expect(queries[0]?.startsWith("question 0 ")).toBe(true);
  });
});
