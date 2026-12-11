import type { SessionSummary } from "@/types/interview";

import { ApiError } from "../../../lib/api/api-error";

/** The interview still in progress that a new one would leave behind. */
export type OpenInterview = {
  /** The most recently started unfinished session. */
  session: SessionSummary;
  /** How many other unfinished sessions there are besides it. */
  moreCount: number;
};

/**
 * The newest unfinished interview among `sessions`, with how many other
 * unfinished ones there are; null when every interview is finished.
 */
export function findOpenInterview(
  sessions: readonly SessionSummary[],
): OpenInterview | null {
  const open = sessions.filter((s) => !s.isFinished);
  if (open.length === 0) return null;

  const newest = open.reduce((latest, s) =>
    Date.parse(s.createdAt) > Date.parse(latest.createdAt) ? s : latest,
  );
  return { session: newest, moreCount: open.length - 1 };
}

/**
 * What starting a new interview does: go straight ahead when nothing is in
 * progress, otherwise ask first about the open one.
 */
export type NewInterviewPlan =
  | { kind: "start" }
  | { kind: "confirm"; open: OpenInterview };

export function planNewInterview(
  sessions: readonly SessionSummary[],
): NewInterviewPlan {
  const open = findOpenInterview(sessions);
  return open ? { kind: "confirm", open } : { kind: "start" };
}

/**
 * The server refused to end an interview because it is already over (a 409
 * with no code; a turn still being answered carries `turn_in_progress`).
 * The list was stale: there is nothing left to finish.
 */
export function isAlreadyFinishedError(err: unknown): boolean {
  if (!(err instanceof ApiError) || err.status !== 409) return false;
  const body = err.body;
  const code =
    typeof body === "object" && body !== null
      ? (body as { code?: unknown }).code
      : undefined;
  return code === undefined || code === null;
}

/** The choices the open-interview dialog offers. */
export type OpenInterviewChoice = "continue" | "finish" | "startAnyway";

export type OpenInterviewChoiceDeps = {
  /** Close the dialog. */
  close: () => void;
  /** Go to the open interview. */
  continueInterview: (sessionId: string) => void;
  /** End the open interview (rejects when the server refuses). */
  finishInterview: (sessionId: string) => Promise<void>;
  /** The page's normal start flow (creates the new session). */
  startNew: () => void | Promise<void>;
};

/**
 * Runs one dialog choice. "continue" and "startAnyway" close the dialog
 * right away; "finish" keeps it open while the open interview ends, then
 * closes it and starts the new one. A failure to end it rejects with the
 * dialog still open and starts nothing.
 */
export async function runOpenInterviewChoice(
  choice: OpenInterviewChoice,
  sessionId: string,
  deps: OpenInterviewChoiceDeps,
): Promise<void> {
  switch (choice) {
    case "continue":
      deps.close();
      deps.continueInterview(sessionId);
      return;
    case "finish":
      await deps.finishInterview(sessionId);
      deps.close();
      await deps.startNew();
      return;
    case "startAnyway":
      deps.close();
      await deps.startNew();
      return;
  }
}
