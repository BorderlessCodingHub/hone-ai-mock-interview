import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ReviewRepository } from "@/modules/interview/repository/review-repository";
import type { ReviewItemRecord } from "@/modules/interview/types/review-item-record";
import type {
  FlashcardReviewRecord,
  FlashcardReviewRepository,
} from "@/modules/review-items/repository/flashcard-review-repository";
import type {
  StudyRoadmapRecord,
  StudyRoadmapRepository,
} from "@/modules/review-items/repository/study-roadmap-repository";
import { NotFoundError } from "@/shared";

import {
  cardFieldsFor,
  dueCutoff,
  FlashcardsService,
  nextIntervalDays,
} from "./flashcards-service";

const NOW = new Date("2026-12-28T12:00:00.000Z");
const DAY = 24 * 60 * 60 * 1000;

function item(id: string, createdAt: string): ReviewItemRecord {
  return {
    id,
    userId: 1,
    sessionId: null,
    topic: "topic",
    angle: "angle",
    theme: null,
    description: "description",
    priority: "medium",
    status: "active",
    learnedAt: null,
    createdAt: new Date(createdAt),
    updatedAt: new Date(createdAt),
  };
}

function roadmap(
  reviewItemId: string,
  notes: Partial<StudyRoadmapRecord["notes"]>,
): StudyRoadmapRecord {
  return {
    reviewItemId,
    done: {
      watch: false,
      understand: false,
      notes: false,
      alone: false,
      practice: false,
    },
    notes: { definition: "", example: "", tradeOff: "", ...notes },
    updatedAt: NOW,
  };
}

function review(
  reviewItemId: string,
  field: FlashcardReviewRecord["field"],
  intervalDays: number,
  dueAt: Date,
): FlashcardReviewRecord {
  return { reviewItemId, field, intervalDays, dueAt, lastReviewedAt: NOW };
}

describe("nextIntervalDays", () => {
  it("climbs 1 → 3 → 7 → 14 → 30 and stays at 30 when remembered", () => {
    expect(nextIntervalDays(0, "remembered")).toBe(1);
    expect(nextIntervalDays(1, "remembered")).toBe(3);
    expect(nextIntervalDays(3, "remembered")).toBe(7);
    expect(nextIntervalDays(7, "remembered")).toBe(14);
    expect(nextIntervalDays(14, "remembered")).toBe(30);
    expect(nextIntervalDays(30, "remembered")).toBe(30);
  });

  it("goes back to 1 day when forgotten", () => {
    expect(nextIntervalDays(0, "forgot")).toBe(1);
    expect(nextIntervalDays(14, "forgot")).toBe(1);
  });
});

describe("cardFieldsFor", () => {
  it("always has the automatic card and one per non-blank note", () => {
    expect(cardFieldsFor(undefined)).toEqual(["auto"]);
    expect(
      cardFieldsFor(
        roadmap("a", { definition: "x", tradeOff: "y", example: "  " }),
      ),
    ).toEqual(["auto", "definition", "trade_off"]);
  });
});

describe("dueCutoff", () => {
  it("uses the client's end of day, never before now nor past 36 h", () => {
    expect(dueCutoff(NOW)).toEqual(NOW);
    const evening = new Date(NOW.getTime() + 10 * 60 * 60 * 1000);
    expect(dueCutoff(NOW, evening)).toEqual(evening);
    expect(dueCutoff(NOW, new Date(NOW.getTime() - DAY))).toEqual(NOW);
    expect(dueCutoff(NOW, new Date(NOW.getTime() + 5 * DAY))).toEqual(
      new Date(NOW.getTime() + 36 * 60 * 60 * 1000),
    );
  });
});

