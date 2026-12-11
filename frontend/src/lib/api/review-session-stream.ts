import { env } from "@/config/env";
import type { InterviewLocale } from "@/types/interview";
import type {
  ReviewSessionAction,
  ReviewSessionStreamMeta,
} from "@/types/review-sessions";

import { ApiError, honeLocaleHeader } from "./client";
import { readSseStream } from "./sse-stream";

/**
 * One study turn: an answer (without `answer`, the call starts or resumes
 * the session) or a Repeat / Skip / End action.
 */
export type ReviewTurnInput =
  | { action: "answer"; answer?: string }
  | { action: ReviewSessionAction; answer?: undefined };

/**
 * The stream request body. `action` is always sent; `answer` only with an
 * answer. The turn id makes a resend of the same turn safe: the server
 * never stores it twice and continues (or replays) that turn instead.
 */
export function buildReviewStreamBody(
  turn: ReviewTurnInput,
  interviewLocale: InterviewLocale,
  turnId?: string,
) {
  return {
    interviewLocale,
    action: turn.action,
    ...(turn.action === "answer" && turn.answer !== undefined
      ? { answer: turn.answer }
      : {}),
    ...(turnId ? { turnId } : {}),
  };
}

export type StreamReviewSessionCallbacks = {
  onToken: (chunk: string) => void;
  onMeta: (meta: ReviewSessionStreamMeta) => void;
  signal?: AbortSignal;
  /** Same id on every attempt of one turn (see buildReviewStreamBody). */
  turnId?: string;
  /** Any bytes from the server, heartbeats included (stall detection). */
  onActivity?: () => void;
};

export async function streamReviewSessionTurn(
  sessionId: string,
  turn: ReviewTurnInput,
  interviewLocale: InterviewLocale,
  token: string,
  callbacks: StreamReviewSessionCallbacks,
): Promise<void> {
  const url = `${env.NEXT_PUBLIC_SERVER_URL}/api/review-sessions/${sessionId}/stream`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      ...honeLocaleHeader(url),
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify(
      buildReviewStreamBody(turn, interviewLocale, callbacks.turnId),
    ),
    credentials: "include",
    signal: callbacks.signal,
  });

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    const message =
      typeof data === "object" && data && "message" in data
        ? String((data as { message: unknown }).message)
        : res.statusText;
    throw new ApiError(message, res.status, data);
  }

  await readSseStream(res, {
    onToken: callbacks.onToken,
    onActivity: callbacks.onActivity,
    onMeta: (data) => callbacks.onMeta(data as ReviewSessionStreamMeta),
    // Per-item evaluation failures are non-fatal; the final meta still follows.
    isFatalError: (data) => !("reviewSessionItemId" in data),
    signal: callbacks.signal,
  });
}
