import { z } from "zod";

import { themeSchema } from "@/shared/interview-themes/interview-themes";

/**
 * The five answer-habit criteria of the post-interview rubric, in display
 * order. Independent of topic: they describe how the candidate answers.
 */
export const RUBRIC_CRITERIA = [
  "answersTheQuestion",
  "evidenceAndImpact",
  "tradeOffs",
  "technicalDepth",
  "structureAndClarity",
] as const;

export type RubricCriterion = (typeof RUBRIC_CRITERIA)[number];

export const RUBRIC_MIN_SCORE = 1;
export const RUBRIC_MAX_SCORE = 5;

export const rubricCriterionScoreSchema = z.object({
  /** 1-5, or null when the transcript holds too little evidence to judge. */
  score: z
    .number()
    .int()
    .min(RUBRIC_MIN_SCORE)
    .max(RUBRIC_MAX_SCORE)
    .nullable(),
  /** One short sentence quoting or paraphrasing the transcript. */
  evidence: z.string().trim().max(400),
});

export const rubricSchema = z.object({
  answersTheQuestion: rubricCriterionScoreSchema,
  evidenceAndImpact: rubricCriterionScoreSchema,
  tradeOffs: rubricCriterionScoreSchema,
  technicalDepth: rubricCriterionScoreSchema,
  structureAndClarity: rubricCriterionScoreSchema,
});

export const TOPIC_OUTCOMES = [
  "covered",
  "partial",
  "missed",
  "skipped",
] as const;

export const topicOutcomeSchema = z.enum(TOPIC_OUTCOMES);

export const MAX_EVALUATION_TOPICS = 12;

export const evaluationTopicSchema = z.object({
  theme: themeSchema,
  topic: z.string().trim().min(1).max(80),
  outcome: topicOutcomeSchema,
});

/** What the evaluation model returns (counts and early end come from code). */
export const interviewEvaluationGeneratorOutputSchema = z.object({
  rubric: rubricSchema,
  topics: z.array(evaluationTopicSchema).max(MAX_EVALUATION_TOPICS),
});

export type RubricCriterionScore = z.infer<typeof rubricCriterionScoreSchema>;
export type Rubric = z.infer<typeof rubricSchema>;
export type TopicOutcome = z.infer<typeof topicOutcomeSchema>;
export type EvaluationTopic = z.infer<typeof evaluationTopicSchema>;
export type InterviewEvaluationGeneratorOutput = z.infer<
  typeof interviewEvaluationGeneratorOutputSchema
>;
