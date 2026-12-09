import { describe, expect, it } from "vitest";

import {
  ConflictError,
  TokenLimitExceededError,
} from "../errors/http-errors";
import { STREAM_ERROR_COPY, toStreamErrorPayload } from "./stream-error";

describe("toStreamErrorPayload", () => {
  it("never forwards raw provider or database text", () => {
    const payload = toStreamErrorPayload(
      new Error("400 Invalid prompt: sk-... at prisma.interviewMessage.create()"),
    );

    expect(payload).toEqual({
      code: "stream_failed",
      message: STREAM_ERROR_COPY.streamFailed,
      retryable: true,
    });
  });

  it("maps a database outage to service_unavailable", () => {
    const err = Object.assign(new Error("Timed out fetching a new connection"), {
      name: "PrismaClientKnownRequestError",
      code: "P2024",
    });

    expect(toStreamErrorPayload(err)).toEqual({
      code: "service_unavailable",
      message: "Hone is temporarily unavailable. Please try again in a moment.",
      retryable: true,
    });
  });

  it("maps an OpenAI timeout to ai_timeout", () => {
    const err = Object.assign(new Error("Request timed out."), {
      name: "APIConnectionTimeoutError",
    });

    expect(toStreamErrorPayload(err)).toMatchObject({
      code: "ai_timeout",
      retryable: true,
    });
  });

  it("maps OpenAI rate limits and 5xx to ai_unavailable", () => {
    const err = Object.assign(new Error("429 Rate limit reached for gpt-5"), {
      status: 429,
    });

    expect(toStreamErrorPayload(err)).toEqual({
      code: "ai_unavailable",
      message: STREAM_ERROR_COPY.aiUnavailable,
      retryable: true,
    });
  });

  it("keeps the copy and code of our own 4xx errors", () => {
    expect(toStreamErrorPayload(new TokenLimitExceededError())).toEqual({
      code: "request_failed",
      message: new TokenLimitExceededError().message,
      retryable: false,
    });
    expect(
      toStreamErrorPayload(new ConflictError("Taken", "turn_in_progress")),
    ).toEqual({ code: "turn_in_progress", message: "Taken", retryable: false });
  });
});
