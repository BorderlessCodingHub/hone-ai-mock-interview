import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Response } from "express";

import type { IReviewSessionEvaluator } from "@/modules/review-sessions/protocols/review-session-evaluator";
import type { IReviewSessionQuestionGenerator } from "@/modules/review-sessions/protocols/review-session-question-generator";
import type { ReviewSessionRepository } from "@/modules/review-sessions/repository/review-session-repository";
import type {
  ReviewSessionItemRecord,
  ReviewSessionRecord,
} from "@/modules/review-sessions/types/review-session-record";
import type { ReviewSessionEvaluationOutput } from "@/modules/review-sessions/validations/review-session-schemas";
import type { TokenUsageService } from "@/modules/token-usage/service/token-usage-service";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "@/shared";
import { FakeTurnLock } from "@/test/helpers/fake-turn-lock";

import { ReviewSessionStreamService } from "./review-session-stream-service";

vi.mock("@/config/env", () => ({
  env: {
    REVIEW_SESSION_QUESTION_COUNT: 3,
  },
}));

const baseDate = new Date("2026-01-01T00:00:00.000Z");
const QUESTION_COUNT = 3;

function createSessionItem(
  overrides: Partial<ReviewSessionItemRecord> & { id: string },
): ReviewSessionItemRecord {
  return {
    reviewSessionId: "review-session-id",
    reviewItemId: `review-item-${overrides.order ?? 0}`,
    order: overrides.order ?? 0,
    topic: overrides.topic ?? "system design",
    angle: overrides.angle ?? "sharding strategies",
    description: overrides.description ?? "Need to study sharding",
    originalQuestion: overrides.originalQuestion ?? null,
    currentPriority: overrides.currentPriority ?? "high",
    turns: overrides.turns ?? [],
    pendingQuestion: overrides.pendingQuestion ?? null,
    skipped: overrides.skipped ?? false,
    suggestedStatus: overrides.suggestedStatus ?? null,
    suggestedPriority: overrides.suggestedPriority ?? null,
    wentWell: [],
    workOn: [],
    confirmedStatus: overrides.confirmedStatus ?? null,
    confirmedPriority: overrides.confirmedPriority ?? null,
    confirmedAt: overrides.confirmedAt ?? null,
    createdAt: overrides.createdAt ?? baseDate,
    ...overrides,
  };
}

function createSession(
  overrides: Partial<ReviewSessionRecord> = {},
): ReviewSessionRecord {
  return {
    id: overrides.id ?? "review-session-id",
    userId: overrides.userId ?? 1,
    status: overrides.status ?? "in_progress",
    interviewLocale: overrides.interviewLocale ?? "en",
    endedEarly: overrides.endedEarly ?? false,
    createdAt: overrides.createdAt ?? baseDate,
    evaluatedAt: overrides.evaluatedAt ?? null,
    completedAt: overrides.completedAt ?? null,
    items: overrides.items ?? [
      createSessionItem({ id: "session-item-1", order: 0 }),
    ],
  };
}

function createMockResponse() {
  const listeners = new Map<string, Set<() => void>>();
  const chunks: string[] = [];

  const res = {
    writableEnded: false,
    writeHead: vi.fn(),
    flushHeaders: vi.fn(),
    write: vi.fn((chunk: string) => {
      chunks.push(chunk);
    }),
    end: vi.fn(() => {
      res.writableEnded = true;
    }),
    on: vi.fn((event: string, handler: () => void) => {
      const set = listeners.get(event) ?? new Set();
      set.add(handler);
      listeners.set(event, set);
    }),
    off: vi.fn((event: string, handler: () => void) => {
      listeners.get(event)?.delete(handler);
    }),
    emitClose: () => {
      for (const handler of listeners.get("close") ?? []) {
        handler();
      }
    },
    chunks,
  };

  return res as unknown as Response & {
    writeHead: ReturnType<typeof vi.fn>;
    write: ReturnType<typeof vi.fn>;
    end: ReturnType<typeof vi.fn>;
    on: ReturnType<typeof vi.fn>;
    off: ReturnType<typeof vi.fn>;
    emitClose: () => void;
    chunks: string[];
    writableEnded: boolean;
  };
}

function createQuestionStream(tokens: string[], content = tokens.join("")) {
  return async function* () {
    for (const token of tokens) {
      yield { content: token };
    }
    return { content };
  };
}

function createCompletedTurns(count: number, itemId: string) {
  return Array.from({ length: count }, (_, index) => ({
    question: `Q${index + 1} for ${itemId}`,
    answer: `A${index + 1} for ${itemId}`,
  }));
}

