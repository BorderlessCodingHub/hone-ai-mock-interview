import prisma from "@/infrastructure/database";
import type { ReviewItemRecord } from "@/modules/interview/types/review-item-record";
import type { ReviewPriority } from "@/modules/interview/validations/interview-schemas";
import type { ReviewItemForThemeClassification } from "@/modules/review-items/prompts/review-item-theme-classifier-prompt";
import type {
  IReviewItemThemeStore,
  ListWithoutThemeParams,
} from "@/modules/review-items/protocols/review-item-theme-store";
import type { Theme } from "@/shared/interview-themes/interview-themes";
import type {
  ReviewItem as PrismaReviewItem,
  ReviewItemStatus,
} from "../../../../prisma/generated/client";

export type UpdateReviewItemByIdParams = {
  status: ReviewItemStatus;
  priority?: ReviewPriority;
  learnedAt: Date | null;
};

export type UpsertReviewItemParams = {
  userId: number;
  sessionId: string;
  topic: string;
  angle: string;
  /** One of THEMES; null/absent leaves a stored theme as it is. */
  theme?: string | null;
  description: string;
  priority: ReviewPriority;
  /** The interviewer question behind the gap; null/absent when unknown. */
  sourceQuestion?: string | null;
};

function normalizeLabel(value: string): string {
  return value.toLowerCase();
}

