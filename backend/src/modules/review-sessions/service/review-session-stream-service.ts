import type { Response } from "express";

import { env } from "@/config/env";
import { createUsageCaptureCallback } from "@/modules/token-usage/callbacks/token-usage-callback";
import type { TokenUsageService } from "@/modules/token-usage/service/token-usage-service";
import type { LlmUsage } from "@/modules/token-usage/types/llm-usage";
import type { IReviewSessionEvaluator } from "@/modules/review-sessions/protocols/review-session-evaluator";
import type { IReviewSessionQuestionGenerator } from "@/modules/review-sessions/protocols/review-session-question-generator";
import type { ReviewSessionRepository } from "@/modules/review-sessions/repository/review-session-repository";
import type {
  ReviewSessionItemRecord,
  ReviewSessionRecord,
} from "@/modules/review-sessions/types/review-session-record";
import type { ReviewSessionEvaluationOutput } from "@/modules/review-sessions/validations/review-session-schemas";
import {
  BadRequestError,
  ConflictError,
  acquireTurnLockOrThrow,
  logStreamError,
  logger,
  NotFoundError,
  toStreamErrorPayload,
  turnLockKeys,
  type ITurnLock,
  type InterviewLocale,
} from "@/shared";
import { startHeartbeat, writeDone, writeEvent } from "@/shared/utils/sse";

const SSE_HEADERS = {
  "Content-Type": "text/event-stream",
  "Cache-Control": "no-cache",
  Connection: "keep-alive",
} as const;

type ReviewSessionStreamReportItem = {
  reviewSessionItemId: string;
  reviewItemId: string | null;
  topic: string;
  angle: string;
  currentPriority: string;
  suggestedStatus: string | null;
  suggestedPriority: string | null;
  wentWell: string[];
  workOn: string[];
};

function findCurrentItem(
  items: ReviewSessionItemRecord[],
  questionCount: number,
): ReviewSessionItemRecord | undefined {
  return items.find((item) => item.turns.length < questionCount);
}

function toReportItem(item: ReviewSessionItemRecord): ReviewSessionStreamReportItem {
  return {
    reviewSessionItemId: item.id,
    reviewItemId: item.reviewItemId,
    topic: item.topic,
    angle: item.angle,
    currentPriority: item.currentPriority,
    suggestedStatus: item.suggestedStatus,
    suggestedPriority: item.suggestedPriority,
    wentWell: item.wentWell ?? [],
    workOn: item.workOn ?? [],
  };
}

type ReviewSessionStreamBody = {
  answer?: string;
  interviewLocale: InterviewLocale;
};

export class ReviewSessionStreamService {
  /**
   * Evaluations started in the background, by session and then by item. An
   * item leaves the map once its evaluation settles (saved or failed), so the
   * map only holds work still running in this process.
   */
  private readonly backgroundEvaluations = new Map<
    string,
    Map<string, Promise<void>>
  >();

  constructor(
    private readonly reviewSessionRepository: ReviewSessionRepository,
    private readonly questionGenerator: IReviewSessionQuestionGenerator,
    private readonly evaluator: IReviewSessionEvaluator,
    private readonly tokenUsageService: TokenUsageService,
    private readonly turnLock: ITurnLock,
  ) {}

  /**
   * One study turn over SSE. Like interview turns, the turns of a review
   * session never overlap: a second request while one is running fails with
   * 409 turn_in_progress before anything is saved.
   */
  async streamTurn(
    userId: number,
    sessionId: string,
    body: ReviewSessionStreamBody,
    res: Response,
  ): Promise<void> {
    // Taken before the session is read so the answer lands on the question
    // the previous turn left pending.
    const lock = await acquireTurnLockOrThrow(
      this.turnLock,
      turnLockKeys.reviewSession(sessionId),
      "A reply is already in progress for this study session",
    );

    try {
      await this.runTurn(userId, sessionId, body, res);
    } finally {
      await lock.release();
    }
  }

