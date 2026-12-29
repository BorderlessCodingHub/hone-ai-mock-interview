import type { Response } from "express";

import { env } from "@/config/env";
import {
  CANDIDATE_ACTION_MARKERS,
  type CandidateAction,
} from "@/modules/interview/constants/candidate-actions";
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
import {
  answeredTurnCount,
  isItemFinished,
  isItemReviewable,
  toPromptTurns,
} from "@/modules/review-sessions/utils/review-session-turns";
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
  skipped: boolean;
  answered: boolean;
};

function findCurrentItem(
  items: ReviewSessionItemRecord[],
  questionCount: number,
): ReviewSessionItemRecord | undefined {
  return items.find((item) => !isItemFinished(item, questionCount));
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
    skipped: item.skipped,
    answered: answeredTurnCount(item.turns) > 0,
  };
}

type ReviewSessionStreamBody = {
  answer?: string;
  interviewLocale: InterviewLocale;
  /** Defaults to "answer". `answer` is ignored for the other actions. */
  action?: CandidateAction;
  /**
   * Client id of this turn, reused when the same turn is sent again: a turn
   * already stored is never stored twice.
   */
  turnId?: string;
};

/**
 * Where a turn id stands among the stored turns: absent, the newest turn of
 * the session, or an older one. Items are answered in order, so the newest
 * turn is the last turn of the last item that has any.
 */
function findStoredTurn(
  items: ReviewSessionItemRecord[],
  turnId: string,
): "missing" | "latest" | "superseded" {
  const found = items.some((item) =>
    item.turns.some((turn) => turn.turnId === turnId),
  );
  if (!found) {
    return "missing";
  }
  const lastItemWithTurns = [...items]
    .reverse()
    .find((item) => item.turns.length > 0);
  const latest = lastItemWithTurns?.turns[lastItemWithTurns.turns.length - 1];
  return latest?.turnId === turnId ? "latest" : "superseded";
}

