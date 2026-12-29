import { describe, expect, it, vi } from "vitest";

import { NotFoundError } from "@/shared";

import { TopicLoopService } from "./topic-loop-service";

describe("TopicLoopService", () => {
  it("returns the latest practice with only answered turns and the flashcard flag", async () => {
    const service = new TopicLoopService(
      { existsByIdAndUserId: vi.fn().mockResolvedValue(true) },
      {
        findLatestPractice: vi.fn().mockResolvedValue({
          reviewSessionId: "3f1c1a9e-1f7a-4c0e-9a51-6f3f0c1d2b3a",
          sessionStatus: "pending_review",
          skipped: false,
          turns: [
            { question: "Q1", answer: "A direct answer.", kind: "answer" },
            { question: "Q2", answer: "[skip]", kind: "skip" },
            { question: "Q3", answer: "Older turn without kind" },
          ],
          wentWell: ["Clear definition."],
          workOn: [],
          suggestedStatus: "learned",
          createdAt: new Date("2026-12-20T10:00:00.000Z"),
        }),
        hasFlashcardReview: vi.fn().mockResolvedValue(true),
      },
    );

    await expect(service.getForItem(1, "item")).resolves.toEqual({
      practice: {
        reviewSessionId: "3f1c1a9e-1f7a-4c0e-9a51-6f3f0c1d2b3a",
        sessionStatus: "pending_review",
        skipped: false,
        turns: [
          { question: "Q1", answer: "A direct answer." },
          { question: "Q3", answer: "Older turn without kind" },
        ],
        wentWell: ["Clear definition."],
        workOn: [],
        suggestedStatus: "learned",
        createdAt: "2026-12-20T10:00:00.000Z",
      },
      flashcardsReviewed: true,
    });
  });

  it("is null without a practice yet", async () => {
    const service = new TopicLoopService(
      { existsByIdAndUserId: vi.fn().mockResolvedValue(true) },
      {
        findLatestPractice: vi.fn().mockResolvedValue(null),
        hasFlashcardReview: vi.fn().mockResolvedValue(false),
      },
    );
    await expect(service.getForItem(1, "item")).resolves.toEqual({
      practice: null,
      flashcardsReviewed: false,
    });
  });

  it("is a 404 for someone else's item", async () => {
    const service = new TopicLoopService(
      { existsByIdAndUserId: vi.fn().mockResolvedValue(false) },
      { findLatestPractice: vi.fn(), hasFlashcardReview: vi.fn() },
    );
    await expect(service.getForItem(1, "item")).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});
