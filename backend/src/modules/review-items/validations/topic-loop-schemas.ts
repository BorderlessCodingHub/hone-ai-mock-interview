import { reviewItemStatusSchema, reviewSessionStatusSchema } from "@/modules/review-sessions/validations/review-session-schemas";
import { z } from "zod";

/** The latest focused practice of one topic (a review session item). */
export const topicPracticeSchema = z.object({
  reviewSessionId: z.uuid(),
  sessionStatus: reviewSessionStatusSchema,
  /** The learner skipped the item: nothing to show but the attempt. */
  skipped: z.boolean(),
  /** What the learner answered, in order (actions left out). */
  turns: z.array(z.object({ question: z.string(), answer: z.string() })),
  wentWell: z.array(z.string()),
  workOn: z.array(z.string()),
  /** The evaluation's suggestion; null until the item is evaluated. */
  suggestedStatus: reviewItemStatusSchema.nullable(),
  createdAt: z.iso.datetime(),
});

export const topicLoopResponseSchema = z.object({
  practice: topicPracticeSchema.nullable(),
  /** At least one of the topic's flashcards was answered. */
  flashcardsReviewed: z.boolean(),
});

export type TopicPractice = z.infer<typeof topicPracticeSchema>;
export type TopicLoopResponse = z.infer<typeof topicLoopResponseSchema>;
