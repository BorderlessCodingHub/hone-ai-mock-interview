import type { ReviewRepository } from "@/modules/interview/repository/review-repository";
import type {
  LatestPracticeRecord,
  TopicLoopRepository,
} from "@/modules/review-items/repository/topic-loop-repository";
import type {
  TopicLoopResponse,
  TopicPractice,
} from "@/modules/review-items/validations/topic-loop-schemas";
import { answeredTurns } from "@/modules/review-sessions/utils/review-session-turns";
import { NotFoundError } from "@/shared";

export function toTopicPractice(record: LatestPracticeRecord): TopicPractice {
  return {
    reviewSessionId: record.reviewSessionId,
    sessionStatus: record.sessionStatus,
    skipped: record.skipped,
    turns: answeredTurns(record.turns).map(({ question, answer }) => ({
      question,
      answer,
    })),
    wentWell: record.wentWell,
    workOn: record.workOn,
    suggestedStatus: record.suggestedStatus,
    createdAt: record.createdAt.toISOString(),
  };
}

/**
 * What the topic page needs beyond the item itself: the latest focused
 * practice (from the review sessions, no new AI call) and whether the
 * topic's flashcards were reviewed. Someone else's item is a 404.
 */
export class TopicLoopService {
  constructor(
    private readonly reviewRepository: Pick<
      ReviewRepository,
      "existsByIdAndUserId"
    >,
    private readonly topicLoopRepository: Pick<
      TopicLoopRepository,
      "findLatestPractice" | "hasFlashcardReview"
    >,
  ) {}

  async getForItem(
    userId: number,
    reviewItemId: string,
  ): Promise<TopicLoopResponse> {
    const owns = await this.reviewRepository.existsByIdAndUserId(
      reviewItemId,
      userId,
    );
    if (!owns) throw new NotFoundError("Review item not found");

    const [practice, flashcardsReviewed] = await Promise.all([
      this.topicLoopRepository.findLatestPractice(userId, reviewItemId),
      this.topicLoopRepository.hasFlashcardReview(userId, reviewItemId),
    ]);
    return {
      practice: practice ? toTopicPractice(practice) : null,
      flashcardsReviewed,
    };
  }
}
