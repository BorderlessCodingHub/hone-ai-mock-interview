import type { BaseCallbackHandler } from "@langchain/core/callbacks/base";

import type { InterviewEvaluationGeneratorOutput } from "@/modules/interview/validations/interview-evaluation-schemas";
import type { InterviewLevel } from "@/modules/interview/validations/interview-schemas";
import type { StructuredSummary } from "@/modules/resumes/validations/resume-schemas";
import type { InterviewLocale } from "@/shared/interview-locale/interview-locale";

export type InterviewEvaluatorParams = {
  transcript: string;
  structuredSummary: StructuredSummary;
  interviewLocale: InterviewLocale;
  level: InterviewLevel;
  jobDescription?: string | null;
};

export type InterviewEvaluatorOptions = {
  callbacks?: BaseCallbackHandler[];
};

/** Scores a finished interview: answer-habit rubric and topic outcomes. */
export interface IInterviewEvaluator {
  evaluate(
    params: InterviewEvaluatorParams,
    options?: InterviewEvaluatorOptions,
  ): Promise<InterviewEvaluationGeneratorOutput>;
}
