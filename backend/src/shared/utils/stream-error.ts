import { isDatabaseUnavailableError, SERVICE_UNAVAILABLE_MESSAGE } from "../errors/infrastructure-errors";

/**
 * What an SSE `error` event carries: a stable code, copy written for the
 * user, and whether trying the same turn again can help. Raw provider or
 * database text never reaches the client; it is only logged.
 */
export type StreamErrorPayload = {
  code: string;
  message: string;
  retryable: boolean;
};

export const STREAM_ERROR_COPY = {
  serviceUnavailable: SERVICE_UNAVAILABLE_MESSAGE,
  aiTimeout: "The interviewer took too long to reply. Please try again.",
  aiUnavailable:
    "The interviewer is unavailable right now. Please try again in a moment.",
  streamFailed:
    "Something went wrong while generating the reply. Please try again.",
} as const;

type ErrorShape = {
  name?: unknown;
  status?: unknown;
  statusCode?: unknown;
  code?: unknown;
  message?: unknown;
};

function isTimeout(err: ErrorShape): boolean {
  const name = typeof err.name === "string" ? err.name : "";
  const message = typeof err.message === "string" ? err.message : "";
  return (
    /timeout/i.test(name) ||
    name === "AbortError" ||
    /timed? ?out/i.test(message)
  );
}

/** OpenAI SDK APIError: rate limited, overloaded or failing upstream. */
function isProviderUnavailable(err: ErrorShape): boolean {
  if (typeof err.status !== "number") return false;
  return err.status === 429 || err.status >= 500;
}

export function toStreamErrorPayload(err: unknown): StreamErrorPayload {
  if (typeof err !== "object" || err === null) {
    return {
      code: "stream_failed",
      message: STREAM_ERROR_COPY.streamFailed,
      retryable: true,
    };
  }

  const shape = err as ErrorShape;

  // Our own HttpErrors carry user-facing copy already.
  if (typeof shape.statusCode === "number" && err instanceof Error) {
    const status = shape.statusCode;
    return {
      code:
        typeof shape.code === "string"
          ? shape.code
          : status >= 500
            ? "stream_failed"
            : "request_failed",
      message: status >= 500 ? STREAM_ERROR_COPY.streamFailed : err.message,
      retryable: status >= 500,
    };
  }

  if (isDatabaseUnavailableError(err)) {
    return {
      code: "service_unavailable",
      message: STREAM_ERROR_COPY.serviceUnavailable,
      retryable: true,
    };
  }

  if (isTimeout(shape)) {
    return {
      code: "ai_timeout",
      message: STREAM_ERROR_COPY.aiTimeout,
      retryable: true,
    };
  }

  if (isProviderUnavailable(shape)) {
    return {
      code: "ai_unavailable",
      message: STREAM_ERROR_COPY.aiUnavailable,
      retryable: true,
    };
  }

  return {
    code: "stream_failed",
    message: STREAM_ERROR_COPY.streamFailed,
    retryable: true,
  };
}
