import { formatInterviewTranscript } from "@/modules/interview/constants/candidate-actions";
import { createUsageCaptureCallback } from "@/modules/token-usage/callbacks/token-usage-callback";
import type { TokenUsageService } from "@/modules/token-usage/service/token-usage-service";
import type { IReviewGenerationQueue } from "@/modules/interview/protocols/review-generation-queue";
import type { IReviewItemsGenerator } from "@/modules/interview/protocols/review-items-generator";
import type { MessageRepository } from "@/modules/interview/repository/message-repository";
import type { SessionRepository } from "@/modules/interview/repository/session-repository";
import type { InterviewEvaluationService } from "@/modules/interview/service/interview-evaluation-service";
import type { ReviewMergeService } from "@/modules/interview/service/review-merge-service";
import type { SessionSummary } from "@/modules/interview/service/session-summary";
import type { SessionSummaryService } from "@/modules/interview/service/session-summary-service";
import type { ResumeRepository } from "@/modules/resumes/repository/resume-repository";
import type { StructuredSummary } from "@/modules/resumes/validations/resume-schemas";
import type { IWeakAnswerLinker } from "@/modules/review-items/linking/weak-answer-linker";
import {
  ConflictError,
  NotFoundError,
  ServiceUnavailableError,
  TokenLimitExceededError,
  logger,
} from "@/shared";

export type ReviewGenerationProcessResult =
  | { status: "ready"; sessionId: string }
  | {
      status: "failed";
      sessionId: string;
      error: string;
      cause?: unknown;
      retryable: false;
    }
  | { status: "skipped"; sessionId: string; reason: string };

function isDuplicateJobError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  const message = error.message.toLowerCase();
  return (
    message.includes("already exists") ||
    message.includes("job with this id already exists")
  );
}

export class ReviewGenerationService {
  constructor(
    private readonly sessionRepository: SessionRepository,
    private readonly messageRepository: MessageRepository,
    private readonly resumeRepository: ResumeRepository,
    private readonly reviewItemsGenerator: IReviewItemsGenerator,
    private readonly reviewMergeService: ReviewMergeService,
    private readonly tokenUsageService: TokenUsageService,
    private readonly reviewGenerationQueue: IReviewGenerationQueue,
    private readonly interviewEvaluationService: InterviewEvaluationService,
    private readonly sessionSummaryService: SessionSummaryService,
    private readonly weakAnswerLinker?: IWeakAnswerLinker,
  ) {}

  async process(sessionId: string): Promise<ReviewGenerationProcessResult> {
    const session = await this.sessionRepository.findById(sessionId);

    if (!session) {
      return { status: "skipped", sessionId, reason: "not_found" };
    }

    if (session.reviewGenerationStatus === "ready") {
      return { status: "skipped", sessionId, reason: "already_ready" };
    }

    if (!session.isFinished) {
      return { status: "skipped", sessionId, reason: "not_finished" };
    }

    try {
      await this.tokenUsageService.assertWithinLimit(session.userId);
    } catch (error) {
      if (error instanceof TokenLimitExceededError) {
        const message = error.message;
        await this.sessionRepository.markReviewGenerationFailed(
          sessionId,
          message,
        );
        return {
          status: "failed",
          sessionId,
          error: message,
          cause: error,
          retryable: false,
        };
      }
      throw error;
    }

    const messages = await this.messageRepository.listBySessionId(sessionId);
    const transcript = formatInterviewTranscript(messages, session);

    if (!session.resumeId) {
      const message = "Resume not found";
      await this.sessionRepository.markReviewGenerationFailed(
        sessionId,
        message,
      );
      return {
        status: "failed",
        sessionId,
        error: message,
        retryable: false,
      };
    }

    const resume = await this.resumeRepository.findById(session.resumeId);
    if (!resume?.structuredSummary) {
      const message = "Resume structured summary not found";
      await this.sessionRepository.markReviewGenerationFailed(
        sessionId,
        message,
      );
      return {
        status: "failed",
        sessionId,
        error: message,
        retryable: false,
      };
    }

    const structuredSummary = resume.structuredSummary as StructuredSummary;

    // The structured evaluation (rubric + topic outcomes) runs alongside the
    // review items. It never throws and skips a session already evaluated.
    const evaluation = this.interviewEvaluationService.evaluateSession({
      session,
      messages,
      transcript,
      structuredSummary,
    });

    try {
      const usageCapture = createUsageCaptureCallback();
      const review = await this.reviewItemsGenerator.generate(
        {
          userId: session.userId,
          sessionId,
          transcript,
          structuredSummary,
          interviewLocale: session.interviewLocale,
          level: session.level,
          jobDescription: session.jobDescription,
        },
        { callbacks: [usageCapture.callback] },
      );

      await this.tokenUsageService.recordUsage(
        session.userId,
        usageCapture.getUsage(),
      );

      await this.reviewMergeService.insertNewTopicsOnly(
        session.userId,
        sessionId,
        review.items,
      );

      // The weak answers may already be saved by the parallel weak-answer job.
      await this.weakAnswerLinker?.linkSession(session.userId, sessionId);
    } finally {
      // Settle the evaluation before the job ends, even when the review
      // items failed (it never rejects).
      await evaluation;
    }

    await this.sessionRepository.markReviewGenerationReady(sessionId);

    return { status: "ready", sessionId };
  }

  async enqueueForSession(sessionId: string): Promise<"pending" | "failed"> {
    await this.sessionRepository.markReviewGenerationPending(sessionId);

    try {
      await this.reviewGenerationQueue.add({ sessionId });
      return "pending";
    } catch (error) {
      if (isDuplicateJobError(error)) {
        return "pending";
      }

      const message =
        error instanceof Error
          ? error.message
          : "Failed to enqueue review generation";
      await this.sessionRepository.markReviewGenerationFailed(
        sessionId,
        message,
      );
      return "failed";
    }
  }

  async retry(userId: number, sessionId: string): Promise<SessionSummary> {
    const session = await this.sessionRepository.findByIdAndUserId(
      sessionId,
      userId,
    );

    if (!session) {
      throw new NotFoundError();
    }

    if (!session.isFinished || session.reviewGenerationStatus !== "failed") {
      throw new ConflictError(
        "Review generation can only be retried when the session is finished and generation failed",
      );
    }

    try {
      await this.reviewGenerationQueue.remove(sessionId);
    } catch (err) {
      // The queue (Redis) is unreachable: nothing was changed yet, so the
      // user can simply try again.
      logger.error("Could not clear the previous review generation job", {
        sessionId,
        message: err instanceof Error ? err.message : String(err),
      });
      throw new ServiceUnavailableError(
        "We couldn't restart your review right now. Please try again in a moment.",
        "service_unavailable",
      );
    }
    await this.enqueueForSession(sessionId);

    // Load the owner's rating too: the client replaces its cached session with
    // this response, and a missing `feedback` would re-show the rating prompt.
    const updated = await this.sessionRepository.findWithFeedbackByIdAndUserId(
      sessionId,
      userId,
    );

    if (!updated) {
      throw new NotFoundError();
    }

    return this.sessionSummaryService.toSummary(userId, updated);
  }
}
