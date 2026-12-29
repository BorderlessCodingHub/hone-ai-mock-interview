import { reviewPrioritySchema } from "@/modules/interview/validations/interview-schemas";
import { reviewItemStatusSchema } from "@/modules/review-sessions/validations/review-session-schemas";
import { studyRoadmapResponseSchema } from "@/modules/review-items/validations/study-roadmap-schemas";
import {
  answerEvaluationSchema,
} from "@/modules/interview/validations/interview-schemas";
import { z } from "zod";

/** The interview answer a study topic came from (see weak-answer-matcher). */
export const linkedWeakAnswerSchema = z.object({
  id: z.uuid(),
  /** The interviewer's question, verbatim (translated to the UI locale). */
  question: z.string(),
  /** The candidate's answer, verbatim and never translated. */
  userAnswer: z.string(),
  evaluation: answerEvaluationSchema,
  feedback: z.string(),
  topic: z.string(),
  /** Stronger-answer guidance bullets; empty for older answers. */
  strongerAnswer: z.array(z.string()),
});

export const reviewItemResponseSchema = z.object({
  id: z.uuid(),
  sessionId: z.uuid().nullable(),
  topic: z.string(),
  angle: z.string(),
  /** One of the fixed interview themes; null for older items. */
  theme: z.string().nullable(),
  description: z.string(),
  priority: reviewPrioritySchema,
  status: reviewItemStatusSchema,
  learnedAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  /**
   * The user's study roadmap of this item (null when nothing is saved).
   * Only the list includes it; other responses leave it out.
   */
  roadmap: studyRoadmapResponseSchema.nullable().optional(),
  /**
   * The weak answer this topic came from: the stored link, or for older
   * items a strict match made on read (never a guess). Null when there is
   * none. Only the list includes it.
   */
  weakAnswer: linkedWeakAnswerSchema.nullable().optional(),
});

export const listReviewItemsResponseSchema = z.object({
  reviewItems: z.array(reviewItemResponseSchema),
});

export const patchReviewItemSchema = z.object({
  status: reviewItemStatusSchema,
});

export const listReviewItemsQuerySchema = z.object({
  status: z.enum(["active", "learned", "all"]).default("active"),
});

export type ReviewItemResponse = z.infer<typeof reviewItemResponseSchema>;
export type LinkedWeakAnswer = z.infer<typeof linkedWeakAnswerSchema>;
export type ListReviewItemsResponse = z.infer<
  typeof listReviewItemsResponseSchema
>;
export type PatchReviewItemInput = z.infer<typeof patchReviewItemSchema>;
export type ListReviewItemsQuery = z.infer<typeof listReviewItemsQuerySchema>;
