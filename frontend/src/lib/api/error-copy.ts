import { ApiError } from "./api-error";
import { StreamError, StreamInterruptedError } from "./sse-stream";

export type ErrorKind = "server" | "network" | "notFound" | "other";

export const ERROR_COPY = {
  server: "Something went wrong on our side. Please try again in a moment.",
  unavailable: "Hone is temporarily unavailable. Please try again in a moment.",
  timeout: "Hone took too long to answer. Please try again in a moment.",
  network: "We couldn't reach Hone. Check your connection and try again.",
  interrupted:
    "The connection dropped before the reply finished. Check your connection and try again.",
  turnInProgress:
    "Your previous answer is still being processed. Its reply will appear here in a moment.",
} as const;

function bodyCode(body: unknown): string | undefined {
  if (typeof body !== "object" || body === null) return undefined;
  const code = (body as { code?: unknown }).code;
  return typeof code === "string" ? code : undefined;
}

export function getErrorKind(error: unknown): ErrorKind {
  if (error instanceof ApiError) {
    if (error.status >= 500) return "server";
    if (error.status === 404) return "notFound";
    return "other";
  }
  if (error instanceof StreamInterruptedError) return "network";
  if (error instanceof StreamError) return "server";
  // fetch() rejects with a TypeError when the request never reaches a server.
  if (error instanceof TypeError) return "network";
  return "other";
}

/**
 * User-facing text for a failed request. Server errors and network
 * failures get friendly copy instead of raw text such as "Internal server
 * error"; 4xx messages and stream error events are written for users, so
 * they are kept.
 */
export function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof StreamError) {
    return error.message || fallback;
  }
  if (error instanceof StreamInterruptedError) {
    return ERROR_COPY.interrupted;
  }
  if (error instanceof ApiError) {
    if (bodyCode(error.body) === "turn_in_progress") {
      return ERROR_COPY.turnInProgress;
    }
    if (error.status === 503) return ERROR_COPY.unavailable;
    if (error.status === 502 || error.status === 504) return ERROR_COPY.timeout;
  }

  switch (getErrorKind(error)) {
    case "server":
      return ERROR_COPY.server;
    case "network":
      return ERROR_COPY.network;
    default:
      return error instanceof ApiError && error.message
        ? error.message
        : fallback;
  }
}
