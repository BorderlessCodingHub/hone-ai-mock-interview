import { describe, expect, it } from "vitest";

import {
  answerFlashcardSchema,
  listFlashcardsQuerySchema,
} from "./flashcard-schemas";

describe("answerFlashcardSchema", () => {
  it("accepts every card field with either result", () => {
    for (const field of ["auto", "definition", "example", "trade_off"]) {
      for (const result of ["remembered", "forgot"]) {
        expect(
          answerFlashcardSchema.safeParse({
            reviewItemId: "rv-1",
            field,
            result,
          }).success,
        ).toBe(true);
      }
    }
  });

  it("rejects an unknown field or result", () => {
    expect(
      answerFlashcardSchema.safeParse({
        reviewItemId: "rv-1",
        field: "tradeOff",
        result: "remembered",
      }).success,
    ).toBe(false);
    expect(
      answerFlashcardSchema.safeParse({
        reviewItemId: "rv-1",
        field: "auto",
        result: "easy",
      }).success,
    ).toBe(false);
  });
});

describe("listFlashcardsQuerySchema", () => {
  it("accepts a local end of day with an offset, or nothing", () => {
    expect(
      listFlashcardsQuerySchema.safeParse({
        until: "2026-12-28T23:59:59-03:00",
      }).success,
    ).toBe(true);
    expect(listFlashcardsQuerySchema.safeParse({}).success).toBe(true);
    expect(
      listFlashcardsQuerySchema.safeParse({ until: "tonight" }).success,
    ).toBe(false);
  });
});
