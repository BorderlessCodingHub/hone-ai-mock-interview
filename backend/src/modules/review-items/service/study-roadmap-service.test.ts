import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ReviewRepository } from "@/modules/interview/repository/review-repository";
import type {
  StudyRoadmapRecord,
  StudyRoadmapRepository,
} from "@/modules/review-items/repository/study-roadmap-repository";
import type { StudyRoadmapInput } from "@/modules/review-items/validations/study-roadmap-schemas";
import { NotFoundError } from "@/shared";

import { StudyRoadmapService } from "./study-roadmap-service";

const input: StudyRoadmapInput = {
  done: {
    watch: true,
    understand: false,
    notes: true,
    alone: false,
    practice: false,
  },
  notes: {
    definition: "An index speeds up reads by keeping a sorted copy.",
    example: "",
    tradeOff: "Slower writes.",
  },
  argument: {
    direct: "Use an index when reads dominate.",
    evidence: "",
    tradeOff: "",
    whenNot: "",
  },
};

const record: StudyRoadmapRecord = {
  reviewItemId: "item-1",
  ...input,
  argument: input.argument!,
  updatedAt: new Date("2026-03-04T05:06:07.000Z"),
};

describe("StudyRoadmapService", () => {
  let reviewRepository: ReviewRepository;
  let studyRoadmapRepository: StudyRoadmapRepository;
  let service: StudyRoadmapService;

  beforeEach(() => {
    reviewRepository = {
      existsByIdAndUserId: vi.fn().mockResolvedValue(true),
    } as unknown as ReviewRepository;
    studyRoadmapRepository = {
      findByUserIdAndReviewItemId: vi.fn(),
      upsert: vi.fn(),
    } as unknown as StudyRoadmapRepository;
    service = new StudyRoadmapService(reviewRepository, studyRoadmapRepository);
  });

  describe("getForItem", () => {
    it("returns the saved roadmap with an ISO updatedAt", async () => {
      vi.mocked(
        studyRoadmapRepository.findByUserIdAndReviewItemId,
      ).mockResolvedValue(record);

      const result = await service.getForItem(7, "item-1");

      expect(reviewRepository.existsByIdAndUserId).toHaveBeenCalledWith(
        "item-1",
        7,
      );
      expect(
        studyRoadmapRepository.findByUserIdAndReviewItemId,
      ).toHaveBeenCalledWith(7, "item-1");
      expect(result).toEqual({
        ...input,
        updatedAt: "2026-03-04T05:06:07.000Z",
      });
    });

    it("returns null when the user saved nothing for the item yet", async () => {
      vi.mocked(
        studyRoadmapRepository.findByUserIdAndReviewItemId,
      ).mockResolvedValue(null);

      await expect(service.getForItem(7, "item-1")).resolves.toBeNull();
    });

    it("throws NotFoundError for an item the user does not own", async () => {
      vi.mocked(reviewRepository.existsByIdAndUserId).mockResolvedValue(false);

      await expect(service.getForItem(7, "item-1")).rejects.toBeInstanceOf(
        NotFoundError,
      );
      expect(
        studyRoadmapRepository.findByUserIdAndReviewItemId,
      ).not.toHaveBeenCalled();
    });
  });

  describe("saveForItem", () => {
    it("upserts the roadmap and returns it", async () => {
      vi.mocked(studyRoadmapRepository.upsert).mockResolvedValue(record);

      const result = await service.saveForItem(7, "item-1", input);

      expect(studyRoadmapRepository.upsert).toHaveBeenCalledWith(
        7,
        "item-1",
        input,
      );
      expect(result.updatedAt).toBe("2026-03-04T05:06:07.000Z");
      expect(result.notes).toEqual(input.notes);
    });

    it("throws NotFoundError without writing for another user's item", async () => {
      vi.mocked(reviewRepository.existsByIdAndUserId).mockResolvedValue(false);

      await expect(
        service.saveForItem(7, "item-1", input),
      ).rejects.toBeInstanceOf(NotFoundError);
      expect(studyRoadmapRepository.upsert).not.toHaveBeenCalled();
    });

    it("throws NotFoundError when the item is deleted during the write", async () => {
      vi.mocked(studyRoadmapRepository.upsert).mockRejectedValue(
        Object.assign(new Error("Foreign key constraint violated"), {
          code: "P2003",
        }),
      );

      await expect(
        service.saveForItem(7, "item-1", input),
      ).rejects.toBeInstanceOf(NotFoundError);
    });

    it("rethrows other errors", async () => {
      vi.mocked(studyRoadmapRepository.upsert).mockRejectedValue(
        new Error("connection lost"),
      );

      await expect(service.saveForItem(7, "item-1", input)).rejects.toThrow(
        "connection lost",
      );
    });
  });
});
