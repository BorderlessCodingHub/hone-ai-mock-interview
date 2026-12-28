import prisma from "@/infrastructure/database";
import type {
  EvaluationTopic,
  Rubric,
} from "@/modules/interview/validations/interview-evaluation-schemas";
import type { InterviewLevel } from "@/modules/interview/validations/interview-schemas";

export type CreateInterviewEvaluationParams = {
  sessionId: string;
  userId: number;
  level: InterviewLevel;
  rubric: Rubric;
  questionsAnswered: number;
  questionsSkipped: number;
  endedEarly: boolean;
  topics: EvaluationTopic[];
};

/** What the score of one evaluation needs, plus when its session started. */
export type EvaluationScoringRow = {
  sessionId: string;
  level: InterviewLevel;
  /** Raw stored JSON: validate before use. */
  rubric: unknown;
  questionsAnswered: number;
  endedEarly: boolean;
  sessionCreatedAt: Date;
};

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    (err as { code?: unknown }).code === "P2002"
  );
}

export class InterviewEvaluationRepository {
  async existsForSession(sessionId: string): Promise<boolean> {
    const row = await prisma.interviewEvaluation.findUnique({
      where: { sessionId },
      select: { id: true },
    });
    return row !== null;
  }

  /**
   * Saves the evaluation and its topic outcomes in one write. A session has at
   * most one evaluation: a second write (a retried job racing the first) is
   * ignored and reported as `"exists"`.
   */
  async create(
    params: CreateInterviewEvaluationParams,
  ): Promise<"created" | "exists"> {
    try {
      await prisma.interviewEvaluation.create({
        data: {
          sessionId: params.sessionId,
          userId: params.userId,
          level: params.level,
          rubric: params.rubric,
          questionsAnswered: params.questionsAnswered,
          questionsSkipped: params.questionsSkipped,
          endedEarly: params.endedEarly,
          topicOutcomes: {
            create: params.topics.map((topic) => ({
              userId: params.userId,
              theme: topic.theme,
              topicLabel: topic.topic,
              outcome: topic.outcome,
            })),
          },
        },
      });
      return "created";
    } catch (error) {
      if (isUniqueViolation(error)) {
        return "exists";
      }
      throw error;
    }
  }

  /**
   * Every evaluation of the user at the given levels whose session started at
   * or before `until`, oldest first: the history a score delta is computed
   * from. One row per interview, so this stays small.
   */
  async listScoringHistory(
    userId: number,
    params: { levels: InterviewLevel[]; until: Date },
  ): Promise<EvaluationScoringRow[]> {
    if (params.levels.length === 0) {
      return [];
    }

    const rows = await prisma.interviewEvaluation.findMany({
      where: {
        userId,
        level: { in: params.levels },
        session: { createdAt: { lte: params.until } },
      },
      select: {
        sessionId: true,
        level: true,
        rubric: true,
        questionsAnswered: true,
        endedEarly: true,
        session: { select: { createdAt: true } },
      },
      orderBy: { session: { createdAt: "asc" } },
    });

    return rows.map((row) => ({
      sessionId: row.sessionId,
      level: row.level,
      rubric: row.rubric,
      questionsAnswered: row.questionsAnswered,
      endedEarly: row.endedEarly,
      sessionCreatedAt: row.session.createdAt,
    }));
  }
}
