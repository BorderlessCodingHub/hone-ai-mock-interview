import { describe, expect, it, vi } from "vitest";

import {
  GENERIC_STREAM_ERROR_MESSAGE,
  StreamError,
  StreamInterruptedError,
  readSseStream,
} from "./sse-stream";

function sseResponse(chunks: string[], options: { failAfter?: boolean } = {}) {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      if (options.failAfter) {
        controller.error(new TypeError("network error"));
      } else {
        controller.close();
      }
    },
  });
  return new Response(body);
}

const token = (content: string) =>
  `event: token\ndata: ${JSON.stringify({ content })}\n\n`;
const meta = (data: object) => `event: meta\ndata: ${JSON.stringify(data)}\n\n`;
const DONE = "data: [DONE]\n\n";

describe("readSseStream", () => {
  it("reads tokens and meta and resolves on [DONE]", async () => {
    const onToken = vi.fn();
    const onMeta = vi.fn();

    await readSseStream(
      sseResponse([token("Hi "), token("there"), meta({ turnCount: 1 }), DONE]),
      { onToken, onMeta },
    );

    expect(onToken.mock.calls.map(([c]) => c)).toEqual(["Hi ", "there"]);
    expect(onMeta).toHaveBeenCalledWith({ turnCount: 1 });
  });

  it("ignores heartbeat comments", async () => {
    const onToken = vi.fn();

    await readSseStream(
      sseResponse([": ping\n\n", token("A"), ": ping\n\n", meta({}), DONE]),
      { onToken, onMeta: vi.fn() },
    );

    expect(onToken).toHaveBeenCalledTimes(1);
  });

  it("throws StreamInterruptedError when the body ends without [DONE]", async () => {
    await expect(
      readSseStream(sseResponse([token("Partial")]), {
        onToken: vi.fn(),
        onMeta: vi.fn(),
      }),
    ).rejects.toBeInstanceOf(StreamInterruptedError);
  });

  it("throws StreamInterruptedError when the network drops mid-body", async () => {
    await expect(
      readSseStream(sseResponse([token("Partial")], { failAfter: true }), {
        onToken: vi.fn(),
        onMeta: vi.fn(),
      }),
    ).rejects.toBeInstanceOf(StreamInterruptedError);
  });

  it("throws a StreamError with the server code, copy and retryable flag", async () => {
    const err = await readSseStream(
      sseResponse([
        token("x"),
        `event: error\ndata: ${JSON.stringify({ code: "ai_timeout", message: "The interviewer took too long to reply. Please try again.", retryable: true })}\n\n`,
        DONE,
      ]),
      { onToken: vi.fn(), onMeta: vi.fn() },
    ).catch((e: unknown) => e);

    expect(err).toBeInstanceOf(StreamError);
    expect(err).toMatchObject({
      code: "ai_timeout",
      retryable: true,
      message: "The interviewer took too long to reply. Please try again.",
    });
    // Not an HTTP error: it must not look like a 500.
    expect(err).not.toHaveProperty("status");
  });

  it("hides raw text from servers that send an error without a code", async () => {
    const err = await readSseStream(
      sseResponse([
        `event: error\ndata: ${JSON.stringify({ message: "PrismaClientKnownRequestError: P2024" })}\n\n`,
        DONE,
      ]),
      { onToken: vi.fn(), onMeta: vi.fn() },
    ).catch((e: unknown) => e);

    expect(err).toMatchObject({
      code: "stream_failed",
      message: GENERIC_STREAM_ERROR_MESSAGE,
    });
  });

  it("reports non-fatal errors and keeps reading", async () => {
    const onError = vi.fn();
    const onMeta = vi.fn();

    await readSseStream(
      sseResponse([
        `event: error\ndata: ${JSON.stringify({ code: "stream_failed", message: "m", retryable: true, reviewSessionItemId: "i1" })}\n\n`,
        meta({ status: "pending_review" }),
        DONE,
      ]),
      {
        onToken: vi.fn(),
        onMeta,
        onError,
        isFatalError: (data) => !("reviewSessionItemId" in data),
      },
    );

    expect(onError).toHaveBeenCalledWith("m", expect.objectContaining({ reviewSessionItemId: "i1" }));
    expect(onMeta).toHaveBeenCalledWith({ status: "pending_review" });
  });

  it("reports activity for every chunk, heartbeats included", async () => {
    const onActivity = vi.fn();

    await readSseStream(sseResponse([": ping\n\n", token("a"), DONE]), {
      onToken: vi.fn(),
      onMeta: vi.fn(),
      onActivity,
    });

    expect(onActivity).toHaveBeenCalledTimes(3);
  });
});
