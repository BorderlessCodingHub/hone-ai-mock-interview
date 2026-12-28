import type { InterviewLevel } from "@/types/interview";

import { HOW_TO_DO_WELL_PATH } from "./criteria";

/** Interview levels in display order (the API values). */
export const LEVEL_ORDER: InterviewLevel[] = ["entry", "mid", "senior"];

/** Ids of the level cards on /how-to-do-well. */
export const LEVEL_ANCHORS: Record<InterviewLevel, string> = {
  entry: "level-entry",
  mid: "level-mid",
  senior: "level-senior",
};

/** Link to one level's card on the guide page. */
export function levelHref(level: InterviewLevel): string {
  return `${HOW_TO_DO_WELL_PATH}#${LEVEL_ANCHORS[level]}`;
}
