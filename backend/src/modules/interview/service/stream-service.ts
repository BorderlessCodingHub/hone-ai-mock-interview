import type { Response } from "express";

import { createUsageCaptureCallback } from "@/modules/token-usage/callbacks/token-usage-callback";
import type { TokenUsageService } from "@/modules/token-usage/service/token-usage-service";
import type { LlmUsage } from "@/modules/token-usage/types/llm-usage";
import type { IInterviewGraph } from "@/modules/interview/protocols/interview-graph";
import type { ICoverageExtractionQueue } from "@/modules/interview/protocols/coverage-extraction-queue";
import type { IReviewGenerationQueue } from "@/modules/interview/protocols/review-generation-queue";
import type { IWeakAnswerQueue } from "@/modules/interview/protocols/weak-answer-queue";
import type { MessageRepository } from "@/modules/interview/repository/message-repository";
import type { ReviewRepository } from "@/modules/interview/repository/review-repository";
import type { SessionRepository } from "@/modules/interview/repository/session-repository";
import type { SoftCoveragePromptLoader } from "@/modules/interview/service/soft-coverage-prompt-loader";
import type { ResumeRepository } from "@/modules/resumes/repository/resume-repository";
import type { StructuredSummary } from "@/modules/resumes/validations/resume-schemas";
import type { InterviewSession } from "../../../../prisma/generated/client";
import {
  CANDIDATE_ACTION_MARKERS,
  countsAsTurn,
  type CandidateAction,
} from "@/modules/interview/constants/candidate-actions";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  TurnInProgressError,
  acquireTurnLockOrThrow,
  logStreamError,
  toStreamErrorPayload,
  turnLockKeys,
  type ITurnLock,
  type InterviewLocale,
} from "@/shared";
import {
  type SseEvent,
  startHeartbeat,
  writeDone,
  writeEvent,
} from "@/shared/utils/sse";

const SSE_HEADERS = {
  "Content-Type": "text/event-stream",
  "Cache-Control": "no-cache",
  Connection: "keep-alive",
} as const;

type StreamTurnBody = {
  content?: string;
  interviewLocale: InterviewLocale;
  action?: CandidateAction;
  /** Client turn id; a resend with the same id never runs the turn twice. */
  turnId?: string;
};

export class InterviewStreamService {
  constructor(
    private readonly sessionRepository: SessionRepository,
    private readonly messageRepository: MessageRepository,
    private readonly resumeRepository: ResumeRepository,
    private readonly graph: IInterviewGraph,
    private readonly reviewGenerationQueue: IReviewGenerationQueue,
    private readonly weakAnswerQueue: IWeakAnswerQueue,
    private readonly coverageExtractionQueue: ICoverageExtractionQueue,
    private readonly softCoveragePromptLoader: SoftCoveragePromptLoader,
    private readonly tokenUsageService: TokenUsageService,
    private readonly reviewRepository: ReviewRepository,
    private readonly turnLock: ITurnLock,
  ) {}

