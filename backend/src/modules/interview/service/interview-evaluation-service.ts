import {
  countQuestionResponses,
  type TranscriptMessage,
} from "@/modules/interview/constants/candidate-actions";
import type { IInterviewEvaluator } from "@/modules/interview/protocols/interview-evaluator";
import type { InterviewEvaluationRepository } from "@/modules/interview/repository/interview-evaluation-repository";
import type { InterviewLevel } from "@/modules/interview/validations/interview-schemas";
import type { StructuredSummary } from "@/modules/resumes/validations/resume-schemas";
import { createUsageCaptureCallback } from "@/modules/token-usage/callbacks/token-usage-callback";
import type { TokenUsageService } from "@/modules/token-usage/service/token-usage-service";
import { logger, type InterviewLocale } from "@/shared";

export type EvaluateSessionInput = {
  session: {
    id: string;
    userId: number;
    level: InterviewLevel;
    interviewLocale: InterviewLocale;
    jobDescription: string | null;
    endedEarly: boolean;
  };
  messages: readonly TranscriptMessage[];
  transcript: string;
  structuredSummary: StructuredSummary;
};

export type EvaluateSessionResult = "created" | "exists" | "failed";

/**
 * Writes the structured evaluation of a finished interview (rubric + topic
 * outcomes). Runs inside the post-interview review job, at most once per
 * session: an existing evaluation is never generated again. A failure is
 * logged and reported, never thrown, so it cannot block the review items.
 */
export class InterviewEvaluationService {
  constructor(
    private readonly evaluator: IInterviewEvaluator,
    private readonly evaluationRepository: InterviewEvaluationRepository,
    private readonly tokenUsageService: TokenUsageService,
  ) {}

  async evaluateSession(
    input: EvaluateSessionInput,
  ): Promise<EvaluateSessionResult> {
    const { session } = input;

    try {
      if (await this.evaluationRepository.existsForSession(session.id)) {
        return "exists";
      }

      const usageCapture = createUsageCaptureCallback();
      const output = await this.evaluator.evaluate(
        {
          transcript: input.transcript,
          structuredSummary: input.structuredSummary,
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

      const { answered, skipped } = countQuestionResponses(input.messages);

      return await this.evaluationRepository.create({
        sessionId: session.id,
        userId: session.userId,
        level: session.level,
        rubric: output.rubric,
        questionsAnswered: answered,
        questionsSkipped: skipped,
        endedEarly: session.endedEarly,
        topics: output.topics,
      });
    } catch (error) {
      logger.warn("Interview evaluation failed", {
        sessionId: session.id,
        error: error instanceof Error ? error.message : String(error),
      });
      return "failed";
    }
  }
}
