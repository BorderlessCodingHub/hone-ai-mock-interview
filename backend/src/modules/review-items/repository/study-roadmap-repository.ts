import prisma from "@/infrastructure/database";
import type {
  StudyRoadmapArgument,
  StudyRoadmapInput,
} from "@/modules/review-items/validations/study-roadmap-schemas";
import type { StudyRoadmapProgress as PrismaStudyRoadmap } from "../../../../prisma/generated/client";

export type StudyRoadmapRecord = Omit<StudyRoadmapInput, "argument"> & {
  argument: StudyRoadmapArgument;
  reviewItemId: string;
  updatedAt: Date;
};

function toRecord(row: PrismaStudyRoadmap): StudyRoadmapRecord {
  return {
    reviewItemId: row.reviewItemId,
    done: {
      watch: row.watchDone,
      understand: row.understandDone,
      notes: row.notesDone,
      alone: row.aloneDone,
      practice: row.practiceDone,
    },
    notes: {
      definition: row.definitionNote,
      example: row.exampleNote,
      tradeOff: row.tradeOffNote,
    },
    argument: {
      direct: row.argumentDirect,
      evidence: row.argumentEvidence,
      tradeOff: row.argumentTradeOff,
      whenNot: row.argumentWhenNot,
    },
    updatedAt: row.updatedAt,
  };
}

function toColumns(input: StudyRoadmapInput) {
  return {
    watchDone: input.done.watch,
    understandDone: input.done.understand,
    notesDone: input.done.notes,
    aloneDone: input.done.alone,
    practiceDone: input.done.practice,
    definitionNote: input.notes.definition,
    exampleNote: input.notes.example,
    tradeOffNote: input.notes.tradeOff,
    // Absent from older clients: the stored argument is kept.
    ...(input.argument && {
      argumentDirect: input.argument.direct,
      argumentEvidence: input.argument.evidence,
      argumentTradeOff: input.argument.tradeOff,
      argumentWhenNot: input.argument.whenNot,
    }),
  };
}

export class StudyRoadmapRepository {
  async findByUserIdAndReviewItemId(
    userId: number,
    reviewItemId: string,
  ): Promise<StudyRoadmapRecord | null> {
    const row = await prisma.studyRoadmapProgress.findUnique({
      where: { userId_reviewItemId: { userId, reviewItemId } },
    });
    return row ? toRecord(row) : null;
  }

  /** Every roadmap the user saved, in one query (for the items list). */
  async listByUserId(userId: number): Promise<StudyRoadmapRecord[]> {
    const rows = await prisma.studyRoadmapProgress.findMany({
      where: { userId },
    });
    return rows.map(toRecord);
  }

  async upsert(
    userId: number,
    reviewItemId: string,
    input: StudyRoadmapInput,
  ): Promise<StudyRoadmapRecord> {
    const columns = toColumns(input);
    const row = await prisma.studyRoadmapProgress.upsert({
      where: { userId_reviewItemId: { userId, reviewItemId } },
      create: { userId, reviewItemId, ...columns },
      update: columns,
    });
    return toRecord(row);
  }
}
