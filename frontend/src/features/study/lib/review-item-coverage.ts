/**
 * How far a review session got with one topic:
 * - `answered`: at least one real answer, so it was evaluated and is applied;
 * - `skipped`: the candidate skipped it (no suggestion, not applied);
 * - `not_answered`: the session ended before any answer (not applied).
 * Items cached before these fields existed read as answered.
 */
export type ReviewItemCoverage = "answered" | "skipped" | "not_answered";

export function getReviewItemCoverage(item: {
  skipped?: boolean;
  answered?: boolean;
}): ReviewItemCoverage {
  if (item.skipped) return "skipped";
  if (item.answered === false) return "not_answered";
  return "answered";
}

/** Whether the item goes in the apply payload (and gets apply controls). */
export function isApplicableReviewItem(item: {
  skipped?: boolean;
  answered?: boolean;
}): boolean {
  return getReviewItemCoverage(item) === "answered";
}
