import { CANDIDATE_ACTION_MARKERS } from "@/modules/interview/constants/candidate-actions";

/** Longest phrase kept per query; longer turns are cut. */
export const MAX_RELEVANCE_QUERY_CHARS = 2000;

/** Most phrases sent to the relevance search for one interview. */
export const MAX_RELEVANCE_QUERIES = 80;

const TURN_PREFIX = /^(ai|human): /;
const ACTION_MARKERS = Object.values(CANDIDATE_ACTION_MARKERS);

export type BuildReviewItemRelevanceQueriesParams = {
  /** Transcript as built by `formatInterviewTranscript`. */
  transcript: string;
  jobDescription?: string | null;
};

function toQuery(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed || ACTION_MARKERS.some((marker) => trimmed.startsWith(marker))) {
    return null;
  }
  return trimmed.slice(0, MAX_RELEVANCE_QUERY_CHARS);
}

/**
 * Phrases the user's existing review items are ranked against: each
 * interviewer question and candidate answer, then the job description.
 * UI action markers and transcript notes carry no subject and are dropped.
 */
export function buildReviewItemRelevanceQueries(
  params: BuildReviewItemRelevanceQueriesParams,
): string[] {
  const turns: string[][] = [];
  let current: string[] | null = null;

  for (const line of params.transcript.split(/\r?\n/)) {
    const match = TURN_PREFIX.exec(line);
    if (match) {
      current = [line.slice(match[0].length)];
      turns.push(current);
    } else if (line.startsWith("[note]")) {
      current = null;
    } else {
      current?.push(line);
    }
  }

  const queries = turns
    .map((turn) => toQuery(turn.join("\n")))
    .filter((query): query is string => query !== null);

  // The job description is kept even when the transcript fills the budget.
  const jobDescription = toQuery(params.jobDescription ?? "");
  const turnBudget = MAX_RELEVANCE_QUERIES - (jobDescription ? 1 : 0);
  const kept = queries.slice(0, turnBudget);
  return jobDescription ? [...kept, jobDescription] : kept;
}
