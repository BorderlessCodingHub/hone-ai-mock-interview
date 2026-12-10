import { describe, expect, it } from "vitest";

import { ApiError } from "./api-error";
import {
  ERROR_COPY,
  getErrorCopy,
  getErrorKind,
  getErrorMessage,
} from "./error-copy";
import {
  StreamError,
  StreamInterruptedError,
  toStreamError,
} from "./sse-stream";

describe("getErrorMessage", () => {
  it("explains a 503 as a temporary outage", () => {
    expect(getErrorMessage(new ApiError("Service Unavailable", 503), "x")).toBe(
      ERROR_COPY.unavailable,
    );
  });

  it("keeps the generic copy for other 5xx", () => {
    expect(getErrorMessage(new ApiError("Internal Server Error", 500), "x")).toBe(
      ERROR_COPY.server,
    );
  });

  it("turns turn_in_progress into a friendly note", () => {
    const err = new ApiError("A reply is already in progress", 409, {
      code: "turn_in_progress",
    });
    expect(getErrorMessage(err, "x")).toBe(ERROR_COPY.turnInProgress);
  });

  it("keeps user-facing 4xx messages", () => {
    expect(
      getErrorMessage(new ApiError("Interview session is finished", 409), "x"),
    ).toBe("Interview session is finished");
  });

  it("shows the copy of an SSE error event, not a generic 500", () => {
    const err = new StreamError(
      "The interviewer took too long to reply. Please try again.",
      "ai_timeout",
      true,
    );
    expect(getErrorMessage(err, "x")).toBe(
      "The interviewer took too long to reply. Please try again.",
    );
  });

  it("localizes the stand-in for an SSE error event without a code", () => {
    const err = toStreamError({ message: "raw server text" });
    expect(getErrorMessage(err, "x", "pt")).toBe(getErrorCopy("pt").server);
  });

  it("explains a dropped stream", () => {
    expect(getErrorMessage(new StreamInterruptedError(), "x")).toBe(
      ERROR_COPY.interrupted,
    );
    expect(getErrorKind(new StreamInterruptedError())).toBe("network");
  });

  it("explains a failed fetch as a network problem", () => {
    expect(getErrorMessage(new TypeError("Failed to fetch"), "x")).toBe(
      ERROR_COPY.network,
    );
  });

  it("treats a 401 as an expired session", () => {
    expect(getErrorMessage(new ApiError("Not authenticated", 401), "x")).toBe(
      ERROR_COPY.sessionExpired,
    );
  });

  it("uses the copy of the given locale", () => {
    const pt = getErrorCopy("pt");
    expect(
      getErrorMessage(new ApiError("Service Unavailable", 503), "x", "pt"),
    ).toBe(pt.unavailable);
    expect(getErrorMessage(new TypeError("Failed to fetch"), "x", "pt")).toBe(
      pt.network,
    );
    expect(pt.network).not.toBe(ERROR_COPY.network);
    // Messages written by the API and caller fallbacks pass through as-is.
    expect(
      getErrorMessage(new ApiError("Interview session is finished", 409), "x", "pt"),
    ).toBe("Interview session is finished");
    expect(getErrorMessage(new Error("boom"), "Falhou", "pt")).toBe("Falhou");
  });
});
