import { describe, expect, it } from "vitest";

import { ApiError } from "../../../lib/api/api-error";
import { REPLY_STALL_TIMEOUT_MS } from "../../interview/lib/connection-status";

import {
  RESUME_RETRY_MS,
  isOwnTurnInProgress,
  isTurnSupersededError,
  shouldRetryResume,
} from "./review-turn-recovery";

describe("isTurnSupersededError", () => {
  it("recognises a 409 turn_superseded", () => {
    expect(
      isTurnSupersededError(
        new ApiError("Superseded", 409, { code: "turn_superseded" }),
      ),
    ).toBe(true);
  });

  it("ignores other conflicts and errors", () => {
    expect(
      isTurnSupersededError(
        new ApiError("Busy", 409, { code: "turn_in_progress" }),
      ),
    ).toBe(false);
    expect(isTurnSupersededError(new ApiError("Done", 409))).toBe(false);
    expect(
      isTurnSupersededError(
        new ApiError("Bad", 400, { code: "turn_superseded" }),
      ),
    ).toBe(false);
    expect(isTurnSupersededError(new TypeError("fetch failed"))).toBe(false);
  });
});

describe("isOwnTurnInProgress", () => {
  it("waits for a start or a resend", () => {
    expect(isOwnTurnInProgress({ isStart: true, isResend: false })).toBe(true);
    expect(isOwnTurnInProgress({ isStart: false, isResend: true })).toBe(true);
  });

  it("refuses a new turn while another one runs", () => {
    expect(isOwnTurnInProgress({ isStart: false, isResend: false })).toBe(
      false,
    );
  });
});

describe("shouldRetryResume", () => {
  it("asks again right after the first refusal", () => {
    expect(shouldRetryResume(1_000, 1_000)).toBe(true);
  });

  it("asks again while the next attempt still fits in the stall timeout", () => {
    const startedAt = 0;
    const now = REPLY_STALL_TIMEOUT_MS - RESUME_RETRY_MS - 1;

    expect(shouldRetryResume(startedAt, now)).toBe(true);
  });

  it("stops once the next attempt would pass the stall timeout", () => {
    const startedAt = 0;
    const now = REPLY_STALL_TIMEOUT_MS - RESUME_RETRY_MS;

    expect(shouldRetryResume(startedAt, now)).toBe(false);
  });

  it("honours a custom timeout", () => {
    expect(shouldRetryResume(0, 0, RESUME_RETRY_MS)).toBe(false);
    expect(shouldRetryResume(0, 0, RESUME_RETRY_MS + 1)).toBe(true);
  });
});
