import { z } from "zod";

import {
  isTheme,
  themeSchema,
} from "@/shared/interview-themes/interview-themes";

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

/** A validated evaluation (counts and early end come from code). */
export const interviewEvaluationGeneratorOutputSchema = z.object({
  rubric: rubricSchema,
  topics: z.array(evaluationTopicSchema).max(MAX_EVALUATION_TOPICS),
});

const modelCriterionScoreSchema = rubricCriterionScoreSchema.extend({
  evidence: z.string(),
});

/**
 * What the model is asked to return. Looser than the stored shape on text
 * lengths, topic count and theme, so one long sentence or one invented theme
 * does not throw away the whole evaluation: `normalizeEvaluationOutput`
 * trims those. Scores stay strict.
 */
export const interviewEvaluationModelOutputSchema = z.object({
  rubric: z.object({
    answersTheQuestion: modelCriterionScoreSchema,
    evidenceAndImpact: modelCriterionScoreSchema,
    tradeOffs: modelCriterionScoreSchema,
    technicalDepth: modelCriterionScoreSchema,
    structureAndClarity: modelCriterionScoreSchema,
  }),
  topics: z.array(
    z.object({
      theme: z.string(),
      topic: z.string(),
      outcome: topicOutcomeSchema,
    }),
  ),
});

/**
 * The schema sent to the model: the same shape, with theme as the THEMES enum.
 * OpenAI strict json_schema then cannot return another theme; the output is
 * still parsed with the looser schema above and normalized.
 */
export const interviewEvaluationStructuredOutputSchema =
  interviewEvaluationModelOutputSchema.extend({
    topics: z.array(
      z.object({
        theme: themeSchema,
        topic: z.string(),
        outcome: topicOutcomeSchema,
      }),
    ),
  });

export type InterviewEvaluationModelOutput = z.infer<
  typeof interviewEvaluationModelOutputSchema
>;

const MAX_EVIDENCE_LENGTH = 400;
const MAX_TOPIC_LENGTH = 80;

/**
 * Turns the model output into a valid evaluation: evidence and topic labels
 * are cut to their limits, topics with a theme outside THEMES (or no label)
 * are dropped, and at most MAX_EVALUATION_TOPICS are kept.
 */
export function normalizeEvaluationOutput(
  raw: InterviewEvaluationModelOutput,
): InterviewEvaluationGeneratorOutput {
  const rubric = Object.fromEntries(
    RUBRIC_CRITERIA.map((criterion) => [
      criterion,
      {
        score: raw.rubric[criterion].score,
        evidence: raw.rubric[criterion].evidence
          .trim()
          .slice(0, MAX_EVIDENCE_LENGTH),
      },
    ]),
  );
  const topics = raw.topics
    .map((topic) => ({
      theme: topic.theme.trim(),
      topic: topic.topic.trim().slice(0, MAX_TOPIC_LENGTH).trim(),
      outcome: topic.outcome,
    }))
    .filter((topic) => topic.topic.length > 0 && isTheme(topic.theme))
    .slice(0, MAX_EVALUATION_TOPICS);

  return interviewEvaluationGeneratorOutputSchema.parse({ rubric, topics });
}

export type RubricCriterionScore = z.infer<typeof rubricCriterionScoreSchema>;
export type Rubric = z.infer<typeof rubricSchema>;
export type TopicOutcome = z.infer<typeof topicOutcomeSchema>;
export type EvaluationTopic = z.infer<typeof evaluationTopicSchema>;
export type InterviewEvaluationGeneratorOutput = z.infer<
  typeof interviewEvaluationGeneratorOutputSchema
>;
