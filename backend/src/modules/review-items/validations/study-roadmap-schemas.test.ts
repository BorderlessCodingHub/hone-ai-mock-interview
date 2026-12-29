import { describe, expect, it } from "vitest";

import {
  MAX_STUDY_NOTE_LENGTH,
  putStudyRoadmapSchema,
} from "./study-roadmap-schemas";

const valid = {
  done: {
    watch: true,
    understand: false,
    notes: false,
    alone: false,
    practice: true,
  },
  notes: {
    definition: "A queue decouples producers.",
    example: "",
    tradeOff: "",
  },
};

describe("putStudyRoadmapSchema", () => {
  it("accepts a full roadmap", () => {
    expect(putStudyRoadmapSchema.safeParse(valid).success).toBe(true);
  });

  it("accepts a note at the maximum length", () => {
    const result = putStudyRoadmapSchema.safeParse({
      ...valid,
      notes: { ...valid.notes, example: "a".repeat(MAX_STUDY_NOTE_LENGTH) },
    });
    expect(result.success).toBe(true);
  });

  it("rejects a note over 2000 characters", () => {
    const result = putStudyRoadmapSchema.safeParse({
      ...valid,
      notes: { ...valid.notes, tradeOff: "a".repeat(2_001) },
    });
    expect(result.success).toBe(false);
  });

  it("rejects a missing step flag", () => {
    const { practice: _practice, ...done } = valid.done;
    expect(putStudyRoadmapSchema.safeParse({ ...valid, done }).success).toBe(
      false,
    );
  });

  it("rejects a non-boolean step flag", () => {
    expect(
      putStudyRoadmapSchema.safeParse({
        ...valid,
        done: { ...valid.done, watch: "yes" },
      }).success,
    ).toBe(false);
  });

  it("drops unknown fields", () => {
    const result = putStudyRoadmapSchema.parse({
      ...valid,
      userId: 99,
      notes: { ...valid.notes, extra: "x" },
    });
    expect(result).toEqual(valid);
  });
});

describe("putStudyRoadmapSchema argument", () => {
  const argument = {
    direct: "Use a queue when the producer must not wait.",
    evidence: "",
    tradeOff: "Harder to debug.",
    whenNot: "",
  };

  it("accepts the four argument fields", () => {
    expect(putStudyRoadmapSchema.parse({ ...valid, argument })).toEqual({
      ...valid,
      argument,
    });
  });

  it("leaves the argument out for older clients that do not send it", () => {
    expect(putStudyRoadmapSchema.parse(valid).argument).toBeUndefined();
  });

  it("rejects an argument field over 2000 characters", () => {
    const result = putStudyRoadmapSchema.safeParse({
      ...valid,
      argument: { ...argument, whenNot: "x".repeat(MAX_STUDY_NOTE_LENGTH + 1) },
    });
    expect(result.success).toBe(false);
  });
});
