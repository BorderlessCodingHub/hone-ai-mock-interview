import { describe, expect, it } from "vitest";

import { areReviewActionsEnabled } from "./review-actions";

const ready = {
  isStreaming: false,
  isEvaluating: false,
  isRedirecting: false,
  isConnectionLost: false,
  isVoicePending: false,
  hasQuestion: true,
  isOnline: true,
};

describe("areReviewActionsEnabled", () => {
  it("is enabled with a question on screen and nothing in flight", () => {
    expect(areReviewActionsEnabled(ready)).toBe(true);
  });

  it.each([
    ["streaming", { isStreaming: true }],
    ["evaluating", { isEvaluating: true }],
    ["redirecting", { isRedirecting: true }],
    ["connection lost", { isConnectionLost: true }],
    ["voice answer pending", { isVoicePending: true }],
    ["no pending question", { hasQuestion: false }],
    ["offline", { isOnline: false }],
  ])("is disabled while %s", (_label, patch) => {
    expect(areReviewActionsEnabled({ ...ready, ...patch })).toBe(false);
  });
});