function toReviewItemRecord(row: PrismaReviewItem): ReviewItemRecord {
  return {
    id: row.id,
    userId: row.userId,
    sessionId: row.sessionId,
    topic: row.topic,
    angle: row.angle,
    theme: row.theme,
    description: row.description,
    priority: row.priority as ReviewPriority,
    sourceQuestion: row.sourceQuestion,
    weakAnswerId: row.weakAnswerId,
    status: row.status,
    learnedAt: row.learnedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

const PAIR_SIMILARITY_THRESHOLD = 0.7;

export type ListRelevantForGenerationParams = {
  /** Free-text phrases from the interview the items are ranked against. */
  queries: string[];
  /** Maximum number of items returned. */
  limit: number;
  /**
   * How many open items (highest priority first, then most recently updated)
   * are always kept, whatever their relevance, so active topics stay visible.
   */
  pinnedLimit: number;
};

export class ReviewRepository implements IReviewItemThemeStore {
  async listByUserId(userId: number): Promise<ReviewItemRecord[]> {
    const rows = await prisma.reviewItem.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
    });
    return rows.map(toReviewItemRecord);
  }

  /**
   * The user's review items most related to an interview, at most `limit`.
   *
   * Each item is scored by the best pg_trgm `word_similarity` of its topic and
   * of its angle against any of the query phrases (both weighted equally, so
   * an item scores 1 when both appear in the same phrase). The `pinnedLimit`
   * open items with the highest priority come first; the remaining slots go
   * to the highest scores, ties broken by the most recent update. A user with
   * `limit` items or fewer gets all of them. The result is ordered by
   * `updatedAt` desc, like `listByUserId`.
   */
  async listRelevantForGeneration(
    userId: number,
    params: ListRelevantForGenerationParams,
  ): Promise<ReviewItemRecord[]> {
    const limit = Math.max(0, Math.floor(params.limit));
    if (limit === 0) {
      return [];
    }
    const pinnedLimit = Math.max(0, Math.floor(params.pinnedLimit));

    const rows = await prisma.$queryRaw<ReviewItemRecord[]>`
      WITH queries AS (
        SELECT unnest(${params.queries}::text[]) AS query
      ),
      ranked AS (
        SELECT
          item.*,
          COALESCE(
            (
              SELECT MAX(
                0.5 * word_similarity(item."topic", queries.query)
                + 0.5 * word_similarity(item."angle", queries.query)
              )
              FROM queries
            ),
            0
          ) AS relevance,
          CASE
            WHEN item."status" = 'active' THEN ROW_NUMBER() OVER (
              PARTITION BY item."status"
              ORDER BY
                CASE item."priority"
                  WHEN 'high' THEN 0
                  WHEN 'medium' THEN 1
                  ELSE 2
                END,
                item."updated_at" DESC
            )
          END AS pin_rank
        FROM "review_items" AS item
        WHERE item."user_id" = ${userId}
      )
      SELECT
        "id",
        "user_id" AS "userId",
        "session_id" AS "sessionId",
        "topic",
        "angle",
        "theme",
        "description",
        "priority"::text AS "priority",
        "source_question" AS "sourceQuestion",
        "weak_answer_id" AS "weakAnswerId",
        "status"::text AS "status",
        "learned_at" AS "learnedAt",
        "created_at" AS "createdAt",
        "updated_at" AS "updatedAt"
      FROM ranked
      ORDER BY
        COALESCE(pin_rank <= ${pinnedLimit}, false) DESC,
        relevance DESC,
        "updated_at" DESC,
        "id"
      LIMIT ${limit}
    `;

    return rows.sort(
      (a, b) =>
        b.updatedAt.getTime() - a.updatedAt.getTime() ||
        a.id.localeCompare(b.id),
    );
  }

  async existsByIdAndUserId(id: string, userId: number): Promise<boolean> {
    const count = await prisma.reviewItem.count({ where: { id, userId } });
    return count > 0;
  }

  async deleteByIdAndUserId(id: string, userId: number): Promise<boolean> {
    const result = await prisma.reviewItem.deleteMany({
      where: { id, userId },
    });
    return result.count > 0;
  }

  async findActiveByIdsAndUserId(
    userId: number,
    ids: string[],
  ): Promise<ReviewItemRecord[]> {
    if (ids.length === 0) {
      return [];
    }

    const rows = await prisma.reviewItem.findMany({
      where: {
        userId,
        id: { in: ids },
        status: "active",
      },
    });
    return rows.map(toReviewItemRecord);
  }

  async findByUserIdAndTopicAngleCaseInsensitive(
    userId: number,
    topic: string,
    angle: string,
  ): Promise<ReviewItemRecord | null> {
    const row = await prisma.reviewItem.findFirst({
      where: {
        userId,
        topic: normalizeLabel(topic),
        angle: normalizeLabel(angle),
      },
    });
    return row ? toReviewItemRecord(row) : null;
  }

  /** @deprecated Prefer findByUserIdAndTopicAngleCaseInsensitive */
  async findByUserIdAndTopicCaseInsensitive(
    userId: number,
    topic: string,
  ): Promise<ReviewItemRecord | null> {
    const row = await prisma.reviewItem.findFirst({
      where: {
        userId,
        topic: normalizeLabel(topic),
      },
    });
    return row ? toReviewItemRecord(row) : null;
  }

  async findSimilarByUserIdAndTopicAngle(
    userId: number,
    topic: string,
    angle: string,
    threshold: number = PAIR_SIMILARITY_THRESHOLD,
  ): Promise<ReviewItemRecord | null> {
    const normalizedTopic = normalizeLabel(topic);
    const normalizedAngle = normalizeLabel(angle);
    const searchPhrase = `${normalizedTopic} ${normalizedAngle}`;
    const matches = await prisma.$queryRaw<PrismaReviewItem[]>`
      SELECT *
      FROM "review_items"
      WHERE "user_id" = ${userId}
        AND similarity("topic" || ' ' || "angle", ${searchPhrase}) >= ${threshold}
      ORDER BY similarity("topic" || ' ' || "angle", ${searchPhrase}) DESC
      LIMIT 1
    `;

    const row = matches[0];
    return row ? toReviewItemRecord(row) : null;
  }

  /** @deprecated Prefer findSimilarByUserIdAndTopicAngle */
  async findSimilarByUserIdAndTopic(
    userId: number,
    topic: string,
    threshold: number = PAIR_SIMILARITY_THRESHOLD,
  ): Promise<ReviewItemRecord | null> {
    const normalizedTopic = normalizeLabel(topic);
    const matches = await prisma.$queryRaw<PrismaReviewItem[]>`
      SELECT *
      FROM "review_items"
      WHERE "user_id" = ${userId}
        AND similarity("topic", ${normalizedTopic}) >= ${threshold}
      ORDER BY similarity("topic", ${normalizedTopic}) DESC
      LIMIT 1
    `;

    const row = matches[0];
    return row ? toReviewItemRecord(row) : null;
  }

  async updateByIdAndUserId(
    id: string,
    userId: number,
    params: UpdateReviewItemByIdParams,
  ): Promise<ReviewItemRecord | null> {
    const result = await prisma.reviewItem.updateMany({
      where: { id, userId },
      data: {
        status: params.status,
        ...(params.priority !== undefined && { priority: params.priority }),
        learnedAt: params.learnedAt,
        updatedAt: new Date(),
      },
    });

    if (result.count === 0) {
      return null;
    }

    const row = await prisma.reviewItem.findFirst({
      where: { id, userId },
    });
    return row ? toReviewItemRecord(row) : null;
  }

  /** Items of one interview that are not linked to a weak answer yet. */
  async listUnlinkedByUserIdAndSessionId(
    userId: number,
    sessionId: string,
  ): Promise<ReviewItemRecord[]> {
    const rows = await prisma.reviewItem.findMany({
      where: { userId, sessionId, weakAnswerId: null },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
    return rows.map(toReviewItemRecord);
  }

  /** All items of one interview (linked or not), oldest first. */
  async listByUserIdAndSessionId(
    userId: number,
    sessionId: string,
  ): Promise<ReviewItemRecord[]> {
    const rows = await prisma.reviewItem.findMany({
      where: { userId, sessionId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
    return rows.map(toReviewItemRecord);
  }

  /**
   * Items without a theme across all users, by id (keyset cursor), for the
   * theme backfill. Only the fields the classifier reads.
   */
  async listWithoutTheme(
    params: ListWithoutThemeParams,
  ): Promise<ReviewItemForThemeClassification[]> {
    return prisma.reviewItem.findMany({
      where: {
        theme: null,
        ...(params.afterId ? { id: { gt: params.afterId } } : {}),
      },
      orderBy: { id: "asc" },
      take: params.limit,
      select: { id: true, topic: true, angle: true, description: true },
    });
  }

  /**
   * Sets the theme only while it is null: a stored theme is never replaced,
   * and `updatedAt` is left alone so the study list order does not change.
   */
  async setThemeIfMissing(id: string, theme: Theme): Promise<boolean> {
    // Raw SQL: Prisma would bump the @updatedAt column on any update.
    const count = await prisma.$executeRaw`
      UPDATE "review_items"
      SET "theme" = ${theme}
      WHERE "id" = ${id} AND "theme" IS NULL`;
    return count > 0;
  }

  /**
   * Links an item to a weak answer of the same user, only while it has no
   * link: a link is never replaced, and `updatedAt` is left alone so the
   * study list order does not change.
   */
  async linkWeakAnswer(
    id: string,
    userId: number,
    weakAnswerId: string,
  ): Promise<boolean> {
    // Raw SQL: Prisma would bump the @updatedAt column on any update.
    const count = await prisma.$executeRaw`
      UPDATE "review_items"
      SET "weak_answer_id" = ${weakAnswerId}
      WHERE "id" = ${id} AND "user_id" = ${userId} AND "weak_answer_id" IS NULL`;
    return count > 0;
  }

  async upsert(params: UpsertReviewItemParams): Promise<ReviewItemRecord> {
    const { userId, sessionId, description, priority } = params;
    const topic = normalizeLabel(params.topic);
    const angle = normalizeLabel(params.angle);

    const row = await prisma.reviewItem.upsert({
      where: {
        userId_topic_angle: { userId, topic, angle },
      },
      create: {
        userId,
        sessionId,
        topic,
        angle,
        theme: params.theme ?? null,
        description,
        priority,
        sourceQuestion: params.sourceQuestion ?? null,
      },
      update: {
        sessionId,
        description,
        priority,
        ...(params.theme ? { theme: params.theme } : {}),
        // A new interview: the question and the weak-answer link are its own.
        sourceQuestion: params.sourceQuestion ?? null,
        weakAnswerId: null,
      },
    });
    return toReviewItemRecord(row);
  }
}
