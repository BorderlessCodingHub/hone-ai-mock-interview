import type { createInterviewEvaluationNode } from "@/infrastructure/ai/langgraph/nodes/interview-evaluation-node";
import type {
  IInterviewEvaluator,
  InterviewEvaluatorOptions,
  InterviewEvaluatorParams,
} from "@/modules/interview/protocols/interview-evaluator";

export class InterviewEvaluatorAdapter implements IInterviewEvaluator {
  constructor(
    private readonly evaluateInterview: ReturnType<
      typeof createInterviewEvaluationNode
    >,
  ) {}

  async evaluate(
    params: InterviewEvaluatorParams,
    options?: InterviewEvaluatorOptions,
  ) {
    return this.evaluateInterview(
      {
        transcript: params.transcript,
        structuredSummary: params.structuredSummary,
        interviewLocale: params.interviewLocale,
        level: params.level,
        jobDescription: params.jobDescription,
      },
      options?.callbacks ? { callbacks: options.callbacks } : undefined,
    );
  }
}
