import type { createReviewItemsGeneratorNode } from "@/infrastructure/ai/langgraph/nodes/review-items-generator-node";
import { buildReviewItemRelevanceQueries } from "@/infrastructure/ai/langgraph/review-items-relevance-queries";
import type {
  IReviewItemsGenerator,
  ReviewItemsGeneratorOptions,
  ReviewItemsGeneratorParams,
} from "@/modules/interview/protocols/review-items-generator";
import type { ReviewRepository } from "@/modules/interview/repository/review-repository";

/**
 * Most existing review items sent to the generator prompt. A user with this
 * many items or fewer has all of them sent.
 */
export const EXISTING_REVIEW_ITEMS_PROMPT_LIMIT = 40;

/**
 * Open items always sent (highest priority first, then most recently
 * updated), whatever their relevance to the interview.
 */
export const PINNED_REVIEW_ITEMS_PROMPT_LIMIT = 10;

export class ReviewItemsGeneratorAdapter implements IReviewItemsGenerator {
  constructor(
    private readonly generateItems: ReturnType<
      typeof createReviewItemsGeneratorNode
    >,
    private readonly reviewRepository: ReviewRepository,
  ) {}

  async generate(
    params: ReviewItemsGeneratorParams,
    options?: ReviewItemsGeneratorOptions,
  ) {
    const existingItems =
      await this.reviewRepository.listRelevantForGeneration(params.userId, {
        queries: buildReviewItemRelevanceQueries({
          transcript: params.transcript,
          jobDescription: params.jobDescription,
        }),
        limit: EXISTING_REVIEW_ITEMS_PROMPT_LIMIT,
        pinnedLimit: PINNED_REVIEW_ITEMS_PROMPT_LIMIT,
      });

    return this.generateItems(
      {
        transcript: params.transcript,
        structuredSummary: params.structuredSummary,
        interviewLocale: params.interviewLocale,
        level: params.level,
        jobDescription: params.jobDescription,
        existingItems: existingItems.map((item) => ({
          topic: item.topic,
          angle: item.angle,
          description: item.description,
          priority: item.priority,
        })),
      },
      options?.callbacks ? { callbacks: options.callbacks } : undefined,
    );
  }
}
