import prisma from "@/infrastructure/database";
import type { FlashcardField } from "@/modules/review-items/validations/flashcard-schemas";

export type FlashcardReviewRecord = {
  reviewItemId: string;
  field: FlashcardField;
  intervalDays: number;
  dueAt: Date;
  lastReviewedAt: Date;
};

export type SaveFlashcardReviewParams = {
  intervalDays: number;
  dueAt: Date;
  reviewedAt: Date;
};

export class FlashcardReviewRepository {
  async listByUserId(userId: number): Promise<FlashcardReviewRecord[]> {
    const rows = await prisma.flashcardReview.findMany({ where: { userId } });
    return rows.map((row) => ({
      reviewItemId: row.reviewItemId,
      field: row.field as FlashcardField,
      intervalDays: row.intervalDays,
      dueAt: row.dueAt,
      lastReviewedAt: row.lastReviewedAt,
    }));
  }

  async findOne(
    userId: number,
    reviewItemId: string,
    field: FlashcardField,
  ): Promise<FlashcardReviewRecord | null> {
    const row = await prisma.flashcardReview.findUnique({
      where: {
        userId_reviewItemId_field: { userId, reviewItemId, field },
      },
    });
    return row
      ? {
          reviewItemId: row.reviewItemId,
          field: row.field as FlashcardField,
          intervalDays: row.intervalDays,
          dueAt: row.dueAt,
          lastReviewedAt: row.lastReviewedAt,
        }
      : null;
  }

  async save(
    userId: number,
    reviewItemId: string,
    field: FlashcardField,
    params: SaveFlashcardReviewParams,
  ): Promise<FlashcardReviewRecord> {
    const data = {
      intervalDays: params.intervalDays,
      dueAt: params.dueAt,
      lastReviewedAt: params.reviewedAt,
    };
    const row = await prisma.flashcardReview.upsert({
      where: {
        userId_reviewItemId_field: { userId, reviewItemId, field },
      },
      create: { userId, reviewItemId, field, ...data },
      update: data,
    });
    return {
      reviewItemId: row.reviewItemId,
      field: row.field as FlashcardField,
      intervalDays: row.intervalDays,
      dueAt: row.dueAt,
      lastReviewedAt: row.lastReviewedAt,
    };
  }
}