function replaceItem(
  session: ReviewSessionRecord,
  itemId: string,
  update: (item: ReviewSessionItemRecord) => ReviewSessionItemRecord,
): ReviewSessionRecord {
  return {
    ...session,
    items: session.items.map((item) =>
      item.id === itemId ? update(item) : item,
    ),
  };
}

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
    const { interviewLocale, turnId } = body;
    let action: CandidateAction = body.action ?? "answer";
    let answer = action === "answer" ? body.answer : undefined;
    const questionCount = env.REVIEW_SESSION_QUESTION_COUNT;

    let session = await this.reviewSessionRepository.findByIdAndUserId(
      sessionId,
      userId,
    );

    if (!session) {
      throw new NotFoundError("Review session not found");
    }

    // The same turn sent again (a resend after a dropped connection, or a
    // retry of a failed one). It is never stored twice.
    if (turnId) {
      const stored = findStoredTurn(session.items, turnId);

      if (stored === "superseded") {
        throw new ConflictError(
          "This answer was already handled",
          "turn_superseded",
        );
      }

      if (stored === "latest") {
        if (
          session.status === "pending_review" ||
          session.status === "completed"
        ) {
          // The turn finished the session: send the final report back, no
          // model call.
          this.replayFinalReport(res, session);
          return;
        }
        // Stored, but the run that took it may have ended before its reply:
        // continue like a resume (pending question, a missing one, or the
        // evaluation), without storing the turn again.
        action = "answer";
        answer = undefined;
      }
    }
    const turnIdField = turnId ? { turnId } : {};

    if (
      session.status === "pending_review" ||
      session.status === "completed"
    ) {
      throw new ConflictError("Review session is not accepting answers");
    }

    // Checked before anything is persisted, so a quota error never leaves a
    // saved answer without a follow-up question.
    await this.tokenUsageService.assertWithinLimit(userId);

    // A call without an answer or action starts or resumes the session: it
    // replays the pending question, generates a missing one (a previous
    // stream failed or was cut off) or re-runs an evaluation that never
    // finished.
    let answeredItemId: string | undefined;
    const currentItem = findCurrentItem(session.items, questionCount);

    if (action === "end") {
      // Ends the session now. Items with at least one answer are evaluated;
      // skipped items and items never reached are left out.
      if (currentItem && !session.endedEarly) {
        const pendingQuestion = currentItem.pendingQuestion;
        if (pendingQuestion) {
          const turn = {
            question: pendingQuestion,
            answer: CANDIDATE_ACTION_MARKERS.end,
            kind: "end" as const,
            ...turnIdField,
          };
          // Flagged first: a resend of this turn then finds the session
          // already ending and resumes the evaluation.
          await this.reviewSessionRepository.markEndedEarly(sessionId);
          await this.reviewSessionRepository.appendTurn(currentItem.id, turn);
          session = replaceItem(session, currentItem.id, (item) => ({
            ...item,
            turns: [...item.turns, turn],
            pendingQuestion: null,
          }));
        } else {
          await this.reviewSessionRepository.markEndedEarly(sessionId);
        }
        session = { ...session, endedEarly: true };
      }
    } else if (action === "repeat" || action === "skip") {
      if (!currentItem?.pendingQuestion) {
        throw new BadRequestError(`No pending question to ${action}`);
      }
      const turn = {
        question: currentItem.pendingQuestion,
        answer: CANDIDATE_ACTION_MARKERS[action],
        kind: action,
        ...turnIdField,
      };

      if (action === "repeat") {
        // Not a turn: the same question stays pending and is sent again.
        await this.reviewSessionRepository.appendTurn(currentItem.id, turn, {
          keepPendingQuestion: true,
        });
        session = replaceItem(session, currentItem.id, (item) => ({
          ...item,
          turns: [...item.turns, turn],
        }));
      } else {
        // No more questions for this item, and it is never evaluated.
        await this.reviewSessionRepository.appendTurn(currentItem.id, turn, {
          markSkipped: true,
        });
        session = replaceItem(session, currentItem.id, (item) => ({
          ...item,
          turns: [...item.turns, turn],
          pendingQuestion: null,
          skipped: true,
        }));
      }
    } else if (answer) {
      if (!currentItem?.pendingQuestion) {
        throw new BadRequestError("No pending question to answer");
      }
      answeredItemId = currentItem.id;
      const turn = {
        question: currentItem.pendingQuestion,
        answer,
        kind: "answer" as const,
        ...turnIdField,
      };

      await this.reviewSessionRepository.appendTurn(currentItem.id, turn);

      session = replaceItem(session, currentItem.id, (item) => ({
        ...item,
        turns: [...item.turns, turn],
        pendingQuestion: null,
      }));
    }

    const allItemsComplete = session.items.every((item) =>
      isItemFinished(item, questionCount),
    );
    const readyForEvaluation = allItemsComplete || session.endedEarly;

    // The answer finished an item but not the session: evaluate that item
    // now, without holding up the next question. The last item is evaluated
    // by the end-of-session run below.
    if (answeredItemId && !readyForEvaluation) {
      const answeredItem = session.items.find(
        (item) => item.id === answeredItemId,
      );
      if (
        answeredItem &&
        answeredTurnCount(answeredItem.turns) >= questionCount &&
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
      if (readyForEvaluation) {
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

      const questionItem = findCurrentItem(session.items, questionCount);
      if (!questionItem) {
        closeWithError(new Error("No review session item is ready for a question"));
        return;
      }

      const itemIndex = session.items.findIndex(
        (item) => item.id === questionItem.id,
      );
      const writeProgressMeta = (): void => {
        writeEvent(res, "meta", {
          reviewSessionItemId: questionItem.id,
          itemIndex,
          totalItems: session.items.length,
          turnsCompleted: answeredTurnCount(questionItem.turns),
          questionsPerItem: questionCount,
          status: session.status,
        });
        writeDone(res);
        res.end();
      };

      if (questionItem.pendingQuestion) {
        // Resume after a reload, or a repeat: resend the stored question, no
        // LLM call.
        writeEvent(res, "token", { content: questionItem.pendingQuestion });
        writeProgressMeta();
        return;
      }

      const streamed = await this.streamQuestion(
        userId,
        questionItem,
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
        questionItem.id,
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

  /** Resend of the turn that finished the session: its final report again. */
  private replayFinalReport(res: Response, session: ReviewSessionRecord): void {
    res.writeHead(200, SSE_HEADERS);
    res.flushHeaders();
    writeFinalReport(res, {
      status: session.status === "completed" ? "completed" : "pending_review",
      interviewLocale: session.interviewLocale,
      endedEarly: session.endedEarly,
      items: session.items,
    });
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
        originalQuestion: item.originalQuestion,
        turns: toPromptTurns(item.turns),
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
    // Skipped items and items an early end left without an answer are never
    // evaluated.
    const reviewableItems = stored.items.filter(isItemReviewable);
    const missingItems = reviewableItems.filter(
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

    // Nothing to review (every item skipped, or ended before any answer):
    // the session is complete right away, with nothing to apply.
    const finalStatus =
      reviewableItems.length === 0 ? "completed" : "pending_review";
    if (finalStatus === "completed") {
      await this.reviewSessionRepository.markCompletedWithoutReview(
        sessionId,
        interviewLocale,
      );
    } else {
      await this.reviewSessionRepository.markPendingReview(
        sessionId,
        interviewLocale,
      );
    }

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

    writeFinalReport(res, {
      status: finalStatus,
      interviewLocale,
      endedEarly: session.endedEarly,
      items: updatedSession.items,
    });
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
        turns: toPromptTurns(item.turns),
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

/**
 * The last event of a session: its final status (`pending_review`, or
 * `completed` when nothing was left to review) and the per-item report.
 */
function writeFinalReport(
  res: Response,
  report: {
    status: "pending_review" | "completed";
    interviewLocale: InterviewLocale;
    endedEarly: boolean;
    items: ReviewSessionItemRecord[];
  },
): void {
  writeEvent(res, "meta", {
    status: report.status,
    interviewLocale: report.interviewLocale,
    endedEarly: report.endedEarly,
    report: report.items.map(toReportItem),
  });
  writeDone(res);
  res.end();
}

function closeWithErrorOnResponse(res: Response): void {
  if (res.writableEnded) {
    return;
  }
  writeEvent(res, "error", toStreamErrorPayload(null));
  writeDone(res);
  res.end();
}
