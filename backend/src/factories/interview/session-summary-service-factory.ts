import { InterviewEvaluationRepository } from "@/modules/interview/repository/interview-evaluation-repository";
import { SessionSummaryService } from "@/modules/interview/service/session-summary-service";

export function makeSessionSummaryService(): SessionSummaryService {
  return new SessionSummaryService(new InterviewEvaluationRepository());
}
