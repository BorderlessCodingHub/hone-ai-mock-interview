import type { SessionSummary } from "@/types/interview";

/** The tips stop showing from this many finished interviews on. */
export const GET_STARTED_TIPS_UNTIL = 3;

/** Shows the get-started tips while the user has fewer than 3 finished interviews. */
export function shouldShowGetStartedTips(sessions: SessionSummary[]): boolean {
  const finished = sessions.filter((session) => session.isFinished).length;
  return finished < GET_STARTED_TIPS_UNTIL;
}
