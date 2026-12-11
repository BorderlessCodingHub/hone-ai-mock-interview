import { describe, expect, it } from "vitest";

import { REPLY_STALL_TIMEOUT_MS } from "../../interview/lib/connection-status";

import {
  RESUME_RETRY_MS,
  resolveLostReply,
  shouldRetryResume,
} from "./review-turn-recovery";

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

describe("resolveLostReply", () => {
  it("keeps a saved answer and offers Resume for the missing reply", () => {
    expect(resolveLostReply("saved")).toEqual({
      answer: "done",
      showConnectionLost: true,
      keepAnswerPending: false,
    });
  });

  it("gives back an answer the session never got, without Resume", () => {
    expect(resolveLostReply("missing")).toEqual({
      answer: "rejected",
      showConnectionLost: false,
      keepAnswerPending: false,
    });
  });

  it("offers Resume and checks the answer again when it cannot be checked", () => {
    expect(resolveLostReply("unknown")).toEqual({
      answer: "unknown",
      showConnectionLost: true,
      keepAnswerPending: true,
    });
  });
});
