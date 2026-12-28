/**
 * The five criteria every answer is evaluated on. The keys match the backend
 * rubric; the anchors are the ids on /how-to-do-well, so feedback and the
 * dashboard can deep-link to one criterion.
 */
export const CRITERIA = [
  "answersTheQuestion",
  "evidenceAndImpact",
  "tradeOffs",
  "technicalDepth",
  "structureAndClarity",
] as const;

export type Criterion = (typeof CRITERIA)[number];

export const CRITERION_ANCHORS: Record<Criterion, string> = {
  answersTheQuestion: "answers-the-question",
  evidenceAndImpact: "evidence",
  tradeOffs: "trade-offs",
  technicalDepth: "depth",
  structureAndClarity: "structure",
};

export const HOW_TO_DO_WELL_PATH = "/how-to-do-well";

/** Link to one criterion on the guide page. */
export function criterionHref(criterion: Criterion): string {
  return `${HOW_TO_DO_WELL_PATH}#${CRITERION_ANCHORS[criterion]}`;
}
