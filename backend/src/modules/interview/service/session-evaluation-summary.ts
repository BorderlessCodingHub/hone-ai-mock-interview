import type { EvaluationScoringRow } from "@/modules/interview/repository/interview-evaluation-repository";
import type { SessionEvaluationRow } from "@/modules/interview/repository/session-repository";
import {
  computeInterviewScore,
  type InterviewScore,
} from "@/modules/interview/service/interview-score";
import {
  rubricSchema,
  type Rubric,
  type TopicOutcome,
} from "@/modules/interview/validations/interview-evaluation-schemas";
import type { InterviewLevel } from "@/modules/interview/validations/interview-schemas";

export type SessionEvaluationTopic = {
  theme: string;
  topic: string;
  outcome: TopicOutcome;
};

/**
 * Structured evaluation of a session as the API returns it: the stored
 * rubric and counts, the topic outcomes, and the score computed from them.
 */
export type SessionEvaluationSummary = InterviewScore & {
  level: InterviewLevel;
  rubric: Rubric;
  questionsAnswered: number;
  questionsSkipped: number;
  endedEarly: boolean;
  topics: SessionEvaluationTopic[];
  /**
   * Score minus the score of the previous scored interview at the same level;
   * null when this one has no score or there is no earlier one to compare.
   */
  delta: number | null;
  createdAt: Date;
};

function scoreOf(row: {
  rubric: unknown;
  questionsAnswered: number;
  endedEarly: boolean;
}): number | null {
  const rubric = rubricSchema.safeParse(row.rubric);
  if (!rubric.success) return null;
  return computeInterviewScore(rubric.data, row).score;
}

/**
 * For each evaluated session in the history (oldest first), the score of the
 * previous scored session at the same level, or null when there is none.
 */
export function previousScoresByLevel(
  history: readonly EvaluationScoringRow[],
): Map<string, number | null> {
  const lastScoreByLevel = new Map<InterviewLevel, number>();
  const previous = new Map<string, number | null>();

  for (const row of history) {
    previous.set(row.sessionId, lastScoreByLevel.get(row.level) ?? null);
    const score = scoreOf(row);
    if (score !== null) lastScoreByLevel.set(row.level, score);
  }

  return previous;
}

/**
 * Builds the API view of a stored evaluation. A rubric that does not match
 * the schema (should never happen) hides the evaluation instead of failing
 * the whole response.
 */
export function toSessionEvaluationSummary(
  row: SessionEvaluationRow,
  previousScore: number | null,
): SessionEvaluationSummary | null {
  const rubric = rubricSchema.safeParse(row.rubric);
  if (!rubric.success) return null;

  const score = computeInterviewScore(rubric.data, row);

  return {
    ...score,
    level: row.level,
    rubric: rubric.data,
    questionsAnswered: row.questionsAnswered,
    questionsSkipped: row.questionsSkipped,
    endedEarly: row.endedEarly,
    topics: row.topicOutcomes.map((topic) => ({
      theme: topic.theme,
      topic: topic.topicLabel,
      outcome: topic.outcome,
    })),
    delta:
      score.score !== null && previousScore !== null
        ? score.score - previousScore
        : null,
    createdAt: row.createdAt,
  };
}
