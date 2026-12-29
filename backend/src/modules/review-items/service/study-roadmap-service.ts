import type { ReviewRepository } from "@/modules/interview/repository/review-repository";
import type {
  StudyRoadmapRecord,
  StudyRoadmapRepository,
} from "@/modules/review-items/repository/study-roadmap-repository";
import type {
  StudyRoadmapInput,
  StudyRoadmapResponse,
} from "@/modules/review-items/validations/study-roadmap-schemas";
import { NotFoundError } from "@/shared";

export function toStudyRoadmapResponse(
  record: StudyRoadmapRecord,
): StudyRoadmapResponse {
  return {
    done: { ...record.done },
    notes: { ...record.notes },
    argument: { ...record.argument },
    updatedAt: record.updatedAt.toISOString(),
  };
}

function isForeignKeyViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    (err as { code?: unknown }).code === "P2003"
  );
}

/**
 * The study roadmap (step flags and notes) of the user's own review items.
 * An item that does not exist or belongs to someone else is a 404.
 */
export class StudyRoadmapService {
  constructor(
    private readonly reviewRepository: ReviewRepository,
    private readonly studyRoadmapRepository: StudyRoadmapRepository,
  ) {}

  async getForItem(
    userId: number,
    reviewItemId: string,
  ): Promise<StudyRoadmapResponse | null> {
    await this.assertOwnsItem(userId, reviewItemId);
    const record =
      await this.studyRoadmapRepository.findByUserIdAndReviewItemId(
        userId,
        reviewItemId,
      );
    return record ? toStudyRoadmapResponse(record) : null;
  }

  async saveForItem(
    userId: number,
    reviewItemId: string,
    input: StudyRoadmapInput,
  ): Promise<StudyRoadmapResponse> {
    await this.assertOwnsItem(userId, reviewItemId);
    try {
      const record = await this.studyRoadmapRepository.upsert(
        userId,
        reviewItemId,
        input,
      );
      return toStudyRoadmapResponse(record);
    } catch (err) {
      // The item was deleted between the check and the write.
      if (isForeignKeyViolation(err)) {
        throw new NotFoundError("Review item not found");
      }
      throw err;
    }
  }

  private async assertOwnsItem(
    userId: number,
    reviewItemId: string,
  ): Promise<void> {
    const owns = await this.reviewRepository.existsByIdAndUserId(
      reviewItemId,
      userId,
    );
    if (!owns) {
      throw new NotFoundError("Review item not found");
    }
  }
}
