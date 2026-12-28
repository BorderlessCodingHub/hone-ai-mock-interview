import type { InterviewEvaluationRepository } from "@/modules/interview/repository/interview-evaluation-repository";
import type { InterviewSessionWithFeedback } from "@/modules/interview/repository/session-repository";
import {
  previousScoresByLevel,
  toSessionEvaluationSummary,
} from "@/modules/interview/service/session-evaluation-summary";
import {
  toSessionSummary,
  type SessionSummary,
} from "@/modules/interview/service/session-summary";
import type { InterviewLevel } from "@/modules/interview/validations/interview-schemas";

/**
 * Turns session rows (loaded with their evaluation) into API summaries with
 * the score and its delta. The delta needs the user's earlier evaluations at
 * the same level, loaded in one query for the whole page (never per session).
 */
export class SessionSummaryService {
  constructor(
    private readonly evaluationRepository: Pick<
      InterviewEvaluationRepository,
      "listScoringHistory"
    >,
  ) {}

  async toSummaries(
    userId: number,
    sessions: readonly InterviewSessionWithFeedback[],
  ): Promise<SessionSummary[]> {
    const evaluated = sessions.filter((session) => session.evaluation);

    if (evaluated.length === 0) {
      return sessions.map((session) => toSessionSummary(session));
    }

    const levels = [
      ...new Set(evaluated.map((session) => session.evaluation!.level)),
    ] as InterviewLevel[];
    const until = new Date(
      Math.max(...evaluated.map((session) => session.createdAt.getTime())),
    );
    const history = await this.evaluationRepository.listScoringHistory(userId, {
      levels,
      until,
    });
    const previousScores = previousScoresByLevel(history);

    return sessions.map((session) =>
      toSessionSummary(
        session,
        session.evaluation
          ? toSessionEvaluationSummary(
              session.evaluation,
              previousScores.get(session.id) ?? null,
            )
          : null,
      ),
    );
  }

  async toSummary(
    userId: number,
    session: InterviewSessionWithFeedback,
  ): Promise<SessionSummary> {
    const [summary] = await this.toSummaries(userId, [session]);
    return summary!;
  }
}
