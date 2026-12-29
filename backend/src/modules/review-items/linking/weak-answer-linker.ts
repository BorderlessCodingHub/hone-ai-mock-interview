import type { ReviewRepository } from "@/modules/interview/repository/review-repository";
import type { WeakAnswerRepository } from "@/modules/interview/repository/weak-answer-repository";
import { logger } from "@/shared";

import { matchWeakAnswers } from "./weak-answer-matcher";

export interface IWeakAnswerLinker {
  /** Links the interview's unlinked review items to its weak answers. */
  linkSession(userId: number, sessionId: string): Promise<void>;
}

/**
 * Persists the review item → weak answer link of one interview. The review
 * items and the weak answers are written by two jobs that run in parallel,
 * so both call this after saving: whichever finishes last sees both sides.
 * Idempotent (only unlinked items are touched) and never throws, so a
 * linking problem never fails the job that called it.
 */
export class WeakAnswerLinker implements IWeakAnswerLinker {
  constructor(
    private readonly reviewRepository: Pick<
      ReviewRepository,
      | "listUnlinkedByUserIdAndSessionId"
      | "listByUserIdAndSessionId"
      | "linkWeakAnswer"
    >,
    private readonly weakAnswerRepository: Pick<
      WeakAnswerRepository,
      "listByUserIdAndSessionId"
    >,
  ) {}

  async linkSession(userId: number, sessionId: string): Promise<void> {
    try {
      const unlinked =
        await this.reviewRepository.listUnlinkedByUserIdAndSessionId(
          userId,
          sessionId,
        );
      if (unlinked.length === 0) return;

      const weakAnswers =
        await this.weakAnswerRepository.listByUserIdAndSessionId(
          userId,
          sessionId,
        );
      if (weakAnswers.length === 0) return;

      const allItems = await this.reviewRepository.listByUserIdAndSessionId(
        userId,
        sessionId,
      );
      const matches = matchWeakAnswers(unlinked, weakAnswers, allItems);
      for (const [itemId, answer] of matches) {
        await this.reviewRepository.linkWeakAnswer(itemId, userId, answer.id);
      }
    } catch (error) {
      logger.warn("Linking review items to weak answers failed", {
        sessionId,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
}
