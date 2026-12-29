import { z } from "zod";

/**
 * The cards of a review item: the automatic one, one per roadmap note, the
 * user's own argument ("Build your answer") and the interviewer's question
 * with the stronger-answer structure on the back.
 */
export const FLASHCARD_FIELDS = [
  "auto",
  "definition",
  "example",
  "trade_off",
  "argument",
  "question",
] as const;

export const flashcardFieldSchema = z.enum(FLASHCARD_FIELDS);

export const flashcardResultSchema = z.enum(["remembered", "forgot"]);

export const listFlashcardsQuerySchema = z.object({
  /**
   * The end of the user's local day: cards due before it count as due
   * today. Clamped to at most 36 h from now; defaults to now.
   */
  until: z.iso.datetime({ offset: true }).optional(),
});

export const answerFlashcardSchema = z.object({
  reviewItemId: z.string().min(1).max(64),
  field: flashcardFieldSchema,
  result: flashcardResultSchema,
});

export const flashcardScheduleSchema = z.object({
  reviewItemId: z.string(),
  field: flashcardFieldSchema,
  /** 0 for a card never answered. */
  intervalDays: z.number().int(),
  /** Null for a card never answered (due now). */
  dueAt: z.iso.datetime().nullable(),
});

export const listFlashcardsResponseSchema = z.object({
  /** Due cards: overdue first, then new ones. */
  cards: z.array(flashcardScheduleSchema),
  dueCount: z.number().int(),
  totalCards: z.number().int(),
  /** How many of the cards come from the user's notes. */
  noteCards: z.number().int(),
  /** When the next card that is not due yet becomes due. */
  nextDueAt: z.iso.datetime().nullable(),
});

export const answerFlashcardResponseSchema = z.object({
  card: flashcardScheduleSchema,
});

export type FlashcardField = z.infer<typeof flashcardFieldSchema>;
export type FlashcardResult = z.infer<typeof flashcardResultSchema>;
export type AnswerFlashcardInput = z.infer<typeof answerFlashcardSchema>;
export type FlashcardSchedule = z.infer<typeof flashcardScheduleSchema>;
export type ListFlashcardsResponse = z.infer<
  typeof listFlashcardsResponseSchema
>;
