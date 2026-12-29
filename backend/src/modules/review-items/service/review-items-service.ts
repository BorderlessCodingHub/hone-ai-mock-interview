import type { ReviewRepository } from "@/modules/interview/repository/review-repository";
import type { WeakAnswerRepository } from "@/modules/interview/repository/weak-answer-repository";
import type { ReviewItemRecord } from "@/modules/interview/types/review-item-record";
import type { WeakAnswerRecord } from "@/modules/interview/types/weak-answer-record";
import { matchWeakAnswers } from "@/modules/review-items/linking/weak-answer-matcher";
import type { ReviewPriority } from "@/modules/interview/validations/interview-schemas";
import type { StudyRoadmapRepository } from "@/modules/review-items/repository/study-roadmap-repository";
import { toStudyRoadmapResponse } from "@/modules/review-items/service/study-roadmap-service";
import type {
  LinkedWeakAnswer,
  ReviewItemResponse,
} from "@/modules/review-items/validations/review-items-schemas";
import type { ReviewItemStatus } from "../../../../prisma/generated/client";
import { NotFoundError } from "@/shared";

const PRIORITY_RANK: Record<ReviewPriority, number> = {
  low: 0,
  medium: 1,
  high: 2,
};

type ReviewItemListStatus = "active" | "learned" | "all";

function toResponse(item: ReviewItemRecord): ReviewItemResponse {
  return {
    id: item.id,
    sessionId: item.sessionId,
    topic: item.topic,
    angle: item.angle,
    theme: item.theme,
    description: item.description,
    priority: item.priority,
    status: item.status,
    learnedAt: item.learnedAt?.toISOString() ?? null,
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
  };
}

export function toLinkedWeakAnswer(answer: WeakAnswerRecord): LinkedWeakAnswer {
  return {
    id: answer.id,
    question: answer.question,
    userAnswer: answer.userAnswer,
    evaluation: answer.evaluation,
    feedback: answer.feedback,
    topic: answer.topic,
    strongerAnswer: answer.strongerAnswer,
  };
}

/**
 * The weak answer of each item: the stored link first; items without one
 * (created before linking existed, or whose jobs raced) get a strict match
 * made here, without writing it.
 */
export function resolveWeakAnswers(
  items: ReviewItemRecord[],
  weakAnswers: WeakAnswerRecord[],
): Map<string, WeakAnswerRecord> {
  const byId = new Map(weakAnswers.map((answer) => [answer.id, answer]));
  const resolved = new Map<string, WeakAnswerRecord>();
  const unlinked: ReviewItemRecord[] = [];
  for (const item of items) {
    const linked = item.weakAnswerId ? byId.get(item.weakAnswerId) : undefined;
    if (linked) resolved.set(item.id, linked);
    else unlinked.push(item);
  }
  for (const [itemId, answer] of matchWeakAnswers(
    unlinked,
    weakAnswers,
    items,
  )) {
    resolved.set(itemId, answer);
  }
  return resolved;
}

function compareReviewItems(a: ReviewItemRecord, b: ReviewItemRecord): number {
  const priorityDiff = PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority];

  if (priorityDiff !== 0) {
    return priorityDiff;
  }

  return b.updatedAt.getTime() - a.updatedAt.getTime();
}

function compareLearnedReviewItems(
  a: ReviewItemRecord,
  b: ReviewItemRecord,
): number {
  const aLearnedAt = a.learnedAt?.getTime() ?? a.updatedAt.getTime();
  const bLearnedAt = b.learnedAt?.getTime() ?? b.updatedAt.getTime();

  return bLearnedAt - aLearnedAt;
}

function filterByStatus(
  items: ReviewItemRecord[],
  status: ReviewItemListStatus,
): ReviewItemRecord[] {
  if (status === "all") {
    return items;
  }

  return items.filter((item) => item.status === status);
}

function sortReviewItems(
  items: ReviewItemRecord[],
  status: ReviewItemListStatus,
): ReviewItemRecord[] {
  const comparator =
    status === "learned" ? compareLearnedReviewItems : compareReviewItems;

  return [...items].sort(comparator);
}

export class ReviewItemsService {
  constructor(
    private readonly reviewRepository: ReviewRepository,
    private readonly studyRoadmapRepository: StudyRoadmapRepository,
    private readonly weakAnswerRepository?: Pick<
      WeakAnswerRepository,
      "listByUserId"
    >,
  ) {}

  /**
   * The items with their study roadmap and the weak answer they came from:
   * three queries, whatever the count.
   */
  async listForUser(
    userId: number,
    status: ReviewItemListStatus = "active",
  ): Promise<ReviewItemResponse[]> {
    const [items, roadmaps, weakAnswers] = await Promise.all([
      this.reviewRepository.listByUserId(userId),
      this.studyRoadmapRepository.listByUserId(userId),
      this.weakAnswerRepository?.listByUserId(userId) ?? Promise.resolve([]),
    ]);
    const weakAnswerByItemId = resolveWeakAnswers(items, weakAnswers);
    const roadmapByItemId = new Map(
      roadmaps.map((roadmap) => [roadmap.reviewItemId, roadmap]),
    );
    return sortReviewItems(filterByStatus(items, status), status).map(
      (item) => {
        const roadmap = roadmapByItemId.get(item.id);
        const weakAnswer = weakAnswerByItemId.get(item.id);
        return {
          ...toResponse(item),
          roadmap: roadmap ? toStudyRoadmapResponse(roadmap) : null,
          weakAnswer: weakAnswer ? toLinkedWeakAnswer(weakAnswer) : null,
        };
      },
    );
  }

  async updateStatus(
    userId: number,
    id: string,
    status: ReviewItemStatus,
  ): Promise<ReviewItemResponse> {
    const learnedAt = status === "learned" ? new Date() : null;
    const updated = await this.reviewRepository.updateByIdAndUserId(
      id,
      userId,
      { status, learnedAt },
    );

    if (!updated) {
      throw new NotFoundError("Review item not found");
    }

    return toResponse(updated);
  }

  async deleteForUser(userId: number, id: string): Promise<void> {
    const deleted = await this.reviewRepository.deleteByIdAndUserId(id, userId);

    if (!deleted) {
      throw new NotFoundError("Review item not found");
    }
  }
}
