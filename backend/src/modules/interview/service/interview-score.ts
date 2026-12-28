import {
  RUBRIC_CRITERIA,
  RUBRIC_MAX_SCORE,
  RUBRIC_MIN_SCORE,
  type Rubric,
  type RubricCriterion,
} from "@/modules/interview/validations/interview-evaluation-schemas";

/** 0-49 developing · 50-74 good · 75-100 ready for the interview. */
export type ScoreBand = "developing" | "good" | "ready";

/** Why an evaluated interview has no score. */
export type UnscoredReason = "too_short" | "ended_early" | "no_evidence";

export type InterviewScore = {
  /** 0-100, or null when the interview cannot be scored fairly. */
  score: number | null;
  band: ScoreBand | null;
  /** Criterion with the highest score (first in rubric order on a tie). */
  strongest: RubricCriterion | null;
  unscoredReason: UnscoredReason | null;
};

export type InterviewScoreMeta = {
  questionsAnswered: number;
  endedEarly: boolean;
};

/** Fewer answered questions than this is too little to score. */
export const MIN_ANSWERED_QUESTIONS_FOR_SCORE = 2;

export const SCORE_BAND_THRESHOLDS = { good: 50, ready: 75 } as const;

export function scoreBand(score: number): ScoreBand {
  if (score >= SCORE_BAND_THRESHOLDS.ready) return "ready";
  if (score >= SCORE_BAND_THRESHOLDS.good) return "good";
  return "developing";
}

function unscored(reason: UnscoredReason): InterviewScore {
  return { score: null, band: null, strongest: null, unscoredReason: reason };
}

/**
 * The interview score, computed in code from the 1-5 rubric so the same
 * evaluation always gives the same number: the mean of the criteria that have
 * a score, mapped to 0-100 with `(mean - 1) / 4 * 100`, rounded. Criteria
 * without evidence (null) stay out of the mean.
 */
export function computeInterviewScore(
  rubric: Rubric,
  meta: InterviewScoreMeta,
): InterviewScore {
  if (meta.endedEarly) return unscored("ended_early");
  if (meta.questionsAnswered < MIN_ANSWERED_QUESTIONS_FOR_SCORE) {
    return unscored("too_short");
  }

  let sum = 0;
  let count = 0;
  let strongest: RubricCriterion | null = null;
  let strongestScore = -Infinity;

  for (const criterion of RUBRIC_CRITERIA) {
    const value = rubric[criterion].score;
    if (value === null) continue;
    sum += value;
    count += 1;
    if (value > strongestScore) {
      strongestScore = value;
      strongest = criterion;
    }
  }

  if (count === 0) return unscored("no_evidence");

  const mean = sum / count;
  const range = RUBRIC_MAX_SCORE - RUBRIC_MIN_SCORE;
  const score = Math.round(((mean - RUBRIC_MIN_SCORE) / range) * 100);

  return { score, band: scoreBand(score), strongest, unscoredReason: null };
}
