import { makeTokenUsageService } from "@/factories/token-usage/token-usage-service-factory";
import { InterviewEvaluatorAdapter } from "@/infrastructure/ai/langgraph/interview-evaluator-adapter";
import { createInterviewEvaluationNode } from "@/infrastructure/ai/langgraph/nodes/interview-evaluation-node";
import { InterviewEvaluationRepository } from "@/modules/interview/repository/interview-evaluation-repository";
import { InterviewEvaluationService } from "@/modules/interview/service/interview-evaluation-service";

export function makeInterviewEvaluationService(): InterviewEvaluationService {
  return new InterviewEvaluationService(
    new InterviewEvaluatorAdapter(createInterviewEvaluationNode()),
    new InterviewEvaluationRepository(),
    makeTokenUsageService(),
  );
}
