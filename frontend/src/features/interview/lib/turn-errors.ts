import { ApiError } from "../../../lib/api/api-error";
import { StreamError, StreamInterruptedError } from "../../../lib/api/sse-stream";

/**
 * How a turn ended when it did not end well:
 * - `aborted`: the user left / cancelled; nothing to report.
 * - `turn_in_progress`: the server is still answering a turn of this
 *   session (409 before any streaming).
 * - `rejected`: any other non-OK response; the turn was never saved.
 * - `interrupted`: the connection dropped (no response, or the stream
 *   ended without [DONE]); whether the turn was saved is unknown.
 * - `stream_error`: the server accepted the turn and reported a failure
 *   inside the stream; the turn was saved.
 */
export type TurnErrorKind =
  | "aborted"
  | "turn_in_progress"
  | "rejected"
  | "interrupted"
  | "stream_error";

export const TURN_IN_PROGRESS_CODE = "turn_in_progress";

export const TURN_IN_PROGRESS_MESSAGE =
  "Your previous answer is still being processed. Its reply will appear here in a moment.";

function bodyCode(body: unknown): string | undefined {
  if (typeof body !== "object" || body === null) return undefined;
  const code = (body as { code?: unknown }).code;
  return typeof code === "string" ? code : undefined;
}

export function isTurnInProgressError(err: unknown): boolean {
  return (
    err instanceof ApiError &&
    err.status === 409 &&
    bodyCode(err.body) === TURN_IN_PROGRESS_CODE
  );
}

export function classifyTurnError(err: unknown): TurnErrorKind {
  if (err instanceof Error && err.name === "AbortError") return "aborted";
  if (isTurnInProgressError(err)) return "turn_in_progress";
  if (err instanceof ApiError) return "rejected";
  if (err instanceof StreamInterruptedError) return "interrupted";
  // fetch() rejects with a TypeError when no response arrived at all.
  if (err instanceof TypeError) return "interrupted";
  if (err instanceof StreamError) return "stream_error";
  return "stream_error";
}

/** Max automatic resends of the same turn (same turnId) after a drop. */
export const MAX_SAME_TURN_RETRIES = 1;

/**
 * A dropped connection is retried once with the same turn id: the server
 * replays the reply if it already finished, or answers 409 while it is
 * still working on it. Nothing else is retried automatically.
 */
export function shouldRetrySameTurn(
  kind: TurnErrorKind,
  retriesSoFar: number,
): boolean {
  return kind === "interrupted" && retriesSoFar < MAX_SAME_TURN_RETRIES;
}

/**
 * Whether the answer goes back into the composer. Only when the server
 * certainly did not keep it: it refused the request before streaming, or
 * the chat (refetched after a drop) shows the turn was never saved. Never
 * after the server accepted it, which would invite sending it twice.
 */
export function shouldRestoreDraft(
  kind: TurnErrorKind,
  turnSavedOnServer?: boolean,
): boolean {
  if (kind === "rejected") return true;
  if (kind === "turn_in_progress") return turnSavedOnServer !== true;
  if (kind === "interrupted") return turnSavedOnServer === false;
  return false;
}

type TurnMessage = { role: "human" | "ai"; turnId?: string };

/** What the server has for one turn, from a page of chat messages. */
export function getStoredTurn(
  messages: readonly TurnMessage[],
  turnId: string,
): { humanSaved: boolean; replySaved: boolean } {
  return {
    humanSaved: messages.some((m) => m.role === "human" && m.turnId === turnId),
    replySaved: messages.some((m) => m.role === "ai" && m.turnId === turnId),
  };
}

/** How often, and how many times, the chat checks for a pending reply. */
export const REPLY_POLL_INTERVAL_MS = 3_000;
export const REPLY_POLL_ATTEMPTS = 50;

/**
 * Whether the awaited reply is in the newest messages (oldest first): the
 * reply of `turnId`, or, without a turn id, an interviewer message after
 * the last candidate message.
 */
export function hasReplyLanded(
  messages: readonly TurnMessage[],
  turnId: string | null,
): boolean {
  if (turnId) return getStoredTurn(messages, turnId).replySaved;
  return messages.at(-1)?.role === "ai";
}