  /**
   * Answers one candidate turn over SSE. Turns of a session never overlap:
   * the per-session lock is taken before anything is persisted or streamed,
   * and a second request while it is held fails with 409 turn_in_progress.
   */
  async streamTurn(
    userId: number,
    sessionId: string,
    body: StreamTurnBody,
    res: Response,
  ): Promise<void> {
    const action = body.action ?? "answer";

    if (action === "answer" && !body.content) {
      throw new BadRequestError("Message content is required");
    }

    // Taken before the session is read, so every check below sees the state
    // the previous turn left, never one it is still changing. Session ids
    // are unguessable UUIDs; a lock on someone else's id is released at once.
    const lock = await acquireTurnLockOrThrow(
      this.turnLock,
      turnLockKeys.interview(sessionId),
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
    body: StreamTurnBody,
    res: Response,
  ): Promise<void> {
    const { interviewLocale, turnId } = body;
    let action: CandidateAction = body.action ?? "answer";

    // Non-answer actions are stored and sent to the model as a canonical
    // marker (never as candidate-authored text); any `content` is ignored.
    let content =
      action === "answer" ? body.content! : CANDIDATE_ACTION_MARKERS[action];
    const session = await this.sessionRepository.findByIdAndUserId(
      sessionId,
      userId,
    );

    if (!session) {
      throw new NotFoundError();
    }

    // The same turn sent again (a resend after a dropped connection, or a
    // retry of a failed one). It is never answered twice.
    let resumesStoredTurn = false;
    if (turnId) {
      const stored = await this.messageRepository.findTurn(sessionId, turnId);

      if (stored.ai) {
        // Already answered: send the stored reply back, no model call.
        this.replayTurn(res, session, stored.ai.content);
        return;
      }

      if (stored.human) {
        const latest =
          await this.messageRepository.findLatestBySessionId(sessionId);
        if (latest?.id !== stored.human.id) {
          throw new ConflictError(
            "This answer was already handled",
            "turn_superseded",
          );
        }
        // Saved, but the run that took it ended before the reply was saved:
        // answer it now from what was stored, without saving it again.
        resumesStoredTurn = true;
        action = stored.human.kind;
        content = stored.human.content;
      }
    }

    if (session.isFinished || session.turnCount >= session.maxTurns) {
      throw new ConflictError("Interview session is finished");
    }

    if (!session.resumeId) {
      throw new NotFoundError();
    }

    const resume = await this.resumeRepository.findByIdAndUserId(
      session.resumeId,
      userId,
    );

    if (!resume?.structuredSummary) {
      throw new NotFoundError();
    }

    const resumeSummary = resume.structuredSummary as StructuredSummary;
    // Repeat keeps the turn; answer and skip consume one; end finishes now.
    const consumesTurn = countsAsTurn(action);
    const endedEarly = action === "end";
    const isFinalTurn =
      endedEarly ||
      (consumesTurn && session.turnCount + 1 >= session.maxTurns);

    await this.tokenUsageService.assertWithinLimit(userId);

    const reviewItems = await this.reviewRepository.listByUserId(userId);
    const coveredAngles = reviewItems.map((item) => ({
      topic: item.topic,
      angle: item.angle,
    }));

    const interviewerUsageCapture = createUsageCaptureCallback();

    // Saved before the stream opens: a failure here is still a plain JSON
    // error response, never a broken 200.
    if (!resumesStoredTurn) {
      await this.createHumanMessage({
        sessionId,
        userId,
        content,
        kind: action,
        turnId,
      });
    }

    res.writeHead(200, SSE_HEADERS);
    res.flushHeaders();
    const stopHeartbeat = startHeartbeat(res);

    // A client that goes away (reload, lost signal) does not stop the turn:
    // the reply is still generated and saved, so it is there when the client
    // comes back or resends the same turn. Only writes to the closed stream
    // are skipped.
    let aborted = false;

    const onClose = (): void => {
      aborted = true;
      stopHeartbeat();
    };

    res.on("close", onClose);

    const send = (event: SseEvent, data: unknown): void => {
      if (aborted || res.writableEnded) return;
      writeEvent(res, event, data);
    };

    let recentCoverage: { topic: string; angle: string }[] = [];
    let activeReviewTopics: {
      topic: string;
      priority: string;
      description?: string;
    }[] = [];

    try {
      const hints =
        await this.softCoveragePromptLoader.loadSoftCoverageHints(userId);
      recentCoverage = hints.coverage.map(({ topic, angle }) => ({
        topic,
        angle,
      }));
      activeReviewTopics = hints.activeReviews;
    } catch (loadErr) {
      logStreamError({
        flow: "interview",
        userId,
        sessionId,
        err: loadErr,
      });
    }

    const stream = this.graph.streamMessages(
      {
        messages: [{ role: "human", content }],
        turnCount: session.turnCount,
        maxTurns: session.maxTurns,
        level: session.level,
        userId,
        resumeSummary,
        jobDescription: session.jobDescription,
        interviewLocale,
        isFinished: session.isFinished,
        runReview: isFinalTurn,
        candidateAction: action,
        recentCoverage,
        activeReviewTopics,
        coveredAngles,
      },
      {
        threadId: sessionId,
        callbacks: [interviewerUsageCapture.callback],
      },
    );
    const iterator = stream[Symbol.asyncIterator]();

    const closeWithError = (err: unknown): void => {
      logStreamError({ flow: "interview", userId, sessionId, err });

      if (aborted || res.writableEnded) {
        return;
      }

      // User-facing copy only; the raw error was logged above.
      writeEvent(res, "error", toStreamErrorPayload(err));
      writeDone(res);
      res.end();
    };

    try {
      let completedAiMessage:
        | { content: string; usage?: LlmUsage }
        | undefined;

      while (true) {
        const result = await iterator.next();
        if (result.done) {
          completedAiMessage = result.value;
          break;
        }

        send("token", { content: result.value.content });
      }

      if (!completedAiMessage?.content) {
        closeWithError(new Error("Interview response was not saved"));
        return;
      }

      // The reply exists and is paid for: from here on the turn is finished
      // whatever happens to the connection.
      const { session: updatedSession, finishedNow } =
        await this.sessionRepository.completeTurn({
          sessionId,
          userId,
          aiContent: completedAiMessage.content,
          turnId,
          consumesTurn,
          endedEarly,
          interviewLocale,
        });

      try {
        await this.tokenUsageService.recordUsage(
          userId,
          interviewerUsageCapture.getUsage() ?? completedAiMessage.usage,
        );
      } catch (usageErr) {
        logStreamError({ flow: "interview", userId, sessionId, err: usageErr });
      }

      let reviewGenerationStatus: "pending" | "failed" | undefined;

      if (finishedNow) {
        reviewGenerationStatus = await this.enqueueFinishedSessionJobs(
          userId,
          sessionId,
        );
      }

      if (aborted) {
        logStreamError({
          flow: "interview",
          userId,
          sessionId,
          err: "Client disconnected during stream; reply saved",
          aborted: true,
        });
        return;
      }

      send("meta", {
        turnCount: updatedSession.turnCount,
        maxTurns: updatedSession.maxTurns,
        isFinished: updatedSession.isFinished,
        endedEarly: updatedSession.endedEarly,
        ...(reviewGenerationStatus !== undefined
          ? { reviewGenerationStatus }
          : {}),
      });
      writeDone(res);
      res.end();
    } catch (err) {
      closeWithError(err);
    } finally {
      stopHeartbeat();
      res.off("close", onClose);
      await iterator.return?.(undefined);
    }
  }

  /** Queues the after-interview jobs; returns the review generation status. */
  private async enqueueFinishedSessionJobs(
    userId: number,
    sessionId: string,
  ): Promise<"pending" | "failed"> {
    let reviewGenerationStatus: "pending" | "failed" = "pending";

    try {
      await this.reviewGenerationQueue.add({ sessionId });
    } catch (enqueueErr) {
      const message =
        enqueueErr instanceof Error
          ? enqueueErr.message
          : "Failed to enqueue review generation";
      await this.sessionRepository.markReviewGenerationFailed(
        sessionId,
        message,
      );
      reviewGenerationStatus = "failed";
    }

    try {
      await this.weakAnswerQueue.add({ sessionId });
    } catch (enqueueErr) {
      logStreamError({
        flow: "interview",
        userId,
        sessionId,
        err: enqueueErr,
      });
    }

    try {
      await this.coverageExtractionQueue.add({ sessionId });
    } catch (enqueueErr) {
      logStreamError({
        flow: "interview",
        userId,
        sessionId,
        err: enqueueErr,
      });
    }

    return reviewGenerationStatus;
  }

  /**
   * Replays a turn that already has its reply: the whole reply as one token,
   * then the session as it is now. The client renders it like a live reply.
   */
  private replayTurn(
    res: Response,
    session: InterviewSession,
    content: string,
  ): void {
    res.writeHead(200, SSE_HEADERS);
    res.flushHeaders();
    writeEvent(res, "token", { content });
    writeEvent(res, "meta", {
      turnCount: session.turnCount,
      maxTurns: session.maxTurns,
      isFinished: session.isFinished,
      endedEarly: session.endedEarly,
      ...(session.isFinished &&
      (session.reviewGenerationStatus === "pending" ||
        session.reviewGenerationStatus === "failed")
        ? { reviewGenerationStatus: session.reviewGenerationStatus }
        : {}),
      replayed: true,
    });
    writeDone(res);
    res.end();
  }

  private async createHumanMessage(
    params: Parameters<MessageRepository["createHuman"]>[0],
  ): Promise<void> {
    try {
      await this.messageRepository.createHuman(params);
    } catch (err) {
      // Same turn id saved by a request that slipped past the lock.
      if (isUniqueViolation(err)) {
        throw new TurnInProgressError();
      }
      throw err;
    }
  }
}

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    (err as { code?: unknown }).code === "P2002"
  );
}
