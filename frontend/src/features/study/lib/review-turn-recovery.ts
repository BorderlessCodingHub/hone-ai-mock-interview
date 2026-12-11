import { ApiError } from "../../../lib/api/api-error";
import { REPLY_STALL_TIMEOUT_MS } from "../../interview/lib/connection-status";

/** Pause between resume attempts while the server is still on the turn. */
export const RESUME_RETRY_MS = 3_000;

/**
 * A resend refused with 409 `turn_in_progress` means the server is still
 * writing that reply: ask again shortly, but only until the stall timeout,
 * then offer Resume.
 */
export function shouldRetryResume(
  startedAt: number,
  now: number,
  timeoutMs = REPLY_STALL_TIMEOUT_MS,
): boolean {
  return now - startedAt + RESUME_RETRY_MS < timeoutMs;
}

export const TURN_SUPERSEDED_CODE = "turn_superseded";

/**
 * A resent turn id that is no longer the newest turn (409
 * `turn_superseded`): the server kept that turn and the session moved on
 * (e.g. another tab), so nothing is lost and the pending question is
 * asked for again.
 */
export function isTurnSupersededError(err: unknown): boolean {
  if (!(err instanceof ApiError) || err.status !== 409) return false;
  const body = err.body;
  return (
    typeof body === "object" &&
    body !== null &&
    (body as { code?: unknown }).code === TURN_SUPERSEDED_CODE
  );
}

/**
 * Whether a 409 `turn_in_progress` is this turn still being written (wait
 * for it) rather than another turn of the session (refuse this one): a
 * start, or a resend of a turn already sent, waits.
 */
export function isOwnTurnInProgress({
  isStart,
  isResend,
}: {
  isStart: boolean;
  isResend: boolean;
}): boolean {
  return isStart || isResend;
}
