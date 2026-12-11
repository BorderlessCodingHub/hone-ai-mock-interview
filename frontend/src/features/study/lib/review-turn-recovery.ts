import { REPLY_STALL_TIMEOUT_MS } from "../../interview/lib/connection-status";

/** Pause between resume attempts while the server is still on the turn. */
export const RESUME_RETRY_MS = 3_000;

/**
 * A resume (the stream again, without the answer) refused with 409 means
 * the server is still writing that reply: ask again shortly, but only until
 * the stall timeout, then offer Resume.
 */
export function shouldRetryResume(
  startedAt: number,
  now: number,
  timeoutMs = REPLY_STALL_TIMEOUT_MS,
): boolean {
  return now - startedAt + RESUME_RETRY_MS < timeoutMs;
}

/** Whether the session holds the lost turn's answer (see isAnswerSaved). */
export type AnswerCheck = "saved" | "missing" | "unknown";

export type LostReplyResolution = {
  /** What happens to the answer the turn carried. */
  answer: "done" | "rejected" | "unknown";
  /** Show "Connection lost" with Resume. */
  showConnectionLost: boolean;
  /**
   * The answer to check again after Resume: the session could not be
   * checked, so it may still be on its way.
   */
  keepAnswerPending: boolean;
};

/**
 * A reply that could not be recovered automatically. Study turns carry no
 * turn id, so Resume never resends the answer: it asks the server for the
 * missing reply (it replays the pending question, writes the next one or
 * runs the evaluation again). An answer the session never got goes back to
 * the composer instead, to send again.
 */
export function resolveLostReply(check: AnswerCheck): LostReplyResolution {
  switch (check) {
    case "saved":
      return {
        answer: "done",
        showConnectionLost: true,
        keepAnswerPending: false,
      };
    case "missing":
      return {
        answer: "rejected",
        showConnectionLost: false,
        keepAnswerPending: false,
      };
    case "unknown":
      return {
        answer: "unknown",
        showConnectionLost: true,
        keepAnswerPending: true,
      };
  }
}
