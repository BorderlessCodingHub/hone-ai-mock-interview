import { describe, expect, it, vi } from "vitest";

vi.mock("@/config/env", () => ({
  env: { NEXT_PUBLIC_SERVER_URL: "https://api.example.com" },
}));

import { buildReviewStreamBody } from "./review-session-stream";

describe("buildReviewStreamBody", () => {
  it("starts the session with an answer-less answer", () => {
    expect(buildReviewStreamBody({ action: "answer" }, "en")).toEqual({
      interviewLocale: "en",
      action: "answer",
    });
  });

  it("sends an answer with its turn id", () => {
    expect(
      buildReviewStreamBody(
        { action: "answer", answer: "Shard by tenant" },
        "pt",
        "t-1",
      ),
    ).toEqual({
      interviewLocale: "pt",
      action: "answer",
      answer: "Shard by tenant",
      turnId: "t-1",
    });
  });

  it("sends an action without an answer", () => {
    expect(buildReviewStreamBody({ action: "skip" }, "en", "t-2")).toEqual({
      interviewLocale: "en",
      action: "skip",
      turnId: "t-2",
    });
  });
});
