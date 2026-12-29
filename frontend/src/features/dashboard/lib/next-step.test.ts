import { describe, expect, it } from "vitest";

import { deriveNextStep, findUnfinishedInterview } from "./next-step";
import { makeReviewItem, makeSession } from "./test-fixtures";

const READY = [{ status: "ready" as const }];

describe("deriveNextStep", () => {
  it("asks for a résumé when there is none", () => {
    expect(
      deriveNextStep({ resumes: [], sessions: [], reviewItems: [] }),
    ).toEqual({ kind: "uploadResume", resumeProcessing: false });
  });

  it("says the résumé is being read while it processes", () => {
    expect(
      deriveNextStep({
        resumes: [{ status: "processing" }, { status: "failed" }],
        sessions: [],
        reviewItems: [],
      }),
    ).toEqual({ kind: "uploadResume", resumeProcessing: true });
  });

  it("puts the résumé first even with an unfinished interview", () => {
    const step = deriveNextStep({
      resumes: [{ status: "failed" }],
      sessions: [makeSession({ isFinished: false })],
      reviewItems: [],
    });
    expect(step.kind).toBe("uploadResume");
  });

  it("skips the résumé rule when the list could not load", () => {
    const step = deriveNextStep({
      resumes: null,
      sessions: [],
      reviewItems: [],
    });
    expect(step).toEqual({ kind: "startInterview", firstTime: true });
  });

  it("continues the most recent unfinished interview", () => {
    const older = makeSession({
      id: "older",
      isFinished: false,
      createdAt: "2026-12-01T10:00:00Z",
    });
    const newer = makeSession({
      id: "newer",
      isFinished: false,
      createdAt: "2026-12-10T10:00:00Z",
    });
    const step = deriveNextStep({
      resumes: READY,
      sessions: [older, makeSession(), newer],
      reviewItems: [makeReviewItem({ priority: "high" })],
    });
    expect(step).toEqual({ kind: "continueInterview", session: newer });
  });

  it("studies the oldest open high-priority topic", () => {
    const oldest = makeReviewItem({
      id: "oldest",
      priority: "high",
      createdAt: "2026-11-01T10:00:00Z",
    });
    const step = deriveNextStep({
      resumes: READY,
      sessions: [makeSession()],
      reviewItems: [
        makeReviewItem({ id: "recent", priority: "high" }),
        oldest,
        makeReviewItem({
          id: "learned",
          priority: "high",
          status: "learned",
          createdAt: "2026-10-01T10:00:00Z",
        }),
        makeReviewItem({ id: "low", priority: "low" }),
      ],
    });
    expect(step).toEqual({ kind: "studyTopic", item: oldest });
  });

  it("reviews due flashcards before studying a topic", () => {
    const step = deriveNextStep({
      resumes: READY,
      sessions: [makeSession()],
      reviewItems: [makeReviewItem({ priority: "high" })],
      dueFlashcards: 4,
    });
    expect(step).toEqual({ kind: "reviewFlashcards", dueCount: 4 });
  });

  it("keeps an unfinished interview ahead of due flashcards", () => {
    const step = deriveNextStep({
      resumes: READY,
      sessions: [makeSession({ isFinished: false })],
      reviewItems: [],
      dueFlashcards: 4,
    });
    expect(step.kind).toBe("continueInterview");
  });

  it("skips the flashcards rule when none are due or the count is unknown", () => {
    for (const dueFlashcards of [0, null]) {
      const step = deriveNextStep({
        resumes: READY,
        sessions: [makeSession()],
        reviewItems: [],
        dueFlashcards,
      });
      expect(step.kind).toBe("startInterview");
    }
  });

  it("starts a new interview when nothing is pending", () => {
    expect(
      deriveNextStep({
        resumes: READY,
        sessions: [makeSession()],
        reviewItems: [makeReviewItem({ priority: "medium" })],
      }),
    ).toEqual({ kind: "startInterview", firstTime: false });
  });

  it("welcomes a first interview", () => {
    expect(
      deriveNextStep({ resumes: READY, sessions: [], reviewItems: [] }),
    ).toEqual({ kind: "startInterview", firstTime: true });
  });
});

describe("findUnfinishedInterview", () => {
  it("returns null when every interview is finished or there are none", () => {
    expect(findUnfinishedInterview([])).toBeNull();
    expect(findUnfinishedInterview([makeSession()])).toBeNull();
  });
});
