import { env } from "@/config/env";
import {
  buildStreamTurnBody,
  type InterviewTurnInput,
} from "@/features/interview/lib/interview-actions";
import type { InterviewLocale, StreamMeta } from "@/types/interview";

import { ApiError, honeLocaleHeader } from "./client";
import { readSseStream } from "./sse-stream";

export type { InterviewTurnInput };

export type StreamTurnCallbacks = {
  onToken: (chunk: string) => void;
  onMeta: (meta: StreamMeta) => void;
  signal?: AbortSignal;
  /** Id of this logical turn; reuse it when sending the same turn again. */
  turnId?: string;
  /** Any bytes from the server, heartbeats included (stall detection). */
  onActivity?: () => void;
};

export async function streamInterviewTurn(
  sessionId: string,
  turn: InterviewTurnInput,
  interviewLocale: InterviewLocale,
  token: string,
  callbacks: StreamTurnCallbacks,
): Promise<void> {
  const url = `${env.NEXT_PUBLIC_SERVER_URL}/api/interview/sessions/${sessionId}/stream`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      ...honeLocaleHeader(url),
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify(
      buildStreamTurnBody(turn, interviewLocale, callbacks.turnId),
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
    onMeta: (data) => callbacks.onMeta(data as StreamMeta),
    onActivity: callbacks.onActivity,
    signal: callbacks.signal,
  });
}