  private async runTurn(
    userId: number,
    sessionId: string,
    body: ReviewSessionStreamBody,
    res: Response,
  ): Promise<void> {
    const { answer, interviewLocale } = body;
    const questionCount = env.REVIEW_SESSION_QUESTION_COUNT;

    let session = await this.reviewSessionRepository.findByIdAndUserId(
      sessionId,
      userId,
    );

    if (!session) {
      throw new NotFoundError("Review session not found");
    }

    if (
      session.status === "pending_review" ||
      session.status === "completed"
    ) {
      throw new ConflictError("Review session is not accepting answers");
    }

    // Checked before anything is persisted, so a quota error never leaves a
    // saved answer without a follow-up question.
    await this.tokenUsageService.assertWithinLimit(userId);

    // A call without an answer starts or resumes the session: it replays the
    // pending question, generates a missing one (a previous stream failed or
    // was cut off) or re-runs an evaluation that never finished.
    let answeredItemId: string | undefined;
    if (answer) {
      const currentItem = findCurrentItem(session.items, questionCount);
      if (!currentItem?.pendingQuestion) {
        throw new BadRequestError("No pending question to answer");
      }
      answeredItemId = currentItem.id;

      await this.reviewSessionRepository.appendTurn(currentItem.id, {
        question: currentItem.pendingQuestion,
        answer,
      });

      session = {
        ...session,
        items: session.items.map((item) =>
          item.id === currentItem.id
            ? {
                ...item,
                turns: [
                  ...item.turns,
                  { question: currentItem.pendingQuestion!, answer },
                ],
                pendingQuestion: null,
              }
            : item,
        ),
      };
    }

    const allItemsComplete = session.items.every(
      (item) => item.turns.length >= questionCount,
    );

    // The answer finished an item but not the session: evaluate that item
    // now, without holding up the next question. The last item is evaluated
    // by the end-of-session run below.
    if (answeredItemId && !allItemsComplete) {
      const answeredItem = session.items.find(
        (item) => item.id === answeredItemId,
      );
      if (
        answeredItem &&
        answeredItem.turns.length >= questionCount &&
        answeredItem.suggestedStatus === null
      ) {
        this.startBackgroundEvaluation(
          userId,
          sessionId,
          answeredItem,
          interviewLocale,
        );
      }
    }

    res.writeHead(200, SSE_HEADERS);
    res.flushHeaders();
    // Keeps the stream alive while the model thinks or evaluates.
    const stopHeartbeat = startHeartbeat(res);

    let aborted = false;

    const onClose = (): void => {
      aborted = true;
      stopHeartbeat();
    };

    res.on("close", onClose);

    const logAborted = (): void => {
      logStreamError({
        flow: "review-session",
        userId,
        sessionId,
        err: "Client disconnected during stream",
        aborted: true,
      });
    };

    const closeWithError = (err: unknown): void => {
      logStreamError({ flow: "review-session", userId, sessionId, err });

      if (res.writableEnded) {
        return;
      }

      // User-facing copy only; the raw error was logged above.
      writeEvent(res, "error", toStreamErrorPayload(err));
      writeDone(res);
      res.end();
    };

    try {
      if (allItemsComplete) {
        await this.runEvaluation(
          userId,
          sessionId,
          session,
          interviewLocale,
          res,
          () => aborted,
        );
        if (aborted) {
          logAborted();
          return;
        }
        return;
      }

      const currentItem = findCurrentItem(session.items, questionCount);
      if (!currentItem) {
        closeWithError(new Error("No review session item is ready for a question"));
        return;
      }

      const itemIndex = session.items.findIndex(
        (item) => item.id === currentItem.id,
      );
      const writeProgressMeta = (): void => {
        writeEvent(res, "meta", {
          reviewSessionItemId: currentItem.id,
          itemIndex,
          totalItems: session.items.length,
          turnsCompleted: currentItem.turns.length,
          questionsPerItem: questionCount,
          status: session.status,
        });
        writeDone(res);
        res.end();
      };

      if (currentItem.pendingQuestion) {
        // Resume after a reload: resend the stored question, no LLM call.
        writeEvent(res, "token", { content: currentItem.pendingQuestion });
        writeProgressMeta();
        return;
      }

      const streamed = await this.streamQuestion(
        userId,
        currentItem,
        interviewLocale,
        res,
        () => aborted,
      );

      if (aborted) {
        logAborted();
        return;
      }

      if (!streamed) {
        return;
      }

      await this.reviewSessionRepository.setPendingQuestion(
        currentItem.id,
        streamed.content,
      );

      writeProgressMeta();
    } catch (err) {
      if (aborted) {
        logAborted();
      } else {
        closeWithError(err);
      }
    } finally {
      stopHeartbeat();
      res.off("close", onClose);
    }
  }