describe("FlashcardsService", () => {
  let reviewRepository: ReviewRepository;
  let studyRoadmapRepository: StudyRoadmapRepository;
  let flashcardReviewRepository: FlashcardReviewRepository;
  let service: FlashcardsService;

  beforeEach(() => {
    reviewRepository = {
      listByUserId: vi.fn().mockResolvedValue([]),
      existsByIdAndUserId: vi.fn().mockResolvedValue(true),
    } as unknown as ReviewRepository;
    studyRoadmapRepository = {
      listByUserId: vi.fn().mockResolvedValue([]),
      findByUserIdAndReviewItemId: vi.fn().mockResolvedValue(null),
    } as unknown as StudyRoadmapRepository;
    flashcardReviewRepository = {
      listByUserId: vi.fn().mockResolvedValue([]),
      findOne: vi.fn().mockResolvedValue(null),
      save: vi.fn(async (_userId, reviewItemId, field, params) => ({
        reviewItemId,
        field,
        intervalDays: params.intervalDays,
        dueAt: params.dueAt,
        lastReviewedAt: params.reviewedAt,
      })),
    } as unknown as FlashcardReviewRepository;
    service = new FlashcardsService(
      reviewRepository,
      studyRoadmapRepository,
      flashcardReviewRepository,
    );
  });

  describe("listDue", () => {
    it("is empty for a user without review items", async () => {
      await expect(service.listDue(1, { now: NOW })).resolves.toEqual({
        cards: [],
        dueCount: 0,
        totalCards: 0,
        noteCards: 0,
        nextDueAt: null,
      });
    });

    it("gives every item an automatic card and adds the note cards", async () => {
      vi.mocked(reviewRepository.listByUserId).mockResolvedValue([
        item("b", "2026-12-02T00:00:00Z"),
        item("a", "2026-12-01T00:00:00Z"),
      ]);
      vi.mocked(studyRoadmapRepository.listByUserId).mockResolvedValue([
        roadmap("a", { definition: "def", example: "ex" }),
      ]);

      const result = await service.listDue(1, { now: NOW });

      expect(result.cards.map((c) => `${c.reviewItemId}:${c.field}`)).toEqual([
        "a:auto",
        "a:definition",
        "a:example",
        "b:auto",
      ]);
      expect(result.cards[0]).toEqual({
        reviewItemId: "a",
        field: "auto",
        intervalDays: 0,
        dueAt: null,
      });
      expect(result).toMatchObject({
        dueCount: 4,
        totalCards: 4,
        noteCards: 2,
      });
    });

    it("puts overdue cards first, leaves future ones out and reports the next due date", async () => {
      vi.mocked(reviewRepository.listByUserId).mockResolvedValue([
        item("a", "2026-12-01T00:00:00Z"),
        item("b", "2026-12-02T00:00:00Z"),
        item("c", "2026-12-03T00:00:00Z"),
      ]);
      const tomorrow = new Date(NOW.getTime() + DAY);
      vi.mocked(flashcardReviewRepository.listByUserId).mockResolvedValue([
        review("a", "auto", 3, tomorrow),
        review("b", "auto", 1, new Date(NOW.getTime() - 1000)),
      ]);

      const result = await service.listDue(1, { now: NOW });

      expect(result.cards.map((c) => c.reviewItemId)).toEqual(["b", "c"]);
      expect(result.cards[0]).toMatchObject({ intervalDays: 1 });
      expect(result.nextDueAt).toBe(tomorrow.toISOString());
      expect(result).toMatchObject({ dueCount: 2, totalCards: 3 });
    });

    it("leaves new cards of a learned item out, but keeps the answered ones on schedule", async () => {
      const learned = (id: string) => ({
        ...item(id, "2026-12-01T00:00:00Z"),
        status: "learned" as const,
        learnedAt: NOW,
      });
      vi.mocked(reviewRepository.listByUserId).mockResolvedValue([
        learned("a"),
        learned("b"),
        item("c", "2026-12-02T00:00:00Z"),
      ]);
      vi.mocked(flashcardReviewRepository.listByUserId).mockResolvedValue([
        review("b", "auto", 7, new Date(NOW.getTime() - 1000)),
      ]);

      const result = await service.listDue(1, { now: NOW });

      expect(result.cards.map((c) => c.reviewItemId)).toEqual(["b", "c"]);
      expect(result.cards[0]).toMatchObject({ intervalDays: 7 });
      expect(result).toMatchObject({ dueCount: 2, totalCards: 3 });
    });

    it("counts a card due later today as due with the client's end of day", async () => {
      vi.mocked(reviewRepository.listByUserId).mockResolvedValue([
        item("a", "2026-12-01T00:00:00Z"),
      ]);
      vi.mocked(flashcardReviewRepository.listByUserId).mockResolvedValue([
        review("a", "auto", 1, new Date(NOW.getTime() + 2 * 60 * 60 * 1000)),
      ]);

      const withoutUntil = await service.listDue(1, { now: NOW });
      const withUntil = await service.listDue(1, {
        now: NOW,
        until: new Date(NOW.getTime() + 11 * 60 * 60 * 1000),
      });

      expect(withoutUntil.dueCount).toBe(0);
      expect(withUntil.dueCount).toBe(1);
    });
  });

  describe("answer", () => {
    it("schedules a new card remembered for tomorrow", async () => {
      const card = await service.answer(
        1,
        { reviewItemId: "a", field: "auto", result: "remembered" },
        NOW,
      );

      expect(card).toEqual({
        reviewItemId: "a",
        field: "auto",
        intervalDays: 1,
        dueAt: new Date(NOW.getTime() + DAY).toISOString(),
      });
    });

    it("moves a remembered card up the ladder", async () => {
      vi.mocked(flashcardReviewRepository.findOne).mockResolvedValue(
        review("a", "auto", 7, NOW),
      );

      const card = await service.answer(
        1,
        { reviewItemId: "a", field: "auto", result: "remembered" },
        NOW,
      );

      expect(card.intervalDays).toBe(14);
      expect(card.dueAt).toBe(new Date(NOW.getTime() + 14 * DAY).toISOString());
    });

    it("resets a forgotten card to tomorrow", async () => {
      vi.mocked(
        studyRoadmapRepository.findByUserIdAndReviewItemId,
      ).mockResolvedValue(roadmap("a", { tradeOff: "slower writes" }));
      vi.mocked(flashcardReviewRepository.findOne).mockResolvedValue(
        review("a", "trade_off", 30, NOW),
      );

      const card = await service.answer(
        1,
        { reviewItemId: "a", field: "trade_off", result: "forgot" },
        NOW,
      );

      expect(card.intervalDays).toBe(1);
      expect(flashcardReviewRepository.save).toHaveBeenCalledWith(
        1,
        "a",
        "trade_off",
        {
          intervalDays: 1,
          dueAt: new Date(NOW.getTime() + DAY),
          reviewedAt: NOW,
        },
      );
    });

    it("is a 404 for another user's item", async () => {
      vi.mocked(reviewRepository.existsByIdAndUserId).mockResolvedValue(false);

      await expect(
        service.answer(1, {
          reviewItemId: "a",
          field: "auto",
          result: "forgot",
        }),
      ).rejects.toBeInstanceOf(NotFoundError);
      expect(flashcardReviewRepository.save).not.toHaveBeenCalled();
    });

    it("is a 404 for a note card whose note is empty", async () => {
      vi.mocked(
        studyRoadmapRepository.findByUserIdAndReviewItemId,
      ).mockResolvedValue(roadmap("a", { definition: "only this" }));

      await expect(
        service.answer(1, {
          reviewItemId: "a",
          field: "example",
          result: "remembered",
        }),
      ).rejects.toBeInstanceOf(NotFoundError);
      expect(flashcardReviewRepository.save).not.toHaveBeenCalled();
    });
  });
});
