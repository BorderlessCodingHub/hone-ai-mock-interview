import type { SessionEvaluation } from "@/types/interview";

/** True when the evaluation has a score, so the feedback page shows the ring. */
export function hasScore(
  evaluation: SessionEvaluation | null | undefined,
): boolean {
  return evaluation?.score != null && evaluation.band != null;
}
