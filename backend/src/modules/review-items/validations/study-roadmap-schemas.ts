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

/** "Build your answer": the four short parts of the user's own argument. */
export const studyRoadmapArgumentSchema = z.object({
  direct: noteSchema,
  evidence: noteSchema,
  tradeOff: noteSchema,
  whenNot: noteSchema,
});

export const EMPTY_STUDY_ROADMAP_ARGUMENT = {
  direct: "",
  evidence: "",
  tradeOff: "",
  whenNot: "",
} as const;

/**
 * The whole roadmap of one review item; a PUT replaces what is stored.
 * `argument` is optional so older clients, which do not send it, keep the
 * stored argument instead of erasing it.
 */
export const putStudyRoadmapSchema = z.object({
  done: studyRoadmapDoneSchema,
  notes: studyRoadmapNotesSchema,
  argument: studyRoadmapArgumentSchema.optional(),
});

export const studyRoadmapResponseSchema = z.object({
  done: studyRoadmapDoneSchema,
  notes: studyRoadmapNotesSchema,
  argument: studyRoadmapArgumentSchema,
  updatedAt: z.iso.datetime(),
});

export const getStudyRoadmapResponseSchema = z.object({
  /** Null until the user saves something for this item. */
  roadmap: studyRoadmapResponseSchema.nullable(),
});

export type StudyRoadmapInput = z.infer<typeof putStudyRoadmapSchema>;
export type StudyRoadmapArgument = z.infer<typeof studyRoadmapArgumentSchema>;
export type StudyRoadmapResponse = z.infer<typeof studyRoadmapResponseSchema>;
export type GetStudyRoadmapResponse = z.infer<
  typeof getStudyRoadmapResponseSchema
>;
