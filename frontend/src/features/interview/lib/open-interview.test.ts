import { describe, expect, it, vi } from "vitest";

import type { SessionSummary } from "@/types/interview";

import { ApiError } from "../../../lib/api/api-error";
import {
  findOpenInterview,
  isAlreadyFinishedError,
  planNewInterview,
  runOpenInterviewChoice,
  type OpenInterviewChoiceDeps,
} from "./open-interview";

function session(
  id: string,
  isFinished: boolean,
  createdAt: string,
): SessionSummary {
  return {
    id,
    resumeId: "resume-1",
    resumeName: "Frontend Engineer CV",
    level: "mid",
    turnCount: 3,
    maxTurns: 10,
    isFinished,
    hasJobDescription: false,
    createdAt,
    reviewGenerationStatus: "idle",
    reviewGenerationError: null,
  };
}

const finishedOld = session("done-1", true, "2026-12-01T10:00:00.000Z");
const openOld = session("open-old", false, "2026-12-02T10:00:00.000Z");
const openNew = session("open-new", false, "2026-12-09T10:00:00.000Z");
const openMid = session("open-mid", false, "2026-12-05T10:00:00.000Z");

describe("findOpenInterview", () => {
  it("is null when every interview is finished (or there are none)", () => {
    expect(findOpenInterview([])).toBeNull();
    expect(findOpenInterview([finishedOld])).toBeNull();
  });

  it("returns the only unfinished interview with no others", () => {
    expect(findOpenInterview([finishedOld, openOld])).toEqual({
      session: openOld,
      moreCount: 0,
    });
  });

  it("picks the most recently started one and counts the rest", () => {
    // Order in the list does not matter.
    expect(
      findOpenInterview([openOld, finishedOld, openNew, openMid]),
    ).toEqual({ session: openNew, moreCount: 2 });
  });
});

describe("planNewInterview", () => {
  it("starts directly when no interview is open", () => {
    expect(planNewInterview([finishedOld])).toEqual({ kind: "start" });
  });

  it("asks first when an interview is open", () => {
    expect(planNewInterview([finishedOld, openOld])).toEqual({
      kind: "confirm",
      open: { session: openOld, moreCount: 0 },
    });
  });
});

describe("runOpenInterviewChoice", () => {
  function deps(overrides: Partial<OpenInterviewChoiceDeps> = {}) {
    const calls: string[] = [];
    const value: OpenInterviewChoiceDeps = {
      close: vi.fn(() => {
        calls.push("close");
      }),
      continueInterview: vi.fn((id: string) => {
        calls.push(`continue:${id}`);
      }),
      finishInterview: vi.fn(async (id: string) => {
        calls.push(`finish:${id}`);
      }),
      startNew: vi.fn(async () => {
        calls.push("start");
      }),
      ...overrides,
    };
    return { value, calls };
  }

  it("continue: closes and goes to the open interview, starts nothing", async () => {
    const { value, calls } = deps();
    await runOpenInterviewChoice("continue", "open-new", value);
    expect(calls).toEqual(["close", "continue:open-new"]);
    expect(value.finishInterview).not.toHaveBeenCalled();
    expect(value.startNew).not.toHaveBeenCalled();
  });

  it("finish: ends the open interview, then closes and starts the new one", async () => {
    const { value, calls } = deps();
    await runOpenInterviewChoice("finish", "open-new", value);
    expect(calls).toEqual(["finish:open-new", "close", "start"]);
  });

  it("finish: a failure rejects, keeps the dialog open and starts nothing", async () => {
    const failure = new ApiError("Server unavailable", 503);
    const { value } = deps({
      finishInterview: vi.fn(async () => {
        throw failure;
      }),
    });
    await expect(
      runOpenInterviewChoice("finish", "open-new", value),
    ).rejects.toBe(failure);
    expect(value.close).not.toHaveBeenCalled();
    expect(value.startNew).not.toHaveBeenCalled();
  });

  it("startAnyway: closes and starts the new one, leaves the open one as is", async () => {
    const { value, calls } = deps();
    await runOpenInterviewChoice("startAnyway", "open-new", value);
    expect(calls).toEqual(["close", "start"]);
    expect(value.finishInterview).not.toHaveBeenCalled();
    expect(value.continueInterview).not.toHaveBeenCalled();
  });
});

describe("isAlreadyFinishedError", () => {
  it("is true for a plain 409 (the session is over)", () => {
    expect(
      isAlreadyFinishedError(
        new ApiError("Interview session is finished", 409, {
          message: "Interview session is finished",
        }),
      ),
    ).toBe(true);
  });

  it("is false for a 409 with a code (a turn still running)", () => {
    expect(
      isAlreadyFinishedError(
        new ApiError("Busy", 409, { code: "turn_in_progress" }),
      ),
    ).toBe(false);
  });

  it("is false for other errors", () => {
    expect(isAlreadyFinishedError(new ApiError("Nope", 500))).toBe(false);
    expect(isAlreadyFinishedError(new TypeError("Failed to fetch"))).toBe(
      false,
    );
  });
});
