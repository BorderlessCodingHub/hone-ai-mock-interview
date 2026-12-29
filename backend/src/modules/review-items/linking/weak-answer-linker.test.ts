import { describe, expect, it, vi } from "vitest";

import { WeakAnswerLinker } from "./weak-answer-linker";

function record(id: string, sourceQuestion: string | null, topic = "caching") {
  return { id, sessionId: "s1", topic, sourceQuestion } as never;
}

describe("WeakAnswerLinker", () => {
  it("links each unlinked item that matches a weak answer of the interview", async () => {
    const reviewRepository = {
      listUnlinkedByUserIdAndSessionId: vi
        .fn()
        .mockResolvedValue([record("i1", "How do you invalidate a cache?"), record("i2", "Other question?")]),
      listByUserIdAndSessionId: vi.fn().mockResolvedValue([]),
      linkWeakAnswer: vi.fn().mockResolvedValue(true),
    };
    const weakAnswerRepository = {
      listByUserIdAndSessionId: vi.fn().mockResolvedValue([
        { id: "w1", sessionId: "s1", question: "How do you invalidate a cache?", topic: "x" },
      ]),
    };

    await new WeakAnswerLinker(
      reviewRepository as never,
      weakAnswerRepository as never,
    ).linkSession(7, "s1");

    expect(reviewRepository.linkWeakAnswer).toHaveBeenCalledOnce();
    expect(reviewRepository.linkWeakAnswer).toHaveBeenCalledWith("i1", 7, "w1");
  });

  it("does nothing when the other job has not saved its side yet", async () => {
    const reviewRepository = {
      listUnlinkedByUserIdAndSessionId: vi.fn().mockResolvedValue([record("i1", "Q?")]),
      listByUserIdAndSessionId: vi.fn(),
      linkWeakAnswer: vi.fn(),
    };
    const weakAnswerRepository = {
      listByUserIdAndSessionId: vi.fn().mockResolvedValue([]),
    };

    await new WeakAnswerLinker(
      reviewRepository as never,
      weakAnswerRepository as never,
    ).linkSession(7, "s1");

    expect(reviewRepository.linkWeakAnswer).not.toHaveBeenCalled();
  });

  it("never throws", async () => {
    const reviewRepository = {
      listUnlinkedByUserIdAndSessionId: vi.fn().mockRejectedValue(new Error("db down")),
      listByUserIdAndSessionId: vi.fn(),
      linkWeakAnswer: vi.fn(),
    };

    await expect(
      new WeakAnswerLinker(reviewRepository as never, {
        listByUserIdAndSessionId: vi.fn(),
      } as never).linkSession(7, "s1"),
    ).resolves.toBeUndefined();
  });
});