describe("ReviewSessionStreamService", () => {
  let reviewSessionRepository: ReviewSessionRepository;
  let questionGenerator: IReviewSessionQuestionGenerator;
  let evaluator: IReviewSessionEvaluator;
  let tokenUsageService: TokenUsageService;
  let service: ReviewSessionStreamService;

  let turnLock: FakeTurnLock;

  beforeEach(() => {
    turnLock = new FakeTurnLock();
    reviewSessionRepository = {
      findByIdAndUserId: vi.fn(),
      appendTurn: vi.fn(),
      setPendingQuestion: vi.fn(),
      saveSuggestions: vi.fn(),
      saveSuggestionsIfMissing: vi.fn().mockResolvedValue(true),
      markPendingReview: vi.fn(),
      markEndedEarly: vi.fn(),
      markCompletedWithoutReview: vi.fn(),
    } as unknown as ReviewSessionRepository;

    questionGenerator = {
      streamQuestion: vi.fn(),
    };

    evaluator = {
      evaluate: vi.fn().mockResolvedValue({
        status: "learned",
        priority: null,
        wentWell: [],
        workOn: [],
      }),
    };

    tokenUsageService = {
      assertWithinLimit: vi.fn().mockResolvedValue(undefined),
      recordUsage: vi.fn().mockResolvedValue(undefined),
    } as unknown as TokenUsageService;

    service = new ReviewSessionStreamService(
      reviewSessionRepository,
      questionGenerator,
      evaluator,
      tokenUsageService,
      turnLock,
    );
  });

  it("throws NotFoundError before SSE when session is missing", async () => {
    vi.mocked(reviewSessionRepository.findByIdAndUserId).mockResolvedValue(null);

    const res = createMockResponse();

    await expect(
      service.streamTurn(1, "missing-session", { interviewLocale: "en" }, res),
    ).rejects.toBeInstanceOf(NotFoundError);

    expect(res.writeHead).not.toHaveBeenCalled();
  });

  it("throws ConflictError before SSE when session is pending_review", async () => {
    vi.mocked(reviewSessionRepository.findByIdAndUserId).mockResolvedValue(
      createSession({ status: "pending_review" }),
    );

    const res = createMockResponse();

    await expect(
      service.streamTurn(1, "review-session-id", { answer: "answer", interviewLocale: "en" }, res),
    ).rejects.toBeInstanceOf(ConflictError);

    expect(res.writeHead).not.toHaveBeenCalled();
  });

  it("throws ConflictError before SSE when session is completed", async () => {
    vi.mocked(reviewSessionRepository.findByIdAndUserId).mockResolvedValue(
      createSession({ status: "completed" }),
    );

    const res = createMockResponse();

    await expect(
      service.streamTurn(1, "review-session-id", { answer: "answer", interviewLocale: "en" }, res),
    ).rejects.toBeInstanceOf(ConflictError);

    expect(res.writeHead).not.toHaveBeenCalled();
  });

  it("replays the pending question without an LLM call when resumed without an answer", async () => {
    vi.mocked(reviewSessionRepository.findByIdAndUserId).mockResolvedValue(
      createSession({
        items: [
          createSessionItem({
            id: "session-item-1",
            turns: createCompletedTurns(1, "session-item-1"),
            pendingQuestion: "What is sharding?",
          }),
        ],
      }),
    );

    const res = createMockResponse();

    await service.streamTurn(1, "review-session-id", { interviewLocale: "en" }, res);

    const output = res.chunks.join("");
    expect(output).toContain('"content":"What is sharding?"');
    expect(output).toContain('"turnsCompleted":1');
    expect(output).toContain("data: [DONE]");
    expect(questionGenerator.streamQuestion).not.toHaveBeenCalled();
    expect(reviewSessionRepository.appendTurn).not.toHaveBeenCalled();
    expect(reviewSessionRepository.setPendingQuestion).not.toHaveBeenCalled();
    expect(tokenUsageService.recordUsage).not.toHaveBeenCalled();
  });

  it("throws BadRequestError before SSE when answering without a pending question", async () => {
    vi.mocked(reviewSessionRepository.findByIdAndUserId).mockResolvedValue(
      createSession(),
    );

    const res = createMockResponse();

    await expect(
      service.streamTurn(1, "review-session-id", { answer: "answer", interviewLocale: "en" }, res),
    ).rejects.toBeInstanceOf(BadRequestError);

    expect(res.writeHead).not.toHaveBeenCalled();
  });

  it("checks the token limit before persisting an answer", async () => {
    vi.mocked(reviewSessionRepository.findByIdAndUserId).mockResolvedValue(
      createSession({
        items: [
          createSessionItem({
            id: "session-item-1",
            pendingQuestion: "What is sharding?",
          }),
        ],
      }),
    );
    vi.mocked(tokenUsageService.assertWithinLimit).mockRejectedValue(
      new Error("Monthly token limit exceeded"),
    );

    const res = createMockResponse();

    await expect(
      service.streamTurn(1, "review-session-id", { answer: "answer", interviewLocale: "en" }, res),
    ).rejects.toThrow("Monthly token limit exceeded");

    expect(reviewSessionRepository.appendTurn).not.toHaveBeenCalled();
    expect(res.writeHead).not.toHaveBeenCalled();
  });

  it("generates a missing question when a previous stream failed after the answer was saved", async () => {
    vi.mocked(reviewSessionRepository.findByIdAndUserId).mockResolvedValue(
      createSession({
        items: [
          createSessionItem({
            id: "session-item-1",
            turns: createCompletedTurns(1, "session-item-1"),
            pendingQuestion: null,
          }),
        ],
      }),
    );
    vi.mocked(questionGenerator.streamQuestion).mockReturnValue(
      createQuestionStream(["Next question?"])(),
    );

    const res = createMockResponse();

    await service.streamTurn(1, "review-session-id", { interviewLocale: "en" }, res);

    expect(questionGenerator.streamQuestion).toHaveBeenCalledTimes(1);
    expect(reviewSessionRepository.setPendingQuestion).toHaveBeenCalledWith(
      "session-item-1",
      "Next question?",
    );
    expect(reviewSessionRepository.appendTurn).not.toHaveBeenCalled();
  });

  it("streams first question, persists pendingQuestion, and emits progress meta", async () => {
    vi.mocked(reviewSessionRepository.findByIdAndUserId).mockResolvedValue(
      createSession(),
    );
    vi.mocked(questionGenerator.streamQuestion).mockReturnValue(
      createQuestionStream(["Can you ", "explain sharding?"])(),
    );

    const res = createMockResponse();

    await service.streamTurn(1, "review-session-id", { interviewLocale: "en" }, res);

    expect(questionGenerator.streamQuestion).toHaveBeenCalledWith(
      {
        topic: "system design",
        angle: "sharding strategies",
        description: "Need to study sharding",
        originalQuestion: null,
        turns: [],
        interviewLocale: "en",
      },
      expect.objectContaining({ callbacks: expect.any(Array) }),
    );
    expect(reviewSessionRepository.setPendingQuestion).toHaveBeenCalledWith(
      "session-item-1",
      "Can you explain sharding?",
    );

    const output = res.chunks.join("");
    expect(output).toContain("event: token");
    expect(output).toContain('"content":"Can you "');
    expect(output).toContain("event: meta");
    expect(output).toContain('"reviewSessionItemId":"session-item-1"');
    expect(output).toContain('"itemIndex":0');
    expect(output).toContain('"turnsCompleted":0');
    expect(output).toContain(`"questionsPerItem":${QUESTION_COUNT}`);
    expect(output).toContain('"status":"in_progress"');
    expect(output).not.toContain('"status":"evaluating"');
    expect(output).toContain("data: [DONE]");
    expect(tokenUsageService.recordUsage).toHaveBeenCalled();
    expect(reviewSessionRepository.appendTurn).not.toHaveBeenCalled();
  });

  it("appends a turn and streams the next question for the same item", async () => {
    vi.mocked(reviewSessionRepository.findByIdAndUserId).mockResolvedValue(
      createSession({
        items: [
          createSessionItem({
            id: "session-item-1",
            pendingQuestion: "What is sharding?",
            turns: [],
          }),
        ],
      }),
    );
    vi.mocked(questionGenerator.streamQuestion).mockReturnValue(
      createQuestionStream(["Follow-up question"])(),
    );

    const res = createMockResponse();

    await service.streamTurn(1, "review-session-id", { answer: "It splits data", interviewLocale: "en" }, res);

    expect(reviewSessionRepository.appendTurn).toHaveBeenCalledWith(
      "session-item-1",
      { question: "What is sharding?", answer: "It splits data", kind: "answer" },
    );
    expect(questionGenerator.streamQuestion).toHaveBeenCalledWith(
      expect.objectContaining({
        turns: [{ question: "What is sharding?", answer: "It splits data" }],
        interviewLocale: "en",
      }),
      expect.any(Object),
    );

    const output = res.chunks.join("");
    expect(output).toContain('"turnsCompleted":1');
    expect(output).toContain("event: meta");
    expect(output).not.toContain('"status":"evaluating"');
  });

  it("passes only the current item turns into question generation", async () => {
    const itemOneTurns = createCompletedTurns(QUESTION_COUNT, "session-item-1");
    const itemTwoTurns = createCompletedTurns(1, "session-item-2");

    vi.mocked(reviewSessionRepository.findByIdAndUserId).mockResolvedValue(
      createSession({
        items: [
          createSessionItem({
            id: "session-item-1",
            order: 0,
            topic: "topic-a",
            description: "desc-a",
            turns: itemOneTurns,
          }),
          createSessionItem({
            id: "session-item-2",
            order: 1,
            topic: "topic-b",
            description: "desc-b",
            turns: itemTwoTurns,
            pendingQuestion: "Pending on item 2",
          }),
        ],
      }),
    );
    vi.mocked(questionGenerator.streamQuestion).mockReturnValue(
      createQuestionStream(["Next question"])(),
    );

    const res = createMockResponse();

    await service.streamTurn(1, "review-session-id", { answer: "answer for item 2", interviewLocale: "en" }, res);

    expect(questionGenerator.streamQuestion).toHaveBeenCalledWith(
      {
        topic: "topic-b",
        angle: "sharding strategies",
        description: "desc-b",
        originalQuestion: null,
        turns: [
          ...itemTwoTurns,
          { question: "Pending on item 2", answer: "answer for item 2" },
        ],
        interviewLocale: "en",
      },
      expect.any(Object),
    );
    expect(questionGenerator.streamQuestion).not.toHaveBeenCalledWith(
      expect.objectContaining({ topic: "topic-a" }),
      expect.any(Object),
    );
  });

  it("moves to the next item after the current item reaches N turns", async () => {
    const completedTurns = createCompletedTurns(QUESTION_COUNT - 1, "session-item-1");

    vi.mocked(reviewSessionRepository.findByIdAndUserId).mockResolvedValue(
      createSession({
        items: [
          createSessionItem({
            id: "session-item-1",
            order: 0,
            turns: completedTurns,
            pendingQuestion: "Final question for item 1",
          }),
          createSessionItem({
            id: "session-item-2",
            order: 1,
            topic: "rest apis",
            description: "Need REST practice",
            turns: [],
          }),
        ],
      }),
    );
    vi.mocked(questionGenerator.streamQuestion).mockReturnValue(
      createQuestionStream(["First question for item 2"])(),
    );

    const res = createMockResponse();

    await service.streamTurn(1, "review-session-id", { answer: "final answer", interviewLocale: "en" }, res);

    expect(questionGenerator.streamQuestion).toHaveBeenCalledWith(
      {
        topic: "rest apis",
        angle: "sharding strategies",
        description: "Need REST practice",
        originalQuestion: null,
        turns: [],
        interviewLocale: "en",
      },
      expect.any(Object),
    );

    const output = res.chunks.join("");
    expect(output).toContain('"reviewSessionItemId":"session-item-2"');
    expect(output).toContain('"itemIndex":1');
    expect(output).toContain('"turnsCompleted":0');
    expect(output).not.toContain('"status":"evaluating"');
  });

  it("runs evaluation only after all items reach N turns", async () => {
    const itemOneTurns = createCompletedTurns(QUESTION_COUNT, "session-item-1");
    const itemTwoTurns = createCompletedTurns(
      QUESTION_COUNT - 1,
      "session-item-2",
    );

    vi.mocked(reviewSessionRepository.findByIdAndUserId)
      .mockResolvedValueOnce(
        createSession({
          items: [
            createSessionItem({
              id: "session-item-1",
              order: 0,
              turns: itemOneTurns,
            }),
            createSessionItem({
              id: "session-item-2",
              order: 1,
              topic: "rest apis",
              turns: itemTwoTurns,
              pendingQuestion: "Last question for item 2",
            }),
          ],
        }),
      )
      // Stored state once the last answer is saved; no item has a result yet.
      .mockResolvedValueOnce(
        createSession({
          items: [
            createSessionItem({
              id: "session-item-1",
              order: 0,
              turns: itemOneTurns,
            }),
            createSessionItem({
              id: "session-item-2",
              order: 1,
              topic: "rest apis",
              turns: [
                ...itemTwoTurns,
                {
                  question: "Last question for item 2",
                  answer: "final answer",
                },
              ],
            }),
          ],
        }),
      )
      .mockResolvedValueOnce(
        createSession({
          status: "pending_review",
          items: [
            createSessionItem({
              id: "session-item-1",
              order: 0,
              turns: itemOneTurns,
              suggestedStatus: "active",
              suggestedPriority: "medium",
              wentWell: ["Cited sharding trade-offs"],
              workOn: ["Missed replication lag"],
            }),
            createSessionItem({
              id: "session-item-2",
              order: 1,
              topic: "rest apis",
              turns: [
                ...itemTwoTurns,
                {
                  question: "Last question for item 2",
                  answer: "final answer",
                },
              ],
              suggestedStatus: "learned",
              suggestedPriority: null,
              wentWell: ["Covered REST caching"],
              workOn: ["Skipped idempotency"],
            }),
          ],
        }),
      );

    vi.mocked(evaluator.evaluate)
      .mockResolvedValueOnce({
        status: "active",
        priority: "medium",
        wentWell: ["Cited sharding trade-offs"],
        workOn: ["Missed replication lag"],
      })
      .mockResolvedValueOnce({
        status: "learned",
        priority: null,
        wentWell: ["Covered REST caching"],
        workOn: ["Skipped idempotency"],
      });

    const res = createMockResponse();

    await service.streamTurn(1, "review-session-id", { answer: "final answer", interviewLocale: "pt" }, res);

    expect(questionGenerator.streamQuestion).not.toHaveBeenCalled();
    expect(evaluator.evaluate).toHaveBeenCalledTimes(2);
    expect(evaluator.evaluate).toHaveBeenCalledWith(
      expect.objectContaining({
        topic: "system design",
        turns: itemOneTurns,
        interviewLocale: "pt",
      }),
      expect.any(Object),
    );
    expect(evaluator.evaluate).toHaveBeenCalledWith(
      expect.objectContaining({
        topic: "rest apis",
        turns: expect.arrayContaining([
          { question: "Last question for item 2", answer: "final answer" },
        ]),
        interviewLocale: "pt",
      }),
      expect.any(Object),
    );
    expect(reviewSessionRepository.markPendingReview).toHaveBeenCalledWith(
      "review-session-id",
      "pt",
    );
    expect(reviewSessionRepository.saveSuggestions).toHaveBeenCalledWith(
      "session-item-1",
      {
        status: "active",
        priority: "medium",
        wentWell: ["Cited sharding trade-offs"],
        workOn: ["Missed replication lag"],
      },
    );
    expect(reviewSessionRepository.saveSuggestions).toHaveBeenCalledWith(
      "session-item-2",
      {
        status: "learned",
        priority: null,
        wentWell: ["Covered REST caching"],
        workOn: ["Skipped idempotency"],
      },
    );

    const output = res.chunks.join("");
    expect(output.indexOf('"status":"evaluating"')).toBeGreaterThanOrEqual(0);
    expect(output.indexOf('"status":"evaluating"')).toBeLessThan(
      output.indexOf('"status":"pending_review"'),
    );
    expect(output).toContain('"interviewLocale":"pt"');
    expect(output).toContain('"status":"pending_review"');
    expect(output).toContain('"suggestedStatus":"active"');
    expect(output).toContain('"suggestedStatus":"learned"');
    expect(output).toContain('"wentWell":["Cited sharding trade-offs"]');
    expect(output).toContain('"workOn":["Missed replication lag"]');
    expect(output).toContain('"wentWell":["Covered REST caching"]');
    expect(output).toContain('"workOn":["Skipped idempotency"]');
    expect(output).toContain("data: [DONE]");
  });

  it("keeps failed evaluation items without suggestions and emits per-item errors", async () => {
    const completedTurns = createCompletedTurns(
      QUESTION_COUNT - 1,
      "session-item-1",
    );

    vi.mocked(reviewSessionRepository.findByIdAndUserId)
      .mockResolvedValueOnce(
        createSession({
          items: [
            createSessionItem({
              id: "session-item-1",
              turns: completedTurns,
              pendingQuestion: "Last question",
            }),
          ],
        }),
      )
      .mockResolvedValueOnce(
        createSession({
          items: [
            createSessionItem({
              id: "session-item-1",
              turns: [
                ...completedTurns,
                { question: "Last question", answer: "final answer" },
              ],
            }),
          ],
        }),
      )
      .mockResolvedValueOnce(
        createSession({
          status: "pending_review",
          items: [
            createSessionItem({
              id: "session-item-1",
              turns: [
                ...completedTurns,
                { question: "Last question", answer: "final answer" },
              ],
              suggestedStatus: null,
              suggestedPriority: null,
            }),
          ],
        }),
      );

    vi.mocked(evaluator.evaluate).mockRejectedValue(
      new Error("OpenAI rate limit"),
    );

    const res = createMockResponse();

    await service.streamTurn(1, "review-session-id", { answer: "final answer", interviewLocale: "en" }, res);

    expect(reviewSessionRepository.saveSuggestions).toHaveBeenCalledWith(
      "session-item-1",
      null,
    );
    expect(reviewSessionRepository.markPendingReview).toHaveBeenCalledWith(
      "review-session-id",
      "en",
    );

    const output = res.chunks.join("");
    expect(output).toContain("event: error");
    expect(output).toContain('"reviewSessionItemId":"session-item-1"');
    // Safe copy and a code; the raw provider text is only logged.
    expect(output).not.toContain("OpenAI rate limit");
    expect(output).toContain('"code":"stream_failed"');
    expect(output.indexOf('"status":"evaluating"')).toBeGreaterThanOrEqual(0);
    expect(output.indexOf('"status":"evaluating"')).toBeLessThan(
      output.indexOf('"status":"pending_review"'),
    );
    expect(output).toContain('"status":"pending_review"');
    expect(output).toContain('"wentWell":[]');
    expect(output).toContain('"workOn":[]');
  });

  it("passes stream-body interviewLocale into question generation", async () => {
    vi.mocked(reviewSessionRepository.findByIdAndUserId).mockResolvedValue(
      createSession({ interviewLocale: "en" }),
    );
    vi.mocked(questionGenerator.streamQuestion).mockReturnValue(
      createQuestionStream(["Pergunta em português"])(),
    );

    const res = createMockResponse();

    await service.streamTurn(
      1,
      "review-session-id",
      { interviewLocale: "pt" },
      res,
    );

    expect(questionGenerator.streamQuestion).toHaveBeenCalledWith(
      expect.objectContaining({ interviewLocale: "pt" }),
      expect.any(Object),
    );
  });

  it("does not persist pendingQuestion when the client disconnects mid-stream", async () => {
    let resumeSecondChunk: () => void = () => undefined;

    vi.mocked(reviewSessionRepository.findByIdAndUserId).mockResolvedValue(
      createSession(),
    );
    vi.mocked(questionGenerator.streamQuestion).mockReturnValue(
      (async function* () {
        yield { content: "Partial" };
        await new Promise<void>((resolve) => {
          resumeSecondChunk = resolve;
        });
        yield { content: " question" };
        return { content: "Partial question" };
      })(),
    );

    const res = createMockResponse();
    const streamPromise = service.streamTurn(
      1,
      "review-session-id",
      { interviewLocale: "en" },
      res,
    );

    await vi.waitFor(() => {
      expect(res.chunks.join("")).toContain("Partial");
    });

    res.emitClose();
    resumeSecondChunk();
    await streamPromise;

    expect(reviewSessionRepository.setPendingQuestion).not.toHaveBeenCalled();
    expect(res.chunks.join("")).not.toContain("event: meta");
  });

  it("re-runs an unfinished evaluation when resumed without an answer", async () => {
    const completeSession = createSession({
      items: [
        createSessionItem({
          id: "session-item-1",
          turns: createCompletedTurns(QUESTION_COUNT, "session-item-1"),
          pendingQuestion: null,
        }),
      ],
    });
    vi.mocked(reviewSessionRepository.findByIdAndUserId)
      .mockResolvedValueOnce(completeSession)
      .mockResolvedValueOnce(completeSession)
      .mockResolvedValueOnce({ ...completeSession, status: "pending_review" });
    vi.mocked(evaluator.evaluate).mockResolvedValue({
      status: "learned",
      wentWell: ["Clear"],
      workOn: [],
    } as never);

    const res = createMockResponse();

    await service.streamTurn(1, "review-session-id", { interviewLocale: "en" }, res);

    expect(evaluator.evaluate).toHaveBeenCalledTimes(1);
    expect(reviewSessionRepository.markPendingReview).toHaveBeenCalledWith(
      "review-session-id",
      "en",
    );
    expect(res.chunks.join("")).toContain('"status":"pending_review"');
  });

  it("persists the evaluation even when the client disconnects while evaluating", async () => {
    let finishEvaluation: () => void = () => undefined;
    vi.mocked(reviewSessionRepository.findByIdAndUserId).mockResolvedValue(
      createSession({
        items: [
          createSessionItem({
            id: "session-item-1",
            turns: createCompletedTurns(QUESTION_COUNT - 1, "session-item-1"),
            pendingQuestion: "Last question?",
          }),
        ],
      }),
    );
    vi.mocked(evaluator.evaluate).mockImplementation(
      () =>
        new Promise((resolve) => {
          finishEvaluation = () =>
            resolve({ status: "learned", wentWell: [], workOn: [] } as never);
        }),
    );

    const res = createMockResponse();
    const streamPromise = service.streamTurn(
      1,
      "review-session-id",
      { answer: "Final answer", interviewLocale: "en" },
      res,
    );

    await vi.waitFor(() => {
      expect(res.chunks.join("")).toContain('"status":"evaluating"');
    });

    res.emitClose();
    finishEvaluation();
    await streamPromise;

    expect(reviewSessionRepository.saveSuggestions).toHaveBeenCalledTimes(1);
    expect(reviewSessionRepository.markPendingReview).toHaveBeenCalledWith(
      "review-session-id",
      "en",
    );
    expect(res.chunks.join("")).not.toContain('"status":"pending_review"');
  });

  describe("evaluating each item as soon as it ends", () => {
    const itemOneDone = createCompletedTurns(QUESTION_COUNT, "session-item-1");
    const itemTwoAlmostDone = createCompletedTurns(
      QUESTION_COUNT - 1,
      "session-item-2",
    );
    const itemTwoDone = [
      ...itemTwoAlmostDone,
      { question: "Last question for item 2", answer: "final answer" },
    ];
    const activeEvaluation: ReviewSessionEvaluationOutput = {
      status: "active",
      priority: "medium",
      wentWell: ["Cited sharding trade-offs"],
      workOn: ["Missed replication lag"],
    };
    const learnedEvaluation: ReviewSessionEvaluationOutput = {
      status: "learned",
      priority: null,
      wentWell: ["Covered REST caching"],
      workOn: [],
    };

    // Item 1 waits for its last answer; item 2 has not started.
    function sessionBeforeItemOneEnds() {
      return createSession({
        items: [
          createSessionItem({
            id: "session-item-1",
            order: 0,
            turns: createCompletedTurns(QUESTION_COUNT - 1, "session-item-1"),
            pendingQuestion: "Last question for item 1",
          }),
          createSessionItem({
            id: "session-item-2",
            order: 1,
            topic: "rest apis",
          }),
        ],
      });
    }

    // Item 1 is done; item 2 waits for its last answer.
    function sessionBeforeLastAnswer(
      itemOne: Partial<ReviewSessionItemRecord> = {},
    ) {
      return createSession({
        items: [
          createSessionItem({
            id: "session-item-1",
            order: 0,
            turns: itemOneDone,
            ...itemOne,
          }),
          createSessionItem({
            id: "session-item-2",
            order: 1,
            topic: "rest apis",
            turns: itemTwoAlmostDone,
            pendingQuestion: "Last question for item 2",
          }),
        ],
      });
    }

    function storedAfterLastAnswer(
      itemOne: Partial<ReviewSessionItemRecord> = {},
    ) {
      return createSession({
        items: [
          createSessionItem({
            id: "session-item-1",
            order: 0,
            turns: itemOneDone,
            ...itemOne,
          }),
          createSessionItem({
            id: "session-item-2",
            order: 1,
            topic: "rest apis",
            turns: itemTwoDone,
          }),
        ],
      });
    }

    const itemOneEvaluated: Partial<ReviewSessionItemRecord> = {
      suggestedStatus: "active",
      suggestedPriority: "medium",
      wentWell: ["Cited sharding trade-offs"],
      workOn: ["Missed replication lag"],
    };

    it("evaluates an item in the background after its last answer, without delaying the next question", async () => {
      vi.mocked(reviewSessionRepository.findByIdAndUserId).mockResolvedValue(
        sessionBeforeItemOneEnds(),
      );
      vi.mocked(questionGenerator.streamQuestion).mockReturnValue(
        createQuestionStream(["First question for item 2"])(),
      );
      let finishEvaluation: () => void = () => undefined;
      vi.mocked(evaluator.evaluate).mockImplementation(
        () =>
          new Promise((resolve) => {
            finishEvaluation = () => resolve(activeEvaluation);
          }),
      );

      const res = createMockResponse();
      await service.streamTurn(
        1,
        "review-session-id",
        { answer: "item 1 final answer", interviewLocale: "pt" },
        res,
      );

      // The turn ended with the next question while the evaluation runs.
      const output = res.chunks.join("");
      expect(output).toContain('"reviewSessionItemId":"session-item-2"');
      expect(output).toContain("data: [DONE]");
      expect(output).not.toContain('"status":"evaluating"');
      expect(evaluator.evaluate).toHaveBeenCalledTimes(1);
      expect(evaluator.evaluate).toHaveBeenCalledWith(
        {
          topic: "system design",
          angle: "sharding strategies",
          description: "Need to study sharding",
          currentPriority: "high",
          turns: [
            ...createCompletedTurns(QUESTION_COUNT - 1, "session-item-1"),
            {
              question: "Last question for item 1",
              answer: "item 1 final answer",
            },
          ],
          interviewLocale: "pt",
        },
        expect.objectContaining({ callbacks: expect.any(Array) }),
      );
      expect(
        reviewSessionRepository.saveSuggestionsIfMissing,
      ).not.toHaveBeenCalled();

      finishEvaluation();

      await vi.waitFor(() => {
        expect(
          reviewSessionRepository.saveSuggestionsIfMissing,
        ).toHaveBeenCalledWith("session-item-1", {
          status: "active",
          priority: "medium",
          wentWell: ["Cited sharding trade-offs"],
          workOn: ["Missed replication lag"],
        });
      });
      expect(reviewSessionRepository.saveSuggestions).not.toHaveBeenCalled();
      expect(reviewSessionRepository.markPendingReview).not.toHaveBeenCalled();
    });

    it("does not evaluate an item before its last answer", async () => {
      vi.mocked(reviewSessionRepository.findByIdAndUserId).mockResolvedValue(
        createSession({
          items: [
            createSessionItem({
              id: "session-item-1",
              pendingQuestion: "First question",
            }),
          ],
        }),
      );
      vi.mocked(questionGenerator.streamQuestion).mockReturnValue(
        createQuestionStream(["Follow-up"])(),
      );

      await service.streamTurn(
        1,
        "review-session-id",
        { answer: "first answer", interviewLocale: "en" },
        createMockResponse(),
      );

      expect(evaluator.evaluate).not.toHaveBeenCalled();
    });

    it("at the end evaluates only the items without a stored result", async () => {
      vi.mocked(reviewSessionRepository.findByIdAndUserId)
        .mockResolvedValueOnce(sessionBeforeLastAnswer(itemOneEvaluated))
        .mockResolvedValueOnce(storedAfterLastAnswer(itemOneEvaluated))
        .mockResolvedValueOnce({
          ...storedAfterLastAnswer(itemOneEvaluated),
          status: "pending_review",
        });
      vi.mocked(evaluator.evaluate).mockResolvedValue(learnedEvaluation);

      const res = createMockResponse();
      await service.streamTurn(
        1,
        "review-session-id",
        { answer: "final answer", interviewLocale: "en" },
        res,
      );

      expect(evaluator.evaluate).toHaveBeenCalledTimes(1);
      expect(evaluator.evaluate).toHaveBeenCalledWith(
        expect.objectContaining({ topic: "rest apis", turns: itemTwoDone }),
        expect.any(Object),
      );
      expect(reviewSessionRepository.saveSuggestions).toHaveBeenCalledTimes(1);
      expect(reviewSessionRepository.saveSuggestions).toHaveBeenCalledWith(
        "session-item-2",
        {
          status: "learned",
          priority: null,
          wentWell: ["Covered REST caching"],
          workOn: [],
        },
      );
      expect(reviewSessionRepository.markPendingReview).toHaveBeenCalledWith(
        "review-session-id",
        "en",
      );

      const output = res.chunks.join("");
      expect(output.indexOf('"status":"evaluating"')).toBeGreaterThanOrEqual(0);
      expect(output.indexOf('"status":"evaluating"')).toBeLessThan(
        output.indexOf('"status":"pending_review"'),
      );
      expect(output).toContain('"suggestedStatus":"active"');
      expect(output).toContain("data: [DONE]");
    });

    it("waits for a background evaluation still running instead of starting another one", async () => {
      let finishItemOne: () => void = () => undefined;
      vi.mocked(evaluator.evaluate).mockImplementation((input) =>
        input.topic === "system design"
          ? new Promise((resolve) => {
              finishItemOne = () => resolve(activeEvaluation);
            })
          : Promise.resolve(learnedEvaluation),
      );
      vi.mocked(questionGenerator.streamQuestion).mockReturnValue(
        createQuestionStream(["First question for item 2"])(),
      );

      // Turn 1: the last answer for item 1 starts its evaluation.
      vi.mocked(
        reviewSessionRepository.findByIdAndUserId,
      ).mockResolvedValueOnce(sessionBeforeItemOneEnds());
      await service.streamTurn(
        1,
        "review-session-id",
        { answer: "item 1 final answer", interviewLocale: "en" },
        createMockResponse(),
      );
      expect(evaluator.evaluate).toHaveBeenCalledTimes(1);

      // Turn 2: the last answer of the session, while item 1 is still running.
      vi.mocked(reviewSessionRepository.findByIdAndUserId)
        .mockResolvedValueOnce(sessionBeforeLastAnswer())
        .mockResolvedValueOnce(storedAfterLastAnswer(itemOneEvaluated))
        .mockResolvedValueOnce({
          ...storedAfterLastAnswer(itemOneEvaluated),
          status: "pending_review",
        });
      const res = createMockResponse();
      const lastTurn = service.streamTurn(
        1,
        "review-session-id",
        { answer: "final answer", interviewLocale: "en" },
        res,
      );

      await vi.waitFor(() => {
        expect(res.chunks.join("")).toContain('"status":"evaluating"');
      });
      expect(reviewSessionRepository.markPendingReview).not.toHaveBeenCalled();

      finishItemOne();
      await lastTurn;

      // Item 1 once in the background, item 2 once at the end.
      expect(evaluator.evaluate).toHaveBeenCalledTimes(2);
      expect(
        reviewSessionRepository.saveSuggestionsIfMissing,
      ).toHaveBeenCalledTimes(1);
      expect(
        reviewSessionRepository.saveSuggestionsIfMissing,
      ).toHaveBeenCalledWith("session-item-1", expect.any(Object));
      expect(reviewSessionRepository.saveSuggestions).toHaveBeenCalledTimes(1);
      expect(reviewSessionRepository.saveSuggestions).toHaveBeenCalledWith(
        "session-item-2",
        expect.any(Object),
      );
      expect(
        vi.mocked(reviewSessionRepository.saveSuggestionsIfMissing).mock
          .invocationCallOrder[0],
      ).toBeLessThan(
        vi.mocked(reviewSessionRepository.markPendingReview).mock
          .invocationCallOrder[0]!,
      );
      expect(res.chunks.join("")).toContain('"status":"pending_review"');
    });

    it("evaluates again at the end an item whose background evaluation failed", async () => {
      vi.mocked(evaluator.evaluate).mockRejectedValueOnce(
        new Error("OpenAI rate limit"),
      );
      vi.mocked(questionGenerator.streamQuestion).mockReturnValue(
        createQuestionStream(["First question for item 2"])(),
      );
      vi.mocked(
        reviewSessionRepository.findByIdAndUserId,
      ).mockResolvedValueOnce(sessionBeforeItemOneEnds());

      const firstRes = createMockResponse();
      await service.streamTurn(
        1,
        "review-session-id",
        { answer: "item 1 final answer", interviewLocale: "en" },
        firstRes,
      );

      // The failure stays out of the stream and nothing is stored.
      await vi.waitFor(() => {
        expect(evaluator.evaluate).toHaveBeenCalledTimes(1);
      });
      expect(firstRes.chunks.join("")).not.toContain("event: error");
      expect(
        reviewSessionRepository.saveSuggestionsIfMissing,
      ).not.toHaveBeenCalled();

      vi.mocked(evaluator.evaluate)
        .mockResolvedValueOnce(activeEvaluation)
        .mockResolvedValueOnce(learnedEvaluation);
      vi.mocked(reviewSessionRepository.findByIdAndUserId)
        .mockResolvedValueOnce(sessionBeforeLastAnswer())
        .mockResolvedValueOnce(storedAfterLastAnswer())
        .mockResolvedValueOnce({
          ...storedAfterLastAnswer(itemOneEvaluated),
          status: "pending_review",
        });

      const res = createMockResponse();
      await service.streamTurn(
        1,
        "review-session-id",
        { answer: "final answer", interviewLocale: "en" },
        res,
      );

      expect(evaluator.evaluate).toHaveBeenCalledTimes(3);
      expect(reviewSessionRepository.saveSuggestions).toHaveBeenCalledWith(
        "session-item-1",
        {
          status: "active",
          priority: "medium",
          wentWell: ["Cited sharding trade-offs"],
          workOn: ["Missed replication lag"],
        },
      );
      expect(reviewSessionRepository.saveSuggestions).toHaveBeenCalledWith(
        "session-item-2",
        expect.objectContaining({ status: "learned" }),
      );
      expect(res.chunks.join("")).toContain('"status":"pending_review"');
      expect(res.chunks.join("")).not.toContain("event: error");
    });
  });

  describe("per-session turn lock", () => {
    const lockKey = "review-session:turn:review-session-id";

    it("refuses an answer with 409 turn_in_progress while a turn is running, without saving it", async () => {
      await turnLock.acquire(lockKey);

      const res = createMockResponse();
      await expect(
        service.streamTurn(
          1,
          "review-session-id",
          { answer: "My answer", interviewLocale: "en" },
          res,
        ),
      ).rejects.toMatchObject({ statusCode: 409, code: "turn_in_progress" });

      expect(res.writeHead).not.toHaveBeenCalled();
      expect(reviewSessionRepository.appendTurn).not.toHaveBeenCalled();
    });

    it("releases the lock after a turn, even a failed one", async () => {
      vi.mocked(reviewSessionRepository.findByIdAndUserId).mockResolvedValue(
        createSession(),
      );
      vi.mocked(questionGenerator.streamQuestion).mockImplementation(
        async function* () {
          yield { content: "Q" };
          throw new Error("model failed");
        },
      );

      await service.streamTurn(
        1,
        "review-session-id",
        { interviewLocale: "en" },
        createMockResponse(),
      );

      expect(turnLock.acquired).toEqual([lockKey]);
      expect(turnLock.released).toEqual([lockKey]);
    });
  });

  it("pings while the question is being generated and stops afterwards", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    vi.mocked(reviewSessionRepository.findByIdAndUserId).mockResolvedValue(
      createSession(),
    );
    let think: () => void = () => undefined;
    let started = false;
    vi.mocked(questionGenerator.streamQuestion).mockImplementation(
      async function* () {
        started = true;
        await new Promise<void>((r) => {
          think = r;
        });
        yield { content: "Q?" };
        return { content: "Q?" };
      },
    );

    const res = createMockResponse();
    const turn = service.streamTurn(
      1,
      "review-session-id",
      { interviewLocale: "en" },
      res,
    );
    await vi.waitFor(() => expect(started).toBe(true));
    vi.advanceTimersByTime(15_000);
    expect(res.chunks).toContain(": ping\n\n");

    think();
    await turn;
    expect(vi.getTimerCount()).toBe(0);
    vi.useRealTimers();
  });

  describe("candidate actions", () => {
    function finalMeta(res: ReturnType<typeof createMockResponse>) {
      const metas = res.chunks.flatMap((chunk, index) =>
        chunk === "event: meta\n"
          ? [JSON.parse(res.chunks[index + 1]!.slice("data: ".length))]
          : [],
      );
      return metas[metas.length - 1];
    }

    it("repeat stores a repeat turn and resends the pending question without consuming a question", async () => {
      const answered = createCompletedTurns(1, "session-item-1");
      vi.mocked(reviewSessionRepository.findByIdAndUserId).mockResolvedValue(
        createSession({
          items: [
            createSessionItem({
              id: "session-item-1",
              turns: answered,
              pendingQuestion: "Q2 for session-item-1",
            }),
          ],
        }),
      );

      const res = createMockResponse();
      await service.streamTurn(
        1,
        "review-session-id",
        { action: "repeat", answer: "ignored", interviewLocale: "en" },
        res,
      );

      expect(reviewSessionRepository.appendTurn).toHaveBeenCalledWith(
        "session-item-1",
        { question: "Q2 for session-item-1", answer: "[repeat]", kind: "repeat" },
        { keepPendingQuestion: true },
      );
      expect(reviewSessionRepository.setPendingQuestion).not.toHaveBeenCalled();
      expect(questionGenerator.streamQuestion).not.toHaveBeenCalled();
      expect(evaluator.evaluate).not.toHaveBeenCalled();

      const output = res.chunks.join("");
      expect(output).toContain('"content":"Q2 for session-item-1"');
      expect(output).toContain('"turnsCompleted":1');
    });

    it("repeat turns never count toward the questions of an item", async () => {
      const turns = [
        ...createCompletedTurns(QUESTION_COUNT - 1, "session-item-1"),
        { question: "Q3", answer: "[repeat]", kind: "repeat" as const },
        { question: "Q3", answer: "[repeat]", kind: "repeat" as const },
      ];
      vi.mocked(reviewSessionRepository.findByIdAndUserId).mockResolvedValue(
        createSession({
          items: [
            createSessionItem({
              id: "session-item-1",
              turns,
              pendingQuestion: "Q3",
            }),
          ],
        }),
      );

      const res = createMockResponse();
      await service.streamTurn(1, "review-session-id", { interviewLocale: "en" }, res);

      expect(evaluator.evaluate).not.toHaveBeenCalled();
      expect(reviewSessionRepository.markPendingReview).not.toHaveBeenCalled();
      expect(res.chunks.join("")).toContain(
        `"turnsCompleted":${QUESTION_COUNT - 1}`,
      );
    });

    it("leaves action turns out of question generation", async () => {
      const turns = [
        { question: "Q1", answer: "A1", kind: "answer" as const },
        { question: "Q2", answer: "[repeat]", kind: "repeat" as const },
        { question: "Q2", answer: "A2", kind: "answer" as const },
      ];
      vi.mocked(reviewSessionRepository.findByIdAndUserId).mockResolvedValue(
        createSession({
          items: [createSessionItem({ id: "session-item-1", turns })],
        }),
      );
      vi.mocked(questionGenerator.streamQuestion).mockReturnValue(
        createQuestionStream(["Q3"])(),
      );

      const res = createMockResponse();
      await service.streamTurn(1, "review-session-id", { interviewLocale: "en" }, res);

      expect(questionGenerator.streamQuestion).toHaveBeenCalledWith(
        expect.objectContaining({
          turns: [
            { question: "Q1", answer: "A1" },
            { question: "Q2", answer: "A2" },
          ],
        }),
        expect.any(Object),
      );
    });

    it.each(["repeat", "skip"] as const)(
      "%s without a pending question fails before SSE and stores nothing",
      async (action) => {
        vi.mocked(reviewSessionRepository.findByIdAndUserId).mockResolvedValue(
          createSession(),
        );

        const res = createMockResponse();
        await expect(
          service.streamTurn(
            1,
            "review-session-id",
            { action, interviewLocale: "en" },
            res,
          ),
        ).rejects.toBeInstanceOf(BadRequestError);

        expect(reviewSessionRepository.appendTurn).not.toHaveBeenCalled();
        expect(res.writeHead).not.toHaveBeenCalled();
      },
    );

    it("skip marks the item skipped and moves to the next item without evaluating it", async () => {
      vi.mocked(reviewSessionRepository.findByIdAndUserId).mockResolvedValue(
        createSession({
          items: [
            createSessionItem({
              id: "session-item-1",
              order: 0,
              turns: createCompletedTurns(1, "session-item-1"),
              pendingQuestion: "Q2 for session-item-1",
            }),
            createSessionItem({
              id: "session-item-2",
              order: 1,
              topic: "rest apis",
            }),
          ],
        }),
      );
      vi.mocked(questionGenerator.streamQuestion).mockReturnValue(
        createQuestionStream(["First question for item 2"])(),
      );

      const res = createMockResponse();
      await service.streamTurn(
        1,
        "review-session-id",
        { action: "skip", answer: "ignored", interviewLocale: "en" },
        res,
      );

      expect(reviewSessionRepository.appendTurn).toHaveBeenCalledWith(
        "session-item-1",
        { question: "Q2 for session-item-1", answer: "[skip]", kind: "skip" },
        { markSkipped: true },
      );
      expect(questionGenerator.streamQuestion).toHaveBeenCalledWith(
        expect.objectContaining({ topic: "rest apis", turns: [] }),
        expect.any(Object),
      );
      expect(reviewSessionRepository.setPendingQuestion).toHaveBeenCalledWith(
        "session-item-2",
        "First question for item 2",
      );
      await vi.waitFor(() => undefined);
      expect(evaluator.evaluate).not.toHaveBeenCalled();
      expect(reviewSessionRepository.saveSuggestionsIfMissing).not.toHaveBeenCalled();
      expect(res.chunks.join("")).toContain('"reviewSessionItemId":"session-item-2"');
    });

    it("skip on the last item ends the session and evaluates only the answered items", async () => {
      const itemOne = createSessionItem({
        id: "session-item-1",
        order: 0,
        turns: createCompletedTurns(QUESTION_COUNT, "session-item-1"),
      });
      const itemTwo = createSessionItem({
        id: "session-item-2",
        order: 1,
        turns: createCompletedTurns(1, "session-item-2"),
        pendingQuestion: "Q2 for session-item-2",
      });
      const skippedTwo = {
        ...itemTwo,
        pendingQuestion: null,
        skipped: true,
        turns: [
          ...itemTwo.turns,
          { question: "Q2 for session-item-2", answer: "[skip]", kind: "skip" as const },
        ],
      };
      vi.mocked(reviewSessionRepository.findByIdAndUserId)
        .mockResolvedValueOnce(createSession({ items: [itemOne, itemTwo] }))
        .mockResolvedValueOnce(createSession({ items: [itemOne, skippedTwo] }))
        .mockResolvedValueOnce(
          createSession({
            status: "pending_review",
            items: [
              { ...itemOne, suggestedStatus: "learned" },
              skippedTwo,
            ],
          }),
        );

      const res = createMockResponse();
      await service.streamTurn(
        1,
        "review-session-id",
        { action: "skip", interviewLocale: "en" },
        res,
      );

      expect(evaluator.evaluate).toHaveBeenCalledTimes(1);
      expect(evaluator.evaluate).toHaveBeenCalledWith(
        expect.objectContaining({
          turns: createCompletedTurns(QUESTION_COUNT, "session-item-1"),
        }),
        expect.any(Object),
      );
      expect(reviewSessionRepository.saveSuggestions).toHaveBeenCalledTimes(1);
      expect(reviewSessionRepository.saveSuggestions).toHaveBeenCalledWith(
        "session-item-1",
        expect.any(Object),
      );
      expect(reviewSessionRepository.markPendingReview).toHaveBeenCalled();
      expect(reviewSessionRepository.markEndedEarly).not.toHaveBeenCalled();

      const meta = finalMeta(res);
      expect(meta.status).toBe("pending_review");
      expect(meta.endedEarly).toBe(false);
      expect(meta.report[1]).toMatchObject({
        reviewSessionItemId: "session-item-2",
        skipped: true,
        answered: true,
        suggestedStatus: null,
      });
    });

    it("completes the session with nothing to apply when every item was skipped", async () => {
      const item = createSessionItem({
        id: "session-item-1",
        pendingQuestion: "Q1 for session-item-1",
      });
      const skipped = {
        ...item,
        pendingQuestion: null,
        skipped: true,
        turns: [{ question: "Q1 for session-item-1", answer: "[skip]", kind: "skip" as const }],
      };
      vi.mocked(reviewSessionRepository.findByIdAndUserId)
        .mockResolvedValueOnce(createSession({ items: [item] }))
        .mockResolvedValue(createSession({ items: [skipped] }));

      const res = createMockResponse();
      await service.streamTurn(
        1,
        "review-session-id",
        { action: "skip", interviewLocale: "pt" },
        res,
      );

      expect(evaluator.evaluate).not.toHaveBeenCalled();
      expect(reviewSessionRepository.markPendingReview).not.toHaveBeenCalled();
      expect(reviewSessionRepository.markCompletedWithoutReview).toHaveBeenCalledWith(
        "review-session-id",
        "pt",
      );
      expect(finalMeta(res)).toMatchObject({ status: "completed", endedEarly: false });
    });

    it("end flags the session and evaluates only items with an answer, keeping results saved in the background", async () => {
      const itemOne = createSessionItem({
        id: "session-item-1",
        order: 0,
        turns: createCompletedTurns(QUESTION_COUNT, "session-item-1"),
        suggestedStatus: "active",
        suggestedPriority: "medium",
      });
      const itemTwo = createSessionItem({
        id: "session-item-2",
        order: 1,
        turns: createCompletedTurns(1, "session-item-2"),
        pendingQuestion: "Q2 for session-item-2",
      });
      const itemThree = createSessionItem({ id: "session-item-3", order: 2 });
      const endedTwo = {
        ...itemTwo,
        pendingQuestion: null,
        turns: [
          ...itemTwo.turns,
          { question: "Q2 for session-item-2", answer: "[end]", kind: "end" as const },
        ],
      };
      vi.mocked(reviewSessionRepository.findByIdAndUserId)
        .mockResolvedValueOnce(createSession({ items: [itemOne, itemTwo, itemThree] }))
        .mockResolvedValueOnce(
          createSession({ endedEarly: true, items: [itemOne, endedTwo, itemThree] }),
        )
        .mockResolvedValueOnce(
          createSession({
            status: "pending_review",
            endedEarly: true,
            items: [itemOne, { ...endedTwo, suggestedStatus: "learned" }, itemThree],
          }),
        );

      const res = createMockResponse();
      await service.streamTurn(
        1,
        "review-session-id",
        { action: "end", interviewLocale: "en" },
        res,
      );

      expect(reviewSessionRepository.appendTurn).toHaveBeenCalledWith(
        "session-item-2",
        { question: "Q2 for session-item-2", answer: "[end]", kind: "end" },
      );
      expect(reviewSessionRepository.markEndedEarly).toHaveBeenCalledWith(
        "review-session-id",
      );
      expect(questionGenerator.streamQuestion).not.toHaveBeenCalled();
      expect(evaluator.evaluate).toHaveBeenCalledTimes(1);
      expect(evaluator.evaluate).toHaveBeenCalledWith(
        expect.objectContaining({
          turns: createCompletedTurns(1, "session-item-2"),
        }),
        expect.any(Object),
      );
      expect(reviewSessionRepository.saveSuggestions).toHaveBeenCalledTimes(1);
      expect(reviewSessionRepository.saveSuggestions).toHaveBeenCalledWith(
        "session-item-2",
        expect.any(Object),
      );
      expect(reviewSessionRepository.markPendingReview).toHaveBeenCalledWith(
        "review-session-id",
        "en",
      );

      const meta = finalMeta(res);
      expect(meta).toMatchObject({ status: "pending_review", endedEarly: true });
      expect(meta.report[2]).toMatchObject({
        reviewSessionItemId: "session-item-3",
        skipped: false,
        answered: false,
        suggestedStatus: null,
      });
    });

    it("end before any answer completes the session with nothing to apply", async () => {
      const item = createSessionItem({
        id: "session-item-1",
        pendingQuestion: "Q1 for session-item-1",
      });
      vi.mocked(reviewSessionRepository.findByIdAndUserId).mockResolvedValue(
        createSession({ items: [item] }),
      );

      const res = createMockResponse();
      await service.streamTurn(
        1,
        "review-session-id",
        { action: "end", interviewLocale: "en" },
        res,
      );

      expect(reviewSessionRepository.markEndedEarly).toHaveBeenCalled();
      expect(evaluator.evaluate).not.toHaveBeenCalled();
      expect(reviewSessionRepository.markCompletedWithoutReview).toHaveBeenCalled();
      expect(finalMeta(res)).toMatchObject({ status: "completed", endedEarly: true });
    });

    it("resumes an early end that never finished by running the evaluation, not a new question", async () => {
      vi.mocked(reviewSessionRepository.findByIdAndUserId).mockResolvedValue(
        createSession({
          endedEarly: true,
          items: [
            createSessionItem({
              id: "session-item-1",
              turns: createCompletedTurns(1, "session-item-1"),
            }),
          ],
        }),
      );

      const res = createMockResponse();
      await service.streamTurn(1, "review-session-id", { interviewLocale: "en" }, res);

      expect(questionGenerator.streamQuestion).not.toHaveBeenCalled();
      expect(reviewSessionRepository.markEndedEarly).not.toHaveBeenCalled();
      expect(evaluator.evaluate).toHaveBeenCalledTimes(1);
      expect(reviewSessionRepository.markPendingReview).toHaveBeenCalled();
    });

    it("rejects an answer after an early end that is still being evaluated", async () => {
      vi.mocked(reviewSessionRepository.findByIdAndUserId).mockResolvedValue(
        createSession({
          endedEarly: true,
          items: [createSessionItem({ id: "session-item-1" })],
        }),
      );

      const res = createMockResponse();
      await expect(
        service.streamTurn(
          1,
          "review-session-id",
          { answer: "late", interviewLocale: "en" },
          res,
        ),
      ).rejects.toBeInstanceOf(BadRequestError);
      expect(reviewSessionRepository.appendTurn).not.toHaveBeenCalled();
    });
  });

  describe("turn ids", () => {
    const TURN_ID = "7b0c4c7e-2f1a-4c56-9a49-3f0d5c1e8a11";
    const OLDER_TURN_ID = "1d7f2b9a-6c3e-4e8b-8f1a-2b4c6d8e0f12";

    it("stores the turn id with a new answer", async () => {
      vi.mocked(reviewSessionRepository.findByIdAndUserId).mockResolvedValue(
        createSession({
          items: [
            createSessionItem({
              id: "session-item-1",
              pendingQuestion: "Q1",
            }),
          ],
        }),
      );
      vi.mocked(questionGenerator.streamQuestion).mockReturnValue(
        createQuestionStream(["Q2"])(),
      );

      const res = createMockResponse();
      await service.streamTurn(
        1,
        "review-session-id",
        { answer: "A1", interviewLocale: "en", turnId: TURN_ID },
        res,
      );

      expect(reviewSessionRepository.appendTurn).toHaveBeenCalledWith(
        "session-item-1",
        { question: "Q1", answer: "A1", kind: "answer", turnId: TURN_ID },
      );
    });

    it("does not store a resent answer again and continues the session instead", async () => {
      vi.mocked(reviewSessionRepository.findByIdAndUserId).mockResolvedValue(
        createSession({
          items: [
            createSessionItem({
              id: "session-item-1",
              turns: [
                { question: "Q1", answer: "A1", kind: "answer", turnId: TURN_ID },
              ],
              pendingQuestion: "Q2",
            }),
          ],
        }),
      );

      const res = createMockResponse();
      await service.streamTurn(
        1,
        "review-session-id",
        { answer: "A1", interviewLocale: "en", turnId: TURN_ID },
        res,
      );

      expect(reviewSessionRepository.appendTurn).not.toHaveBeenCalled();
      expect(questionGenerator.streamQuestion).not.toHaveBeenCalled();
      expect(res.chunks.join("")).toContain('"content":"Q2"');
    });

    it("generates the missing question when the resent answer was stored but its reply was not", async () => {
      vi.mocked(reviewSessionRepository.findByIdAndUserId).mockResolvedValue(
        createSession({
          items: [
            createSessionItem({
              id: "session-item-1",
              turns: [
                { question: "Q1", answer: "A1", kind: "answer", turnId: TURN_ID },
              ],
            }),
          ],
        }),
      );
      vi.mocked(questionGenerator.streamQuestion).mockReturnValue(
        createQuestionStream(["Q2"])(),
      );

      const res = createMockResponse();
      await service.streamTurn(
        1,
        "review-session-id",
        { answer: "A1", interviewLocale: "en", turnId: TURN_ID },
        res,
      );

      expect(reviewSessionRepository.appendTurn).not.toHaveBeenCalled();
      expect(reviewSessionRepository.setPendingQuestion).toHaveBeenCalledWith(
        "session-item-1",
        "Q2",
      );
    });

    it("replays the final report when the resent turn finished the session", async () => {
      vi.mocked(reviewSessionRepository.findByIdAndUserId).mockResolvedValue(
        createSession({
          status: "pending_review",
          items: [
            createSessionItem({
              id: "session-item-1",
              turns: [
                ...createCompletedTurns(QUESTION_COUNT - 1, "session-item-1"),
                { question: "Q3", answer: "A3", kind: "answer", turnId: TURN_ID },
              ],
              suggestedStatus: "learned",
            }),
          ],
        }),
      );

      const res = createMockResponse();
      await service.streamTurn(
        1,
        "review-session-id",
        { answer: "A3", interviewLocale: "en", turnId: TURN_ID },
        res,
      );

      expect(reviewSessionRepository.appendTurn).not.toHaveBeenCalled();
      expect(evaluator.evaluate).not.toHaveBeenCalled();
      expect(reviewSessionRepository.markPendingReview).not.toHaveBeenCalled();
      const output = res.chunks.join("");
      expect(output).toContain('"status":"pending_review"');
      expect(output).toContain('"suggestedStatus":"learned"');
    });

    it("refuses a resend of an older turn with 409 turn_superseded", async () => {
      vi.mocked(reviewSessionRepository.findByIdAndUserId).mockResolvedValue(
        createSession({
          items: [
            createSessionItem({
              id: "session-item-1",
              turns: [
                { question: "Q1", answer: "A1", kind: "answer", turnId: OLDER_TURN_ID },
                { question: "Q2", answer: "A2", kind: "answer", turnId: TURN_ID },
              ],
              pendingQuestion: "Q3",
            }),
          ],
        }),
      );

      const res = createMockResponse();
      await expect(
        service.streamTurn(
          1,
          "review-session-id",
          { answer: "A1", interviewLocale: "en", turnId: OLDER_TURN_ID },
          res,
        ),
      ).rejects.toMatchObject({ statusCode: 409, code: "turn_superseded" });
      expect(reviewSessionRepository.appendTurn).not.toHaveBeenCalled();
      expect(res.writeHead).not.toHaveBeenCalled();
    });

    it("does not skip again when a skip is resent", async () => {
      vi.mocked(reviewSessionRepository.findByIdAndUserId).mockResolvedValue(
        createSession({
          items: [
            createSessionItem({
              id: "session-item-1",
              order: 0,
              skipped: true,
              turns: [
                { question: "Q1", answer: "[skip]", kind: "skip", turnId: TURN_ID },
              ],
            }),
            createSessionItem({
              id: "session-item-2",
              order: 1,
              pendingQuestion: "Item 2 Q1",
            }),
          ],
        }),
      );

      const res = createMockResponse();
      await service.streamTurn(
        1,
        "review-session-id",
        { action: "skip", interviewLocale: "en", turnId: TURN_ID },
        res,
      );

      expect(reviewSessionRepository.appendTurn).not.toHaveBeenCalled();
      expect(res.chunks.join("")).toContain('"content":"Item 2 Q1"');
    });
  });
});
