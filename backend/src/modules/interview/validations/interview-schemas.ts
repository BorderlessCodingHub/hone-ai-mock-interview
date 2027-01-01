import { z } from "zod";

import { CANDIDATE_ACTIONS } from "@/modules/interview/constants/candidate-actions";
import { interviewLocaleSchema } from "@/shared";
import { themeSchema } from "@/shared/interview-themes/interview-themes";

export const interviewLevelSchema = z.enum(["entry", "mid", "senior"]);

/** Turn count is user-chosen, independent of level; these are its bounds. */
export const MIN_INTERVIEW_TURNS = 3;
export const MAX_INTERVIEW_TURNS = 20;

export const createSessionSchema = z.object({
  resumeId: z.uuid({ message: "Invalid resume ID" }),
  level: interviewLevelSchema,
  interviewLocale: interviewLocaleSchema,
  jobDescription: z
    .string()
    .trim()
    .max(5_000, "Job description is too long")
    .optional(),
  turns: z.coerce
    .number()
    .int()
    .min(MIN_INTERVIEW_TURNS)
    .max(MAX_INTERVIEW_TURNS),
});

export const listSessionsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  // Default is high (not 10, unlike review-sessions) because existing callers
  // that don't paginate (dashboard, feedback, interview chat) rely on getting
  // back effectively "all" of a user's sessions from an unparameterized call.
  limit: z.coerce.number().int().min(1).max(50).default(50),
});

export const listMessagesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  before: z.uuid().optional(),
});

/**
 * `action` defaults to "answer". `content` is required only for answers; for
 * repeat / skip / end it is optional and ignored.
 */
export const streamActionSchema = z.enum(CANDIDATE_ACTIONS);

export const streamMessageSchema = z
  .object({
    content: z
      .string()
      .trim()
      .max(10_000, "Message content is too long")
      .optional(),
    interviewLocale: interviewLocaleSchema,
    action: streamActionSchema.default("answer"),
    /**
     * Client-generated UUID of this turn, reused when the same turn is sent
     * again (e.g. after a dropped connection): a completed turn is replayed,
     * never answered twice. Optional for older clients.
     */
    turnId: z.uuid("turnId must be a UUID").optional(),
  })
  .superRefine((value, ctx) => {
    if (value.action === "answer" && !value.content) {
      ctx.addIssue({
        code: "custom",
        path: ["content"],
        message: "Message content is required",
      });
    }
  });

export const reviewPrioritySchema = z.enum(["low", "medium", "high"]);

const reviewItemSchema = z.object({
  topic: z.string().trim().min(1, "Topic is required"),
  angle: z.string().trim().min(1, "Angle is required"),
  // Parsed as a plain string, not the THEMES enum: an unknown theme becomes
  // null in the generator node instead of failing the whole review. The model
  // itself gets the enum (reviewItemsGeneratorModelOutputSchema).
  theme: z.string().trim().nullish(),
  description: z.string().trim().min(1, "Description is required"),
  priority: reviewPrioritySchema,
  // The interviewer question that exposed the gap, used only to link the item
  // to its weak answer. Optional: a missing question never fails the review.
  question: z.string().trim().nullish(),
});

export const reviewItemsGeneratorOutputSchema = z.object({
  items: z.array(reviewItemSchema),
});

/**
 * The schema sent to the model. withStructuredOutput uses OpenAI strict
 * json_schema, so theme can only be one of THEMES; the output is still parsed
 * with the looser reviewItemsGeneratorOutputSchema and checked with isTheme.
 */
export const reviewItemsGeneratorModelOutputSchema = z.object({
  items: z.array(reviewItemSchema.extend({ theme: themeSchema })),
});

export const answerEvaluationSchema = z.enum([
  "incorrect",
  "incomplete",
  "insufficient",
  "satisfactory",
]);

const weakAnswerItemSchema = z.object({
  question: z.string().trim().min(1, "Question is required"),
  userAnswer: z.string().trim().min(1, "User answer is required"),
  evaluation: answerEvaluationSchema,
  feedback: z.string().trim().min(1, "Feedback is required"),
  topic: z.string().trim().min(1, "Topic is required"),
  priority: reviewPrioritySchema,
  // Guidance bullets for a stronger answer. Optional and cleaned up in code
  // (see normalizeStrongerAnswer), so a missing or odd value never fails the
  // whole grading.
  strongerAnswer: z.array(z.string()).nullish(),
});

/** At most this many bullets of at most this many characters are kept. */
export const MAX_STRONGER_ANSWER_BULLETS = 5;
export const MAX_STRONGER_ANSWER_BULLET_LENGTH = 280;

/** Trimmed, non-empty bullets, capped in count and length. */
export function normalizeStrongerAnswer(
  bullets: readonly string[] | null | undefined,
): string[] {
  if (!Array.isArray(bullets)) return [];
  return bullets
    .filter((bullet): bullet is string => typeof bullet === "string")
    .map((bullet) =>
      bullet
        .replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "")
        .trim()
        .slice(0, MAX_STRONGER_ANSWER_BULLET_LENGTH),
    )
    .filter((bullet) => bullet.length > 0)
    .slice(0, MAX_STRONGER_ANSWER_BULLETS);
}

export const weakAnswersGeneratorOutputSchema = z.object({
  items: z.array(weakAnswerItemSchema),
});

const topicCoverageItemSchema = z.object({
  topic: z.string().trim().min(1).max(120),
  angle: z.string().trim().min(1).max(200),
});

export const topicCoverageGeneratorOutputSchema = z.object({
  items: z.array(topicCoverageItemSchema).max(8),
});

export const feedbackRatingSchema = z.enum(["up", "down"]);

export const submitFeedbackSchema = z.object({
  rating: feedbackRatingSchema,
  comment: z.string().max(1000).optional(),
});

export type InterviewLevel = z.infer<typeof interviewLevelSchema>;
export type CreateSessionInput = z.infer<typeof createSessionSchema>;
export type ListSessionsQuery = z.infer<typeof listSessionsQuerySchema>;
export type StreamAction = z.infer<typeof streamActionSchema>;
export type StreamMessageInput = z.infer<typeof streamMessageSchema>;
export type ListMessagesQuery = z.infer<typeof listMessagesQuerySchema>;
export type ReviewPriority = z.infer<typeof reviewPrioritySchema>;
export type ReviewItemsGeneratorOutput = z.infer<
  typeof reviewItemsGeneratorOutputSchema
>;
export type AnswerEvaluation = z.infer<typeof answerEvaluationSchema>;
export type WeakAnswerItem = z.infer<typeof weakAnswerItemSchema>;
export type WeakAnswersGeneratorOutput = z.infer<
  typeof weakAnswersGeneratorOutputSchema
>;
export type TopicCoverageItem = z.infer<typeof topicCoverageItemSchema>;
export type TopicCoverageGeneratorOutput = z.infer<
  typeof topicCoverageGeneratorOutputSchema
>;
export type FeedbackRating = z.infer<typeof feedbackRatingSchema>;
export type SubmitFeedbackInput = z.infer<typeof submitFeedbackSchema>;
