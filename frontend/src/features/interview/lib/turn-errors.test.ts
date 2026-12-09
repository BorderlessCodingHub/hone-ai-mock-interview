import { describe, expect, it } from "vitest";

import { ApiError } from "../../../lib/api/api-error";
import { StreamError, StreamInterruptedError } from "../../../lib/api/sse-stream";

import {
  classifyTurnError,
  getStoredTurn,
  hasReplyLanded,
  shouldRestoreDraft,
  shouldRetrySameTurn,
} from "./turn-errors";

describe("classifyTurnError", () => {
  it("recognises the turn_in_progress 409", () => {
    const err = new ApiError("A reply is already in progress", 409, {
      code: "turn_in_progress",
    });
    expect(classifyTurnError(err)).toBe("turn_in_progress");
  });

  it("treats other non-OK responses as rejected", () => {
    expect(classifyTurnError(new ApiError("down", 503, {}))).toBe("rejected");
    expect(classifyTurnError(new ApiError("finished", 409, {}))).toBe(
      "rejected",
    );
  });

  it("treats a stream without [DONE] and a failed fetch as interrupted", () => {
    expect(classifyTurnError(new StreamInterruptedError())).toBe(
      "interrupted",
    );
    expect(classifyTurnError(new TypeError("Failed to fetch"))).toBe(
      "interrupted",
    );
  });

  it("treats an SSE error event as a stream error", () => {
    expect(
      classifyTurnError(new StreamError("x", "ai_timeout", true)),
    ).toBe("stream_error");
  });

  it("recognises an abort", () => {
    expect(classifyTurnError(new DOMException("Aborted", "AbortError"))).toBe(
      "aborted",
    );
  });
});

describe("shouldRetrySameTurn", () => {
  it("retries a dropped turn once", () => {
    expect(shouldRetrySameTurn("interrupted", 0)).toBe(true);
    expect(shouldRetrySameTurn("interrupted", 1)).toBe(false);
  });

  it("never retries errors the server reported", () => {
    expect(shouldRetrySameTurn("stream_error", 0)).toBe(false);
    expect(shouldRetrySameTurn("rejected", 0)).toBe(false);
    expect(shouldRetrySameTurn("turn_in_progress", 0)).toBe(false);
  });
});

describe("shouldRestoreDraft", () => {
  it("gives the answer back when the server refused it before streaming", () => {
    expect(shouldRestoreDraft("rejected")).toBe(true);
    expect(shouldRestoreDraft("turn_in_progress")).toBe(true);
  });

  it("keeps it out after the server accepted it", () => {
    expect(shouldRestoreDraft("stream_error")).toBe(false);
    expect(shouldRestoreDraft("aborted")).toBe(false);
    // Our own resend hit the lock: the first send is the one running.
    expect(shouldRestoreDraft("turn_in_progress", true)).toBe(false);
  });

  it("after a drop, restores only when the chat shows the turn was not saved", () => {
    expect(shouldRestoreDraft("interrupted", false)).toBe(true);
    expect(shouldRestoreDraft("interrupted", true)).toBe(false);
    expect(shouldRestoreDraft("interrupted")).toBe(false);
  });
});

describe("getStoredTurn", () => {
  const turnId = "t-1";

  it("finds the saved answer and reply by turn id", () => {
    expect(
      getStoredTurn(
        [
          { role: "human", turnId },
          { role: "ai", turnId },
          { role: "human", turnId: "t-2" },
        ],
        turnId,
      ),
    ).toEqual({ humanSaved: true, replySaved: true });
  });

  it("reports an answer still waiting for its reply", () => {
    expect(getStoredTurn([{ role: "human", turnId }], turnId)).toEqual({
      humanSaved: true,
      replySaved: false,
    });
  });

  it("reports nothing for messages without turn ids", () => {
    expect(
      getStoredTurn([{ role: "human" }, { role: "ai" }], turnId),
    ).toEqual({ humanSaved: false, replySaved: false });
  });
});

describe("hasReplyLanded", () => {
  it("waits for the reply of a given turn", () => {
    expect(hasReplyLanded([{ role: "human", turnId: "t" }], "t")).toBe(false);
    expect(
      hasReplyLanded(
        [
          { role: "human", turnId: "t" },
          { role: "ai", turnId: "t" },
        ],
        "t",
      ),
    ).toBe(true);
  });

  it("without a turn id, waits until the newest message is the interviewer's", () => {
    expect(hasReplyLanded([{ role: "ai" }, { role: "human" }], null)).toBe(
      false,
    );
    expect(hasReplyLanded([{ role: "human" }, { role: "ai" }], null)).toBe(
      true,
    );
  });
});
