import { describe, expect, it } from "vitest";

import {
  matchWeakAnswers,
  normalizeForMatch,
  questionSimilarity,
} from "./weak-answer-matcher";

const answer = (id: string, question: string, topic: string, sessionId = "s1") => ({
  id,
  sessionId,
  question,
  topic,
});
const item = (
  id: string,
  topic: string,
  sourceQuestion: string | null = null,
  sessionId: string | null = "s1",
) => ({ id, topic, sourceQuestion, sessionId });

describe("normalizeForMatch / questionSimilarity", () => {
  it("ignores case, accents and punctuation", () => {
    expect(normalizeForMatch("  Como você INVALIDA o cache? ")).toBe(
      "como voce invalida o cache",
    );
    expect(
      questionSimilarity("Como você invalida o cache?", "como voce invalida o cache"),
    ).toBe(1);
  });

  it("accepts a near-identical long question but not a short or different one", () => {
    expect(
      questionSimilarity(
        "How would you invalidate the cache after a write to the database?",
        "How would you invalidate the cache after a write to the database",
      ),
    ).toBe(1);
    expect(
      questionSimilarity(
        "How would you invalidate the cache after a write to the database?",
        "How would you invalidate the cache after every write to a database?",
      ),
    ).toBeGreaterThanOrEqual(0.8);
    expect(questionSimilarity("Why Redis?", "Why Postgres?")).toBe(0);
    expect(
      questionSimilarity(
        "How do you design an idempotent payment API?",
        "How do you scale a read-heavy API with caching?",
      ),
    ).toBeLessThan(0.85);
  });
});

describe("matchWeakAnswers", () => {
  it("links by the recorded question within the same interview", () => {
    const result = matchWeakAnswers(
      [item("i1", "caching", "How do you invalidate a cache?")],
      [
        answer("w1", "How do you invalidate a cache?", "something else"),
        answer("w2", "How do you invalidate a cache?", "caching", "s2"),
      ],
    );
    expect(result.get("i1")?.id).toBe("w1");
  });

  it("does not fall back to the topic when the recorded question matches nothing", () => {
    const result = matchWeakAnswers(
      [item("i1", "caching", "Tell me about your last project.")],
      [answer("w1", "How do you invalidate a cache?", "caching")],
    );
    expect(result.size).toBe(0);
  });

  it("refuses a tie between two equally close questions", () => {
    const result = matchWeakAnswers(
      [item("i1", "caching", "How do you invalidate a cache?")],
      [
        answer("w1", "How do you invalidate a cache?", "caching"),
        answer("w2", "How do you invalidate a cache", "caching"),
      ],
    );
    expect(result.size).toBe(0);
  });

  it("links an older item by topic only when the label is unique on both sides", () => {
    const answers = [
      answer("w1", "Q1", "Caching"),
      answer("w2", "Q2", "testing"),
      answer("w3", "Q3", "testing"),
    ];
    const items = [
      item("unique", "caching"),
      item("two-answers", "testing"),
      item("dup-a", "databases"),
      item("dup-b", "databases"),
    ];
    const result = matchWeakAnswers(items, [
      ...answers,
      answer("w4", "Q4", "databases"),
    ]);
    expect(result.get("unique")?.id).toBe("w1");
    expect(result.has("two-answers")).toBe(false);
    expect(result.has("dup-a")).toBe(false);
    expect(result.has("dup-b")).toBe(false);
  });

  it("skips items without an interview", () => {
    const result = matchWeakAnswers(
      [item("i1", "caching", null, null)],
      [answer("w1", "Q", "caching")],
    );
    expect(result.size).toBe(0);
  });
});
