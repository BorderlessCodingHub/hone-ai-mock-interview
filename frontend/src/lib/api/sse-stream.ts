/**
 * The server reported a failure inside an accepted stream (an SSE `error`
 * event). The turn was received, so it must not be sent again as new.
 */
export class StreamError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly retryable: boolean,
    public readonly data?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "StreamError";
  }
}

/**
 * The stream stopped before the server finished it (no [DONE]): the
 * connection dropped or the server went away mid-reply. Whether the reply
 * was saved is unknown until the turn is sent again or the chat refetched.
 */
export class StreamInterruptedError extends Error {
  constructor(message = "The reply was interrupted before it finished") {
    super(message);
    this.name = "StreamInterruptedError";
  }
}

/** Shown when the server sent an error without a code (older servers). */
export const GENERIC_STREAM_ERROR_MESSAGE =
  "Something went wrong while generating the reply. Please try again.";

export type SseStreamCallbacks = {
  onToken: (content: string) => void;
  onMeta: (data: Record<string, unknown>) => void;
  onError?: (message: string, extra?: Record<string, unknown>) => void;
  /** When false, error events are reported via onError but do not abort the stream. */
  isFatalError?: (data: Record<string, unknown>) => boolean;
  signal?: AbortSignal;
  /**
   * Called for every chunk read, heartbeats (": ping") included: the
   * connection is alive even while no token arrives.
   */
  onActivity?: () => void;
};

/** Builds the StreamError for an SSE `error` event payload. */
export function toStreamError(data: Record<string, unknown>): StreamError {
  const code = typeof data.code === "string" ? data.code : "stream_failed";
  // Without a code the message may be raw server text: do not show it.
  const message =
    typeof data.code === "string" && typeof data.message === "string"
      ? data.message
      : GENERIC_STREAM_ERROR_MESSAGE;
  const retryable =
    typeof data.retryable === "boolean" ? data.retryable : true;
  return new StreamError(message, code, retryable, data);
}

function abortError(): DOMException {
  return new DOMException("Aborted", "AbortError");
}

export async function readSseStream(
  response: Response,
  callbacks: SseStreamCallbacks,
): Promise<void> {
  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error("Stream body is not available");
  }

  const decoder = new TextDecoder();
  let buffer = "";
  let sawDone = false;

  while (true) {
    if (callbacks.signal?.aborted) {
      throw abortError();
    }

    let chunk: ReadableStreamReadResult<Uint8Array>;
    try {
      chunk = await reader.read();
    } catch (err) {
      if (callbacks.signal?.aborted) throw abortError();
      // The network dropped mid-body ("network error", "terminated", ...).
      throw new StreamInterruptedError(
        err instanceof Error ? err.message : undefined,
      );
    }

    const { done, value } = chunk;
    if (done) break;
    callbacks.onActivity?.();
    buffer += decoder.decode(value, { stream: true });

    const blocks = buffer.split("\n\n");
    buffer = blocks.pop() ?? "";

    for (const block of blocks) {
      if (block.includes("data: [DONE]")) {
        sawDone = true;
        continue;
      }

      const eventMatch = block.match(/^event: (\w+)/m);
      const dataMatch = block.match(/^data: (.+)$/m);
      // Comments (": ping" heartbeats) and empty blocks carry no data.
      if (!dataMatch) continue;

      const event = eventMatch?.[1];
      const data = JSON.parse(dataMatch[1]) as Record<string, unknown>;

      if (event === "token" && typeof data.content === "string") {
        callbacks.onToken(data.content);
      }
      if (event === "meta") {
        callbacks.onMeta(data);
      }
      if (event === "error") {
        const error = toStreamError(data);
        const isFatal = callbacks.isFatalError?.(data) ?? true;
        callbacks.onError?.(error.message, data);
        if (isFatal) {
          throw error;
        }
      }
    }
  }

  if (buffer.includes("data: [DONE]")) {
    sawDone = true;
  }

  if (!sawDone) {
    if (callbacks.signal?.aborted) throw abortError();
    throw new StreamInterruptedError();
  }
}