  private async streamQuestion(
    userId: number,
    item: ReviewSessionItemRecord,
    interviewLocale: InterviewLocale,
    res: Response,
    isAborted: () => boolean,
  ): Promise<{ content: string; usage?: LlmUsage } | undefined> {
    const usageCapture = createUsageCaptureCallback();
    const stream = this.questionGenerator.streamQuestion(
      {
        topic: item.topic,
        angle: item.angle,
        description: item.description,
        turns: item.turns,
        interviewLocale,
      },
      { callbacks: [usageCapture.callback] },
    );
    const iterator = stream[Symbol.asyncIterator]();

    try {
      let completed:
        | { content: string; usage?: LlmUsage }
        | undefined;

      while (true) {
        if (isAborted()) {
          return undefined;
        }

        const result = await iterator.next();
        if (isAborted()) {
          return undefined;
        }

        if (result.done) {
          completed = result.value;
          if (!completed?.content) {
            throw new Error("Question was not generated");
          }
          break;
        }

        writeEvent(res, "token", { content: result.value.content });
      }

      if (isAborted()) {
        return undefined;
      }

      await this.tokenUsageService.recordUsage(
        userId,
        usageCapture.getUsage() ?? completed?.usage,
      );

      return completed;
    } finally {
      await iterator.return?.({ content: "" });
    }
  }

  private async runEvaluation(
    userId: number,
    sessionId: string,
    session: ReviewSessionRecord,
    interviewLocale: InterviewLocale,
    res: Response,
    isAborted: () => boolean,
  ): Promise<void> {
    if (isAborted()) {
      return;
    }

    writeEvent(res, "meta", { status: "evaluating" });
    if (isAborted()) {
      return;
    }

    // Most items were evaluated in the background as soon as their last
    // answer arrived. Wait for the ones still running here, then evaluate
    // only the items that have no stored result: the last item, and any
    // whose background run failed or was lost to a restart.
    await this.waitForBackgroundEvaluations(sessionId);

    const stored =
      (await this.reviewSessionRepository.findByIdAndUserId(
        sessionId,
        userId,
      )) ?? session;
    const missingItems = stored.items.filter(
      (item) => item.suggestedStatus === null,
    );

    const results = await Promise.allSettled(
      missingItems.map((item) =>
        this.evaluateItem(userId, item, interviewLocale),
      ),
    );

    // The evaluations are paid for by now: persist them even if the client
    // went away, and only skip writing to the closed stream.
    let failureCount = 0;

    for (let index = 0; index < results.length; index++) {
      const result = results[index]!;
      const item = missingItems[index]!;

      if (result.status === "fulfilled") {
        await this.reviewSessionRepository.saveSuggestions(
          item.id,
          toSuggestion(result.value),
        );
        continue;
      }

      failureCount += 1;

      logStreamError({
        flow: "review-session",
        userId,
        sessionId,
        err: result.reason,
        reviewSessionItemId: item.id,
      });

      await this.reviewSessionRepository.saveSuggestions(item.id, null);

      if (!isAborted()) {
        writeEvent(res, "error", {
          ...toStreamErrorPayload(result.reason),
          reviewSessionItemId: item.id,
        });
      }
    }

    if (failureCount > 0) {
      logger.info("Evaluation completed with failures", {
        flow: "review-session",
        userId,
        sessionId,
        failureCount,
        totalItems: session.items.length,
      });
    }

    await this.reviewSessionRepository.markPendingReview(
      sessionId,
      interviewLocale,
    );

    if (isAborted()) {
      return;
    }

    const updatedSession =
      await this.reviewSessionRepository.findByIdAndUserId(sessionId, userId);

    if (!updatedSession) {
      logStreamError({
        flow: "review-session",
        userId,
        sessionId,
        err: new Error("Review session not found after evaluation"),
      });
      closeWithErrorOnResponse(res);
      return;
    }

    writeEvent(res, "meta", {
      status: "pending_review",
      interviewLocale,
      report: updatedSession.items.map(toReportItem),
    });
    writeDone(res);
    res.end();
  }

