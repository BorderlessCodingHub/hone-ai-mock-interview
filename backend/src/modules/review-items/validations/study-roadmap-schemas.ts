import { z } from "zod";

/** Long enough for a few sentences; matches the limit the UI enforces. */
export const MAX_STUDY_NOTE_LENGTH = 2_000;

export const studyRoadmapDoneSchema = z.object({
  watch: z.boolean(),
  understand: z.boolean(),
  notes: z.boolean(),
  alone: z.boolean(),
  practice: z.boolean(),
});

const noteSchema = z.string().max(MAX_STUDY_NOTE_LENGTH);

export const studyRoadmapNotesSchema = z.object({
  definition: noteSchema,
  example: noteSchema,
  tradeOff: noteSchema,
});

/** The whole roadmap of one review item; a PUT replaces what is stored. */
export const putStudyRoadmapSchema = z.object({
  done: studyRoadmapDoneSchema,
  notes: studyRoadmapNotesSchema,
});

export const studyRoadmapResponseSchema = putStudyRoadmapSchema.extend({
  updatedAt: z.iso.datetime(),
});

export const getStudyRoadmapResponseSchema = z.object({
  /** Null until the user saves something for this item. */
  roadmap: studyRoadmapResponseSchema.nullable(),
});

export type StudyRoadmapInput = z.infer<typeof putStudyRoadmapSchema>;
export type StudyRoadmapResponse = z.infer<typeof studyRoadmapResponseSchema>;
export type GetStudyRoadmapResponse = z.infer<
  typeof getStudyRoadmapResponseSchema
>;