  private async evaluateItem(
    userId: number,
    item: ReviewSessionItemRecord,
    interviewLocale: InterviewLocale,
  ): Promise<ReviewSessionEvaluationOutput> {
    const usageCapture = createUsageCaptureCallback();
    const evaluation = await this.evaluator.evaluate(
      {
        topic: item.topic,
        angle: item.angle,
        description: item.description,
        currentPriority: item.currentPriority,
        turns: item.turns,
        interviewLocale,
      },
      { callbacks: [usageCapture.callback] },
    );

    await this.tokenUsageService.recordUsage(userId, usageCapture.getUsage());

    return evaluation;
  }

  /**
   * Evaluates a finished item without blocking the turn. The result is saved
   * only if the item has none yet, and a failure is just logged: the item
   * keeps no result and is evaluated again when the session ends.
   */
  private startBackgroundEvaluation(
    userId: number,
    sessionId: string,
    item: ReviewSessionItemRecord,
    interviewLocale: InterviewLocale,
  ): void {
    let running = this.backgroundEvaluations.get(sessionId);
    if (running?.has(item.id)) {
      return;
    }
    if (!running) {
      running = new Map();
      this.backgroundEvaluations.set(sessionId, running);
    }
    const sessionEvaluations = running;

    const evaluation = this.evaluateItem(userId, item, interviewLocale)
      .then(async (output) => {
        await this.reviewSessionRepository.saveSuggestionsIfMissing(
          item.id,
          toSuggestion(output),
        );
      })
      .catch((err: unknown) => {
        logStreamError({
          flow: "review-session",
          userId,
          sessionId,
          err,
          reviewSessionItemId: item.id,
        });
      })
      .finally(() => {
        sessionEvaluations.delete(item.id);
        if (
          sessionEvaluations.size === 0 &&
          this.backgroundEvaluations.get(sessionId) === sessionEvaluations
        ) {
          this.backgroundEvaluations.delete(sessionId);
        }
      });

    sessionEvaluations.set(item.id, evaluation);
  }

  private async waitForBackgroundEvaluations(sessionId: string): Promise<void> {
    const running = this.backgroundEvaluations.get(sessionId);
    if (!running) {
      return;
    }
    // These promises never reject: failures are caught and logged.
    await Promise.all([...running.values()]);
  }
}

function toSuggestion(evaluation: ReviewSessionEvaluationOutput) {
  if (evaluation.status === "learned") {
    return {
      status: evaluation.status,
      priority: null,
      wentWell: evaluation.wentWell ?? [],
      workOn: evaluation.workOn ?? [],
    };
  }

  return {
    status: evaluation.status,
    priority: evaluation.priority,
    wentWell: evaluation.wentWell ?? [],
    workOn: evaluation.workOn ?? [],
  };
}

function closeWithErrorOnResponse(res: Response): void {
  if (res.writableEnded) {
    return;
  }
  writeEvent(res, "error", toStreamErrorPayload(null));
  writeDone(res);
  res.end();
}
