import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Response } from "express";

import type {
  IInterviewGraph,
  InterviewGraphStreamCompletion,
  InterviewGraphStreamToken,
} from "@/modules/interview/protocols/interview-graph";
import type { ICoverageExtractionQueue } from "@/modules/interview/protocols/coverage-extraction-queue";
import type { IReviewGenerationQueue } from "@/modules/interview/protocols/review-generation-queue";
import type { IWeakAnswerQueue } from "@/modules/interview/protocols/weak-answer-queue";
import type { MessageRepository } from "@/modules/interview/repository/message-repository";
import type { ReviewRepository } from "@/modules/interview/repository/review-repository";
import type { SessionRepository } from "@/modules/interview/repository/session-repository";
import type { ResumeRepository } from "@/modules/resumes/repository/resume-repository";
import type { TokenUsageService } from "@/modules/token-usage/service/token-usage-service";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  TokenLimitExceededError,
  TurnInProgressError,
} from "@/shared";
import { FakeTurnLock } from "@/test/helpers/fake-turn-lock";

import type { SoftCoveragePromptLoader } from "./soft-coverage-prompt-loader";
import type { InterviewSession } from "../../../../prisma/generated/client";
import { InterviewStreamService } from "./stream-service";

const structuredSummary = {
  personal_info: {
    name: "Jane Doe",
    title: "Engineer",
    about: "",
  },
  skills: ["TypeScript"],
  experiences: [
    {
      company: "Acme",
      role: "Developer",
      highlights: ["Built APIs"],
    },
  ],
  projects: [
    {
      name: "Portfolio",
      description: "",
      technologies: [],
      highlights: [],
    },
  ],
  certifications: [],
};

const baseSession = {
  id: "session-1",
  userId: 1,
  resumeId: "resume-1",
  resumeName: "resume.pdf",
  level: "entry" as const,
  jobDescription: "Backend Engineer role",
  interviewLocale: "en" as const,
  turnCount: 0,
  maxTurns: 5,
  isFinished: false,
  endedEarly: false,
  reviewGenerationStatus: "idle" as const,
  reviewGenerationError: null,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
};

type InterviewSessionRow = Omit<typeof baseSession, "reviewGenerationStatus"> & {
  reviewGenerationStatus: "idle" | "pending" | "ready" | "failed";
};

function createMockResponse() {
  const listeners = new Map<string, Set<() => void>>();
  const chunks: string[] = [];

  const res = {
    writeHead: vi.fn(),
    flushHeaders: vi.fn(),
    write: vi.fn((chunk: string) => {
      chunks.push(chunk);
    }),
    end: vi.fn(),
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
  };
}

describe("InterviewStreamService", () => {
  let sessionRepository: SessionRepository;
  let messageRepository: MessageRepository;
  let resumeRepository: ResumeRepository;
  let graph: IInterviewGraph;
  let reviewGenerationQueue: IReviewGenerationQueue;
  let weakAnswerQueue: IWeakAnswerQueue;
  let coverageExtractionQueue: ICoverageExtractionQueue;
  let softCoveragePromptLoader: SoftCoveragePromptLoader;
  let tokenUsageService: TokenUsageService;
  let reviewRepository: ReviewRepository;
  let service: InterviewStreamService;

  let turnLock: FakeTurnLock;

  beforeEach(() => {
    turnLock = new FakeTurnLock();
    sessionRepository = {
      findByIdAndUserId: vi.fn(),
      incrementTurnCount: vi.fn(),
      markFinished: vi.fn(),
      markReviewGenerationFailed: vi.fn(),
      completeTurn: vi.fn(),
    } as unknown as SessionRepository;

    messageRepository = {
      createHuman: vi.fn(),
      createAi: vi.fn(),
      listBySessionId: vi.fn(),
      findTurn: vi.fn().mockResolvedValue({ human: null, ai: null }),
      findLatestBySessionId: vi.fn().mockResolvedValue(null),
    } as unknown as MessageRepository;

    resumeRepository = {
      findByIdAndUserId: vi.fn(),
    } as unknown as ResumeRepository;

    graph = {
      streamMessages: vi.fn(),
    };

    reviewGenerationQueue = {
      add: vi.fn().mockResolvedValue(undefined),
      remove: vi.fn().mockResolvedValue(undefined),
    };

    weakAnswerQueue = {
      add: vi.fn().mockResolvedValue(undefined),
    };

    coverageExtractionQueue = {
      add: vi.fn().mockResolvedValue(undefined),
    };

    softCoveragePromptLoader = {
      loadSoftCoverageHints: vi.fn().mockResolvedValue({
        coverage: [],
        activeReviews: [],
      }),
    } as unknown as SoftCoveragePromptLoader;

    tokenUsageService = {
      assertWithinLimit: vi.fn().mockResolvedValue(undefined),
      recordUsage: vi.fn().mockResolvedValue(undefined),
      getUsage: vi.fn(),
    } as unknown as TokenUsageService;

    reviewRepository = {
      listByUserId: vi.fn().mockResolvedValue([]),
    } as unknown as ReviewRepository;

    // Stand-in for SessionRepository.completeTurn (one DB transaction, checked
    // against Postgres in its integration test). Its effects are reported
    // through the createAi / incrementTurnCount / markFinished mocks, so the
    // tests read as "the transaction saved the reply, counted the turn, ...".
    vi.mocked(sessionRepository.completeTurn).mockImplementation(
      async (params) => {
        const read = vi.mocked(sessionRepository.findByIdAndUserId).mock
          .results.at(-1)?.value as Promise<typeof baseSession> | undefined;
        const before = (await read) ?? baseSession;

        await messageRepository.createAi({
          sessionId: params.sessionId,
          userId: params.userId,
          content: params.aiContent,
          ...(params.turnId ? { turnId: params.turnId } : {}),
        });

        let current: InterviewSession = before as InterviewSession;
        if (
          params.consumesTurn &&
          !before.isFinished &&
          before.turnCount < before.maxTurns
        ) {
          current =
            (await sessionRepository.incrementTurnCount(params.sessionId)) ??
            ({ ...before, turnCount: before.turnCount + 1 } as InterviewSession);
        }

        const shouldFinish =
          !current.isFinished &&
          (params.endedEarly || current.turnCount >= current.maxTurns);
        if (!shouldFinish) {
          return { session: current, finishedNow: false };
        }

        const finished =
          (await sessionRepository.markFinished(
            params.sessionId,
            params.interviewLocale,
            { endedEarly: params.endedEarly },
          )) ?? current;
        return {
          session: {
            ...finished,
            turnCount: current.turnCount,
            isFinished: true,
            endedEarly: params.endedEarly,
          },
          finishedNow: true,
        };
      },
    );

    service = new InterviewStreamService(
      sessionRepository,
      messageRepository,
      resumeRepository,
      graph,
      reviewGenerationQueue,
      weakAnswerQueue,
      coverageExtractionQueue,
      softCoveragePromptLoader,
      tokenUsageService,
      reviewRepository,
      turnLock,
    );
  });

  it("throws TokenLimitExceededError before SSE when monthly token limit is reached", async () => {
    vi.mocked(sessionRepository.findByIdAndUserId).mockResolvedValue(
      baseSession,
    );
    vi.mocked(resumeRepository.findByIdAndUserId).mockResolvedValue({
      id: "resume-1",
      structuredSummary,
    } as unknown as Awaited<ReturnType<ResumeRepository["findByIdAndUserId"]>>);
    vi.mocked(tokenUsageService.assertWithinLimit).mockRejectedValue(
      new TokenLimitExceededError(),
    );

    const res = createMockResponse();

    await expect(
      service.streamTurn(1, baseSession.id, { content: "Hello", interviewLocale: "en" }, res),
    ).rejects.toBeInstanceOf(TokenLimitExceededError);

    expect(res.writeHead).not.toHaveBeenCalled();
    expect(graph.streamMessages).not.toHaveBeenCalled();
  });

  it("throws ConflictError before SSE when session is finished", async () => {
    vi.mocked(sessionRepository.findByIdAndUserId).mockResolvedValue({
      ...baseSession,
      isFinished: true,
      endedEarly: false,
    });

    const res = createMockResponse();

    await expect(
      service.streamTurn(1, baseSession.id, { content: "Hello", interviewLocale: "en" }, res),
    ).rejects.toBeInstanceOf(ConflictError);

    expect(res.writeHead).not.toHaveBeenCalled();
  });

  it("throws ConflictError before SSE when turnCount >= maxTurns", async () => {
    vi.mocked(sessionRepository.findByIdAndUserId).mockResolvedValue({
      ...baseSession,
      turnCount: 5,
      maxTurns: 5,
    });

    const res = createMockResponse();

    await expect(
      service.streamTurn(1, baseSession.id, { content: "Hello", interviewLocale: "en" }, res),
    ).rejects.toBeInstanceOf(ConflictError);

    expect(res.writeHead).not.toHaveBeenCalled();
  });

    it("throws NotFoundError when session does not belong to user", async () => {
    vi.mocked(sessionRepository.findByIdAndUserId).mockResolvedValue(null);

    const res = createMockResponse();

    await expect(
      service.streamTurn(1, baseSession.id, { content: "Hello", interviewLocale: "en" }, res),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("throws NotFoundError when the session resume was deleted", async () => {
    vi.mocked(sessionRepository.findByIdAndUserId).mockResolvedValue({
      ...baseSession,
      resumeId: null,
    });

    const res = createMockResponse();

    await expect(
      service.streamTurn(1, baseSession.id, { content: "Hello", interviewLocale: "en" }, res),
    ).rejects.toBeInstanceOf(NotFoundError);

    expect(resumeRepository.findByIdAndUserId).not.toHaveBeenCalled();
    expect(res.writeHead).not.toHaveBeenCalled();
  });

  it("streams tokens, meta, and DONE on success", async () => {
    vi.mocked(sessionRepository.findByIdAndUserId).mockResolvedValue(
      baseSession,
    );
    vi.mocked(resumeRepository.findByIdAndUserId).mockResolvedValue({
      id: "resume-1",
      structuredSummary,
    } as unknown as Awaited<ReturnType<ResumeRepository["findByIdAndUserId"]>>);
    vi.mocked(graph.streamMessages).mockReturnValue(
      (async function* () {
        yield { content: "Hi " };
        yield { content: "there" };
        return { content: "Hi there" };
      })(),
    );
    vi.mocked(sessionRepository.incrementTurnCount).mockResolvedValue({
      ...baseSession,
      turnCount: 1,
    });
    vi.mocked(messageRepository.createHuman).mockResolvedValue({} as never);
    vi.mocked(messageRepository.createAi).mockResolvedValue({} as never);

    const res = createMockResponse();

    await service.streamTurn(1, baseSession.id, { content: "Hello", interviewLocale: "en" }, res);

    expect(graph.streamMessages).toHaveBeenCalledWith(
      expect.objectContaining({
        runReview: false,
        jobDescription: "Backend Engineer role",
        interviewLocale: "en",
        coveredAngles: [],
      }),
      expect.objectContaining({
        threadId: baseSession.id,
        callbacks: expect.any(Array),
      }),
    );

    const output = res.chunks.join("");
    expect(output).toContain("event: token");
    expect(output).toContain('"content":"Hi "');
    expect(output).toContain("event: meta");
    expect(output).toContain('"turnCount":1');
    expect(output).not.toContain("reviewGenerationStatus");
    expect(output).toContain("data: [DONE]");
    expect(messageRepository.createAi).toHaveBeenCalledWith({
      sessionId: baseSession.id,
      userId: 1,
      content: "Hi there",
    });
    expect(tokenUsageService.recordUsage).toHaveBeenCalled();
    expect(reviewGenerationQueue.add).not.toHaveBeenCalled();
    expect(sessionRepository.markFinished).not.toHaveBeenCalled();
    expect(res.end).toHaveBeenCalled();
  });

  it("passes covered angles from review items into the interview graph", async () => {
    vi.mocked(sessionRepository.findByIdAndUserId).mockResolvedValue(
      baseSession,
    );
    vi.mocked(resumeRepository.findByIdAndUserId).mockResolvedValue({
      id: "resume-1",
      structuredSummary,
    } as unknown as Awaited<ReturnType<ResumeRepository["findByIdAndUserId"]>>);
    vi.mocked(reviewRepository.listByUserId).mockResolvedValue([
      {
        id: "item-1",
        userId: 1,
        sessionId: "old",
        topic: "caching",
        angle: "write-path invalidation",
        theme: null,
        description: "Practice invalidation",
        priority: "high",
        status: "active",
        learnedAt: null,
        sourceQuestion: null,
        weakAnswerId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);
    vi.mocked(graph.streamMessages).mockReturnValue(
      (async function* () {
        yield { content: "Q?" };
        return { content: "Q?" };
      })(),
    );
    vi.mocked(sessionRepository.incrementTurnCount).mockResolvedValue({
      ...baseSession,
      turnCount: 1,
    });
    vi.mocked(messageRepository.createHuman).mockResolvedValue({} as never);
    vi.mocked(messageRepository.createAi).mockResolvedValue({} as never);

    const res = createMockResponse();

    await service.streamTurn(
      1,
      baseSession.id,
      { content: "Hello", interviewLocale: "en" },
      res,
    );

    expect(reviewRepository.listByUserId).toHaveBeenCalledWith(1);
    expect(graph.streamMessages).toHaveBeenCalledWith(
      expect.objectContaining({
        coveredAngles: [
          { topic: "caching", angle: "write-path invalidation" },
        ],
      }),
      expect.any(Object),
    );
  });

  it("does not include reviewGenerationStatus or enqueue on mid-turn", async () => {
    vi.mocked(sessionRepository.findByIdAndUserId).mockResolvedValue(
      baseSession,
    );
    vi.mocked(resumeRepository.findByIdAndUserId).mockResolvedValue({
      id: "resume-1",
      structuredSummary,
    } as unknown as Awaited<ReturnType<ResumeRepository["findByIdAndUserId"]>>);
    vi.mocked(graph.streamMessages).mockReturnValue(
      (async function* () {
        yield { content: "Ok" };
        return { content: "Ok" };
      })(),
    );
    vi.mocked(sessionRepository.incrementTurnCount).mockResolvedValue({
      ...baseSession,
      turnCount: 1,
    });
    vi.mocked(messageRepository.createHuman).mockResolvedValue({} as never);
    vi.mocked(messageRepository.createAi).mockResolvedValue({} as never);

    const res = createMockResponse();

    await service.streamTurn(1, baseSession.id, { content: "Hello", interviewLocale: "en" }, res);

    const output = res.chunks.join("");
    expect(output).toContain("event: meta");
    expect(output).toContain('"isFinished":false');
    expect(output).not.toContain("reviewGenerationStatus");
    expect(reviewGenerationQueue.add).not.toHaveBeenCalled();
    expect(sessionRepository.markFinished).not.toHaveBeenCalled();
    expect(tokenUsageService.assertWithinLimit).toHaveBeenCalledTimes(1);
  });

  it("marks finished, enqueues review generation, and includes pending status on final turn", async () => {
    vi.mocked(sessionRepository.findByIdAndUserId).mockResolvedValue({
      ...baseSession,
      turnCount: 4,
      maxTurns: 5,
    });
    vi.mocked(resumeRepository.findByIdAndUserId).mockResolvedValue({
      id: "resume-1",
      structuredSummary,
    } as unknown as Awaited<ReturnType<ResumeRepository["findByIdAndUserId"]>>);
    vi.mocked(graph.streamMessages).mockReturnValue(
      (async function* () {
        yield { content: "Final answer" };
        return { content: "Final answer" };
      })(),
    );
    vi.mocked(sessionRepository.incrementTurnCount).mockResolvedValue({
      ...baseSession,
      turnCount: 5,
    });
    vi.mocked(sessionRepository.markFinished).mockResolvedValue({
      ...baseSession,
      turnCount: 5,
      isFinished: true,
      endedEarly: false,
      reviewGenerationStatus: "pending",
    });
    vi.mocked(messageRepository.createHuman).mockResolvedValue({} as never);
    vi.mocked(messageRepository.createAi).mockResolvedValue({} as never);

    const res = createMockResponse();

    await service.streamTurn(
      1,
      baseSession.id,
      { content: "Hello", interviewLocale: "pt" },
      res,
    );

    expect(graph.streamMessages).toHaveBeenCalledWith(
      expect.objectContaining({
        runReview: true,
        interviewLocale: "pt",
        coveredAngles: [],
      }),
      expect.objectContaining({
        threadId: baseSession.id,
        callbacks: expect.any(Array),
      }),
    );
    expect(sessionRepository.markFinished).toHaveBeenCalledWith(
      baseSession.id,
      "pt",
      { endedEarly: false },
    );
    expect(reviewGenerationQueue.add).toHaveBeenCalledWith({
      sessionId: baseSession.id,
    });
    expect(weakAnswerQueue.add).toHaveBeenCalledWith({
      sessionId: baseSession.id,
    });
    expect(messageRepository.listBySessionId).not.toHaveBeenCalled();
    expect(sessionRepository.markReviewGenerationFailed).not.toHaveBeenCalled();
    expect(tokenUsageService.assertWithinLimit).toHaveBeenCalledTimes(1);

    const output = res.chunks.join("");
    expect(output).toContain("event: meta");
    expect(output).toContain('"isFinished":true');
    expect(output).toContain('"reviewGenerationStatus":"pending"');
    expect(output).toContain("data: [DONE]");
    expect(output).not.toContain("event: error");
  });

  it("marks review generation failed and still finishes chat when enqueue fails", async () => {
    vi.mocked(sessionRepository.findByIdAndUserId).mockResolvedValue({
      ...baseSession,
      turnCount: 4,
      maxTurns: 5,
    });
    vi.mocked(resumeRepository.findByIdAndUserId).mockResolvedValue({
      id: "resume-1",
      structuredSummary,
    } as unknown as Awaited<ReturnType<ResumeRepository["findByIdAndUserId"]>>);
    vi.mocked(graph.streamMessages).mockReturnValue(
      (async function* () {
        yield { content: "Final answer" };
        return { content: "Final answer" };
      })(),
    );
    vi.mocked(sessionRepository.incrementTurnCount).mockResolvedValue({
      ...baseSession,
      turnCount: 5,
    });
    vi.mocked(sessionRepository.markFinished).mockResolvedValue({
      ...baseSession,
      turnCount: 5,
      isFinished: true,
      endedEarly: false,
      reviewGenerationStatus: "pending",
    });
    vi.mocked(sessionRepository.markReviewGenerationFailed).mockResolvedValue({
      ...baseSession,
      turnCount: 5,
      isFinished: true,
      endedEarly: false,
      reviewGenerationStatus: "failed",
      reviewGenerationError: "Redis unavailable",
    });
    vi.mocked(reviewGenerationQueue.add).mockRejectedValue(
      new Error("Redis unavailable"),
    );
    vi.mocked(messageRepository.createHuman).mockResolvedValue({} as never);
    vi.mocked(messageRepository.createAi).mockResolvedValue({} as never);

    const res = createMockResponse();

    await service.streamTurn(1, baseSession.id, { content: "Hello", interviewLocale: "en" }, res);

    expect(sessionRepository.markFinished).toHaveBeenCalledWith(
      baseSession.id,
      "en",
      { endedEarly: false },
    );
    expect(reviewGenerationQueue.add).toHaveBeenCalledWith({
      sessionId: baseSession.id,
    });
    expect(sessionRepository.markReviewGenerationFailed).toHaveBeenCalledWith(
      baseSession.id,
      "Redis unavailable",
    );
    expect(weakAnswerQueue.add).toHaveBeenCalledWith({
      sessionId: baseSession.id,
    });

    const output = res.chunks.join("");
    expect(output).toContain("event: meta");
    expect(output).toContain('"isFinished":true');
    expect(output).toContain('"reviewGenerationStatus":"failed"');
    expect(output).toContain("data: [DONE]");
    expect(output).not.toContain("event: error");
  });

  it("still finishes the turn when the weak-answer queue enqueue fails", async () => {
    vi.mocked(sessionRepository.findByIdAndUserId).mockResolvedValue({
      ...baseSession,
      turnCount: 4,
      maxTurns: 5,
    });
    vi.mocked(resumeRepository.findByIdAndUserId).mockResolvedValue({
      id: "resume-1",
      structuredSummary,
    } as unknown as Awaited<ReturnType<ResumeRepository["findByIdAndUserId"]>>);
    vi.mocked(graph.streamMessages).mockReturnValue(
      (async function* () {
        yield { content: "Final answer" };
        return { content: "Final answer" };
      })(),
    );
    vi.mocked(sessionRepository.incrementTurnCount).mockResolvedValue({
      ...baseSession,
      turnCount: 5,
    });
    vi.mocked(sessionRepository.markFinished).mockResolvedValue({
      ...baseSession,
      turnCount: 5,
      isFinished: true,
      endedEarly: false,
      reviewGenerationStatus: "pending",
    });
    vi.mocked(weakAnswerQueue.add).mockRejectedValue(
      new Error("Redis unavailable"),
    );
    vi.mocked(messageRepository.createHuman).mockResolvedValue({} as never);
    vi.mocked(messageRepository.createAi).mockResolvedValue({} as never);

    const res = createMockResponse();

    await service.streamTurn(1, baseSession.id, { content: "Hello", interviewLocale: "en" }, res);

    expect(reviewGenerationQueue.add).toHaveBeenCalledWith({
      sessionId: baseSession.id,
    });
    expect(sessionRepository.markReviewGenerationFailed).not.toHaveBeenCalled();

    const output = res.chunks.join("");
    expect(output).toContain("event: meta");
    expect(output).toContain('"isFinished":true');
    expect(output).toContain('"reviewGenerationStatus":"pending"');
    expect(output).toContain("data: [DONE]");
    expect(output).not.toContain("event: error");
  });

  it("does not await review generation work on final turn beyond enqueue", async () => {
    vi.mocked(sessionRepository.findByIdAndUserId).mockResolvedValue({
      ...baseSession,
      turnCount: 4,
      maxTurns: 5,
    });
    vi.mocked(resumeRepository.findByIdAndUserId).mockResolvedValue({
      id: "resume-1",
      structuredSummary,
    } as unknown as Awaited<ReturnType<ResumeRepository["findByIdAndUserId"]>>);
    vi.mocked(graph.streamMessages).mockReturnValue(
      (async function* () {
        yield { content: "Final answer" };
        return { content: "Final answer" };
      })(),
    );
    vi.mocked(sessionRepository.incrementTurnCount).mockResolvedValue({
      ...baseSession,
      turnCount: 5,
    });
    vi.mocked(sessionRepository.markFinished).mockResolvedValue({
      ...baseSession,
      turnCount: 5,
      isFinished: true,
      endedEarly: false,
      reviewGenerationStatus: "pending",
    });
    vi.mocked(messageRepository.createHuman).mockResolvedValue({} as never);
    vi.mocked(messageRepository.createAi).mockResolvedValue({} as never);

    const res = createMockResponse();

    await service.streamTurn(1, baseSession.id, { content: "Hello", interviewLocale: "en" }, res);

    expect(messageRepository.listBySessionId).not.toHaveBeenCalled();
    expect(tokenUsageService.assertWithinLimit).toHaveBeenCalledTimes(1);
    expect(tokenUsageService.recordUsage).toHaveBeenCalledTimes(1);
    expect(reviewGenerationQueue.add).toHaveBeenCalledTimes(1);
    expect(sessionRepository.markFinished).toHaveBeenCalledTimes(1);

    const output = res.chunks.join("");
    expect(output).toContain('"reviewGenerationStatus":"pending"');
    expect(output).toContain('"isFinished":true');
  });

  it("saves nothing when the model ends without a reply after the client left", async () => {
    let resumeSecondChunk: () => void = () => undefined;

    vi.mocked(sessionRepository.findByIdAndUserId).mockResolvedValue(
      baseSession,
    );
    vi.mocked(resumeRepository.findByIdAndUserId).mockResolvedValue({
      id: "resume-1",
      structuredSummary,
    } as unknown as Awaited<ReturnType<ResumeRepository["findByIdAndUserId"]>>);
    vi.mocked(graph.streamMessages).mockReturnValue(
      (async function* (): AsyncGenerator<
        InterviewGraphStreamToken,
        InterviewGraphStreamCompletion | undefined
      > {
        yield { content: "Partial" };
        await new Promise<void>((resolve) => {
          resumeSecondChunk = resolve;
        });
        yield { content: "More" };
        return undefined;
      })(),
    );
    vi.mocked(messageRepository.createHuman).mockResolvedValue({} as never);

    const res = createMockResponse();

    const streamPromise = service.streamTurn(1, baseSession.id, { content: "Hello", interviewLocale: "en" }, res);

    await vi.waitFor(() => {
      expect(res.chunks.join("")).toContain("Partial");
    });
    res.emitClose();
    resumeSecondChunk();
    await streamPromise;

    expect(messageRepository.createAi).not.toHaveBeenCalled();
    expect(sessionRepository.incrementTurnCount).not.toHaveBeenCalled();
    expect(reviewGenerationQueue.add).not.toHaveBeenCalled();
  });

  it("loads soft coverage hints and passes them to streamMessages each turn", async () => {
    const hints = {
      coverage: [{ topic: "PostgreSQL", angle: "indexing", createdAt: new Date() }],
      activeReviews: [
        { topic: "Caching", priority: "high" as const, description: "Redis" },
      ],
    };

    vi.mocked(sessionRepository.findByIdAndUserId).mockResolvedValue(
      baseSession,
    );
    vi.mocked(resumeRepository.findByIdAndUserId).mockResolvedValue({
      id: "resume-1",
      structuredSummary,
    } as unknown as Awaited<ReturnType<ResumeRepository["findByIdAndUserId"]>>);
    vi.mocked(softCoveragePromptLoader.loadSoftCoverageHints).mockResolvedValue(
      hints,
    );
    vi.mocked(graph.streamMessages).mockReturnValue(
      (async function* () {
        yield { content: "Ok" };
        return { content: "Ok" };
      })(),
    );
    vi.mocked(sessionRepository.incrementTurnCount).mockResolvedValue({
      ...baseSession,
      turnCount: 1,
    });
    vi.mocked(messageRepository.createHuman).mockResolvedValue({} as never);
    vi.mocked(messageRepository.createAi).mockResolvedValue({} as never);

    const res = createMockResponse();

    await service.streamTurn(1, baseSession.id, { content: "Hello", interviewLocale: "en" }, res);

    expect(softCoveragePromptLoader.loadSoftCoverageHints).toHaveBeenCalledWith(1);
    expect(graph.streamMessages).toHaveBeenCalledWith(
      expect.objectContaining({
        recentCoverage: [{ topic: "PostgreSQL", angle: "indexing" }],
        activeReviewTopics: [
          { topic: "Caching", priority: "high", description: "Redis" },
        ],
      }),
      expect.any(Object),
    );
    expect(coverageExtractionQueue.add).not.toHaveBeenCalled();
  });

  it("does not enqueue coverage extraction on mid-turn", async () => {
    vi.mocked(sessionRepository.findByIdAndUserId).mockResolvedValue(
      baseSession,
    );
    vi.mocked(resumeRepository.findByIdAndUserId).mockResolvedValue({
      id: "resume-1",
      structuredSummary,
    } as unknown as Awaited<ReturnType<ResumeRepository["findByIdAndUserId"]>>);
    vi.mocked(graph.streamMessages).mockReturnValue(
      (async function* () {
        yield { content: "Ok" };
        return { content: "Ok" };
      })(),
    );
    vi.mocked(sessionRepository.incrementTurnCount).mockResolvedValue({
      ...baseSession,
      turnCount: 1,
    });
    vi.mocked(messageRepository.createHuman).mockResolvedValue({} as never);
    vi.mocked(messageRepository.createAi).mockResolvedValue({} as never);

    const res = createMockResponse();

    await service.streamTurn(1, baseSession.id, { content: "Hello", interviewLocale: "en" }, res);

    expect(coverageExtractionQueue.add).not.toHaveBeenCalled();
  });

  it("enqueues coverage extraction on final turn after weak-answer enqueue", async () => {
    vi.mocked(sessionRepository.findByIdAndUserId).mockResolvedValue({
      ...baseSession,
      turnCount: 4,
      maxTurns: 5,
    });
    vi.mocked(resumeRepository.findByIdAndUserId).mockResolvedValue({
      id: "resume-1",
      structuredSummary,
    } as unknown as Awaited<ReturnType<ResumeRepository["findByIdAndUserId"]>>);
    vi.mocked(graph.streamMessages).mockReturnValue(
      (async function* () {
        yield { content: "Final answer" };
        return { content: "Final answer" };
      })(),
    );
    vi.mocked(sessionRepository.incrementTurnCount).mockResolvedValue({
      ...baseSession,
      turnCount: 5,
    });
    vi.mocked(sessionRepository.markFinished).mockResolvedValue({
      ...baseSession,
      turnCount: 5,
      isFinished: true,
      endedEarly: false,
      reviewGenerationStatus: "pending",
    });
    vi.mocked(messageRepository.createHuman).mockResolvedValue({} as never);
    vi.mocked(messageRepository.createAi).mockResolvedValue({} as never);

    const res = createMockResponse();

    await service.streamTurn(1, baseSession.id, { content: "Hello", interviewLocale: "en" }, res);

    expect(weakAnswerQueue.add).toHaveBeenCalledWith({
      sessionId: baseSession.id,
    });
    expect(coverageExtractionQueue.add).toHaveBeenCalledWith({
      sessionId: baseSession.id,
    });
  });

  it("continues with empty hints when soft coverage load fails", async () => {
    vi.mocked(sessionRepository.findByIdAndUserId).mockResolvedValue(
      baseSession,
    );
    vi.mocked(resumeRepository.findByIdAndUserId).mockResolvedValue({
      id: "resume-1",
      structuredSummary,
    } as unknown as Awaited<ReturnType<ResumeRepository["findByIdAndUserId"]>>);
    vi.mocked(softCoveragePromptLoader.loadSoftCoverageHints).mockRejectedValue(
      new Error("DB unavailable"),
    );
    vi.mocked(graph.streamMessages).mockReturnValue(
      (async function* () {
        yield { content: "Ok" };
        return { content: "Ok" };
      })(),
    );
    vi.mocked(sessionRepository.incrementTurnCount).mockResolvedValue({
      ...baseSession,
      turnCount: 1,
    });
    vi.mocked(messageRepository.createHuman).mockResolvedValue({} as never);
    vi.mocked(messageRepository.createAi).mockResolvedValue({} as never);

    const res = createMockResponse();

    await service.streamTurn(1, baseSession.id, { content: "Hello", interviewLocale: "en" }, res);

    expect(graph.streamMessages).toHaveBeenCalledWith(
      expect.objectContaining({
        recentCoverage: [],
        activeReviewTopics: [],
      }),
      expect.any(Object),
    );

    const output = res.chunks.join("");
    expect(output).toContain("data: [DONE]");
    expect(output).not.toContain("event: error");
  });

  it("still finishes the turn when coverage extraction enqueue fails", async () => {
    vi.mocked(sessionRepository.findByIdAndUserId).mockResolvedValue({
      ...baseSession,
      turnCount: 4,
      maxTurns: 5,
    });
    vi.mocked(resumeRepository.findByIdAndUserId).mockResolvedValue({
      id: "resume-1",
      structuredSummary,
    } as unknown as Awaited<ReturnType<ResumeRepository["findByIdAndUserId"]>>);
    vi.mocked(graph.streamMessages).mockReturnValue(
      (async function* () {
        yield { content: "Final answer" };
        return { content: "Final answer" };
      })(),
    );
    vi.mocked(sessionRepository.incrementTurnCount).mockResolvedValue({
      ...baseSession,
      turnCount: 5,
    });
    vi.mocked(sessionRepository.markFinished).mockResolvedValue({
      ...baseSession,
      turnCount: 5,
      isFinished: true,
      endedEarly: false,
      reviewGenerationStatus: "pending",
    });
    vi.mocked(coverageExtractionQueue.add).mockRejectedValue(
      new Error("Redis unavailable"),
    );
    vi.mocked(messageRepository.createHuman).mockResolvedValue({} as never);
    vi.mocked(messageRepository.createAi).mockResolvedValue({} as never);

    const res = createMockResponse();

    await service.streamTurn(1, baseSession.id, { content: "Hello", interviewLocale: "en" }, res);

    expect(coverageExtractionQueue.add).toHaveBeenCalledWith({
      sessionId: baseSession.id,
    });

    const output = res.chunks.join("");
    expect(output).toContain("event: meta");
    expect(output).toContain('"isFinished":true');
    expect(output).toContain("data: [DONE]");
    expect(output).not.toContain("event: error");
  });

  it("emits error SSE event and DONE when graph stream fails", async () => {
    vi.mocked(sessionRepository.findByIdAndUserId).mockResolvedValue(
      baseSession,
    );
    vi.mocked(resumeRepository.findByIdAndUserId).mockResolvedValue({
      id: "resume-1",
      structuredSummary,
    } as unknown as Awaited<ReturnType<ResumeRepository["findByIdAndUserId"]>>);
    vi.mocked(graph.streamMessages).mockReturnValue(
      (async function* () {
        yield { content: "Partial" };
        throw new Error("OpenAI rate limit");
      })(),
    );
    vi.mocked(messageRepository.createHuman).mockResolvedValue({} as never);

    const res = createMockResponse();

    await service.streamTurn(1, baseSession.id, { content: "Hello", interviewLocale: "en" }, res);

    const output = res.chunks.join("");
    expect(output).toContain("event: token");
    expect(output).toContain("event: error");
    // User-facing copy and a code, never the raw provider text.
    expect(output).not.toContain("OpenAI rate limit");
    const errorBlock = output
      .split("\n\n")
      .find((block) => block.startsWith("event: error"))!;
    expect(JSON.parse(errorBlock.split("data: ")[1]!)).toEqual({
      code: "stream_failed",
      message:
        "Something went wrong while generating the reply. Please try again.",
      retryable: true,
    });
    expect(output).toContain("data: [DONE]");
    expect(messageRepository.createAi).not.toHaveBeenCalled();
    expect(reviewGenerationQueue.add).not.toHaveBeenCalled();
    expect(res.end).toHaveBeenCalled();
  });

  describe("candidate actions (repeat / skip / end)", () => {
    function arrangeTurn(
      session: Partial<typeof baseSession> = {},
      reply = "Interviewer reply",
    ) {
      const current = { ...baseSession, turnCount: 2, ...session };
      vi.mocked(sessionRepository.findByIdAndUserId).mockResolvedValue(current);
      vi.mocked(resumeRepository.findByIdAndUserId).mockResolvedValue({
        id: "resume-1",
        structuredSummary,
      } as unknown as Awaited<ReturnType<ResumeRepository["findByIdAndUserId"]>>);
      vi.mocked(graph.streamMessages).mockReturnValue(
        (async function* () {
          yield { content: reply };
          return { content: reply };
        })(),
      );
      vi.mocked(sessionRepository.incrementTurnCount).mockResolvedValue({
        ...current,
        turnCount: current.turnCount + 1,
      });
      vi.mocked(sessionRepository.markFinished).mockResolvedValue({
        ...current,
        isFinished: true,
      });
      vi.mocked(messageRepository.createHuman).mockResolvedValue({} as never);
      vi.mocked(messageRepository.createAi).mockResolvedValue({} as never);
      return current;
    }

    function readMeta(res: ReturnType<typeof createMockResponse>) {
      const output = res.chunks.join("");
      const match = /event: meta\ndata: (.*)\n/.exec(output);
      expect(match).not.toBeNull();
      return JSON.parse(match![1]!) as Record<string, unknown>;
    }

    it("rejects an answer without content with BadRequestError before SSE", async () => {
      arrangeTurn();
      const res = createMockResponse();

      await expect(
        service.streamTurn(
          1,
          baseSession.id,
          { interviewLocale: "en", action: "answer" },
          res,
        ),
      ).rejects.toBeInstanceOf(BadRequestError);

      expect(sessionRepository.findByIdAndUserId).not.toHaveBeenCalled();
      expect(res.writeHead).not.toHaveBeenCalled();
    });

    it("repeat does not consume a turn and stores a [repeat] message", async () => {
      arrangeTurn();
      const res = createMockResponse();

      await service.streamTurn(
        1,
        baseSession.id,
        { interviewLocale: "en", action: "repeat" },
        res,
      );

      expect(messageRepository.createHuman).toHaveBeenCalledWith({
        sessionId: baseSession.id,
        userId: 1,
        content: "[repeat]",
        kind: "repeat",
      });
      expect(graph.streamMessages).toHaveBeenCalledWith(
        expect.objectContaining({
          messages: [{ role: "human", content: "[repeat]" }],
          candidateAction: "repeat",
          runReview: false,
          turnCount: 2,
        }),
        expect.anything(),
      );
      expect(sessionRepository.incrementTurnCount).not.toHaveBeenCalled();
      expect(sessionRepository.markFinished).not.toHaveBeenCalled();
      expect(reviewGenerationQueue.add).not.toHaveBeenCalled();
      expect(tokenUsageService.recordUsage).toHaveBeenCalled();
      expect(readMeta(res)).toEqual({
        turnCount: 2,
        maxTurns: 5,
        isFinished: false,
        endedEarly: false,
      });
    });

    it("repeat on the last pending question does not finish the session", async () => {
      arrangeTurn({ turnCount: 4, maxTurns: 5 });
      const res = createMockResponse();

      await service.streamTurn(
        1,
        baseSession.id,
        { interviewLocale: "en", action: "repeat" },
        res,
      );

      expect(graph.streamMessages).toHaveBeenCalledWith(
        expect.objectContaining({ runReview: false }),
        expect.anything(),
      );
      expect(sessionRepository.markFinished).not.toHaveBeenCalled();
      expect(readMeta(res)).toMatchObject({ turnCount: 4, isFinished: false });
    });

    it("skip ignores content, consumes a turn, and asks the next question", async () => {
      arrangeTurn();
      const res = createMockResponse();

      await service.streamTurn(
        1,
        baseSession.id,
        { content: "ignored", interviewLocale: "en", action: "skip" },
        res,
      );

      expect(messageRepository.createHuman).toHaveBeenCalledWith(
        expect.objectContaining({ content: "[skip]", kind: "skip" }),
      );
      expect(graph.streamMessages).toHaveBeenCalledWith(
        expect.objectContaining({
          messages: [{ role: "human", content: "[skip]" }],
          candidateAction: "skip",
          runReview: false,
        }),
        expect.anything(),
      );
      expect(sessionRepository.incrementTurnCount).toHaveBeenCalledWith(
        baseSession.id,
      );
      expect(sessionRepository.markFinished).not.toHaveBeenCalled();
      expect(readMeta(res)).toMatchObject({
        turnCount: 3,
        isFinished: false,
        endedEarly: false,
      });
    });

    it("skip on the final turn finishes the session like a normal final turn", async () => {
      arrangeTurn({ turnCount: 4, maxTurns: 5 });
      const res = createMockResponse();

      await service.streamTurn(
        1,
        baseSession.id,
        { interviewLocale: "pt", action: "skip" },
        res,
      );

      expect(graph.streamMessages).toHaveBeenCalledWith(
        expect.objectContaining({ runReview: true, candidateAction: "skip" }),
        expect.anything(),
      );
      expect(sessionRepository.incrementTurnCount).toHaveBeenCalled();
      expect(sessionRepository.markFinished).toHaveBeenCalledWith(
        baseSession.id,
        "pt",
        { endedEarly: false },
      );
      expect(reviewGenerationQueue.add).toHaveBeenCalledWith({
        sessionId: baseSession.id,
      });
      expect(weakAnswerQueue.add).toHaveBeenCalled();
      expect(coverageExtractionQueue.add).toHaveBeenCalled();
      expect(readMeta(res)).toEqual({
        turnCount: 5,
        maxTurns: 5,
        isFinished: true,
        endedEarly: false,
        reviewGenerationStatus: "pending",
      });
    });

    it("end finishes the session early and enqueues review generation", async () => {
      arrangeTurn({ turnCount: 2, maxTurns: 5 }, "Thanks for your time.");
      const res = createMockResponse();

      await service.streamTurn(
        1,
        baseSession.id,
        { interviewLocale: "en", action: "end" },
        res,
      );

      expect(messageRepository.createHuman).toHaveBeenCalledWith(
        expect.objectContaining({ content: "[end]", kind: "end" }),
      );
      expect(graph.streamMessages).toHaveBeenCalledWith(
        expect.objectContaining({
          messages: [{ role: "human", content: "[end]" }],
          candidateAction: "end",
          runReview: true,
          turnCount: 2,
        }),
        expect.anything(),
      );
      expect(messageRepository.createAi).toHaveBeenCalledWith(
        expect.objectContaining({ content: "Thanks for your time." }),
      );
      expect(sessionRepository.incrementTurnCount).not.toHaveBeenCalled();
      expect(sessionRepository.markFinished).toHaveBeenCalledWith(
        baseSession.id,
        "en",
        { endedEarly: true },
      );
      expect(reviewGenerationQueue.add).toHaveBeenCalledWith({
        sessionId: baseSession.id,
      });
      expect(weakAnswerQueue.add).toHaveBeenCalledWith({
        sessionId: baseSession.id,
      });
      expect(coverageExtractionQueue.add).toHaveBeenCalledWith({
        sessionId: baseSession.id,
      });
      expect(readMeta(res)).toEqual({
        turnCount: 2,
        maxTurns: 5,
        isFinished: true,
        endedEarly: true,
        reviewGenerationStatus: "pending",
      });
      expect(res.chunks.join("")).toContain("data: [DONE]");
    });

    it("end on a finished session throws ConflictError before SSE", async () => {
      arrangeTurn({ isFinished: true });
      const res = createMockResponse();

      await expect(
        service.streamTurn(
          1,
          baseSession.id,
          { interviewLocale: "en", action: "end" },
          res,
        ),
      ).rejects.toBeInstanceOf(ConflictError);

      expect(res.writeHead).not.toHaveBeenCalled();
      expect(messageRepository.createHuman).not.toHaveBeenCalled();
      expect(sessionRepository.markFinished).not.toHaveBeenCalled();
    });
  });

  describe("per-session turn lock", () => {
    const lockKey = `interview:turn:${baseSession.id}`;

    function arrangeTurn(
      makeStream: () => AsyncGenerator<
        InterviewGraphStreamToken,
        InterviewGraphStreamCompletion | undefined
      >,
    ) {
      vi.mocked(sessionRepository.findByIdAndUserId).mockResolvedValue(
        baseSession,
      );
      vi.mocked(resumeRepository.findByIdAndUserId).mockResolvedValue({
        id: "resume-1",
        structuredSummary,
      } as unknown as Awaited<ReturnType<ResumeRepository["findByIdAndUserId"]>>);
      vi.mocked(graph.streamMessages).mockImplementation(makeStream);
      vi.mocked(sessionRepository.incrementTurnCount).mockResolvedValue({
        ...baseSession,
        turnCount: 1,
      });
      vi.mocked(messageRepository.createHuman).mockResolvedValue({} as never);
      vi.mocked(messageRepository.createAi).mockResolvedValue({} as never);
    }

    it("acquires the lock and releases it after a successful turn", async () => {
      arrangeTurn(async function* () {
        yield { content: "Hi" };
        return { content: "Hi" };
      });

      await service.streamTurn(
        1,
        baseSession.id,
        { content: "Hello", interviewLocale: "en" },
        createMockResponse(),
      );

      expect(turnLock.acquired).toEqual([lockKey]);
      expect(turnLock.released).toEqual([lockKey]);
      expect(turnLock.held.size).toBe(0);
    });

    it("releases the lock when the turn is rejected before SSE", async () => {
      vi.mocked(sessionRepository.findByIdAndUserId).mockResolvedValue({
        ...baseSession,
        isFinished: true,
      });

      await expect(
        service.streamTurn(
          1,
          baseSession.id,
          { content: "Hello", interviewLocale: "en" },
          createMockResponse(),
        ),
      ).rejects.toBeInstanceOf(ConflictError);

      expect(turnLock.released).toEqual([lockKey]);
      expect(turnLock.held.size).toBe(0);
    });

    it("releases the lock when the model stream fails", async () => {
      arrangeTurn(async function* () {
        yield { content: "Hi" };
        throw new Error("boom");
      });

      const res = createMockResponse();
      await service.streamTurn(
        1,
        baseSession.id,
        { content: "Hello", interviewLocale: "en" },
        res,
      );

      expect(res.chunks.join("")).toContain("event: error");
      expect(turnLock.held.size).toBe(0);
    });

    it("releases the lock when the client disconnects", async () => {
      let resume: () => void = () => undefined;
      arrangeTurn(async function* () {
        yield { content: "Partial" };
        await new Promise<void>((r) => {
          resume = r;
        });
        yield { content: "More" };
        return { content: "Partial More" };
      });

      const res = createMockResponse();
      const pending = service.streamTurn(
        1,
        baseSession.id,
        { content: "Hello", interviewLocale: "en" },
        res,
      );
      await vi.waitFor(() => {
        expect(res.chunks.join("")).toContain("Partial");
      });
      res.emitClose();
      resume();
      await pending;

      expect(turnLock.held.size).toBe(0);
    });

    it("refuses a concurrent turn with 409 turn_in_progress before SSE and without saving it", async () => {
      let resume: () => void = () => undefined;
      arrangeTurn(async function* () {
        yield { content: "Hi" };
        await new Promise<void>((r) => {
          resume = r;
        });
        return { content: "Hi" };
      });

      const first = createMockResponse();
      const firstTurn = service.streamTurn(
        1,
        baseSession.id,
        { content: "Hello", interviewLocale: "en" },
        first,
      );
      await vi.waitFor(() => {
        expect(first.chunks.join("")).toContain("event: token");
      });

      const second = createMockResponse();
      const rejection = await service
        .streamTurn(
          1,
          baseSession.id,
          { content: "Hello", interviewLocale: "en" },
          second,
        )
        .catch((err: unknown) => err);

      expect(rejection).toBeInstanceOf(TurnInProgressError);
      expect(rejection).toMatchObject({
        statusCode: 409,
        code: "turn_in_progress",
        message: "A reply is already in progress for this interview",
      });
      expect(second.writeHead).not.toHaveBeenCalled();
      expect(messageRepository.createHuman).toHaveBeenCalledTimes(1);

      resume();
      await firstTurn;
      expect(turnLock.held.size).toBe(0);
    });

    it("refuses repeat / skip / end while a turn is running", async () => {
      await turnLock.acquire(lockKey);

      for (const action of ["repeat", "skip", "end"] as const) {
        await expect(
          service.streamTurn(
            1,
            baseSession.id,
            { action, interviewLocale: "en" },
            createMockResponse(),
          ),
        ).rejects.toBeInstanceOf(TurnInProgressError);
      }
      expect(sessionRepository.findByIdAndUserId).not.toHaveBeenCalled();
      expect(messageRepository.createHuman).not.toHaveBeenCalled();
    });
  });

  describe("idempotent turns (turnId)", () => {
    const turnId = "7d0f3c1e-2b4a-4c55-9d1e-0a6b5c4d3e2f";

    function arrangeSession(session: InterviewSessionRow = baseSession) {
      vi.mocked(sessionRepository.findByIdAndUserId).mockResolvedValue(session);
      vi.mocked(resumeRepository.findByIdAndUserId).mockResolvedValue({
        id: "resume-1",
        structuredSummary,
      } as unknown as Awaited<ReturnType<ResumeRepository["findByIdAndUserId"]>>);
      vi.mocked(graph.streamMessages).mockImplementation(async function* () {
        yield { content: "Next question?" };
        return { content: "Next question?" };
      });
      vi.mocked(sessionRepository.incrementTurnCount).mockResolvedValue({
        ...session,
        turnCount: session.turnCount + 1,
      });
      vi.mocked(messageRepository.createHuman).mockResolvedValue({} as never);
      vi.mocked(messageRepository.createAi).mockResolvedValue({} as never);
    }

    const storedHuman = {
      id: "human-1",
      sessionId: baseSession.id,
      userId: 1,
      role: "human" as const,
      kind: "answer" as const,
      content: "My stored answer",
      turnId,
      createdAt: new Date("2026-01-01T00:01:00.000Z"),
    };

    it("saves the turn id on both messages of a new turn", async () => {
      arrangeSession();

      await service.streamTurn(
        1,
        baseSession.id,
        { content: "Hello", interviewLocale: "en", turnId },
        createMockResponse(),
      );

      expect(messageRepository.createHuman).toHaveBeenCalledWith(
        expect.objectContaining({ content: "Hello", turnId }),
      );
      expect(messageRepository.createAi).toHaveBeenCalledWith(
        expect.objectContaining({ content: "Next question?", turnId }),
      );
    });

    it("replays a completed turn without calling the model or counting it again", async () => {
      arrangeSession({ ...baseSession, turnCount: 2 });
      vi.mocked(messageRepository.findTurn).mockResolvedValue({
        human: storedHuman,
        ai: {
          ...storedHuman,
          id: "ai-1",
          role: "ai",
          content: "The stored reply",
        },
      } as never);

      const res = createMockResponse();
      await service.streamTurn(
        1,
        baseSession.id,
        { content: "Hello", interviewLocale: "en", turnId },
        res,
      );

      const output = res.chunks.join("");
      expect(output).toContain('event: token\ndata: {"content":"The stored reply"}');
      expect(output).toContain("event: meta");
      expect(output).toContain('"turnCount":2');
      expect(output).toContain('"replayed":true');
      expect(output).toContain("data: [DONE]");
      expect(graph.streamMessages).not.toHaveBeenCalled();
      expect(messageRepository.createHuman).not.toHaveBeenCalled();
      expect(messageRepository.createAi).not.toHaveBeenCalled();
      expect(sessionRepository.incrementTurnCount).not.toHaveBeenCalled();
      expect(sessionRepository.markFinished).not.toHaveBeenCalled();
      expect(tokenUsageService.assertWithinLimit).not.toHaveBeenCalled();
      expect(res.end).toHaveBeenCalled();
    });

    it("replays the final turn of a finished session instead of refusing it", async () => {
      arrangeSession({
        ...baseSession,
        turnCount: 5,
        isFinished: true,
        reviewGenerationStatus: "pending",
      });
      vi.mocked(messageRepository.findTurn).mockResolvedValue({
        human: storedHuman,
        ai: { ...storedHuman, id: "ai-1", role: "ai", content: "Bye" },
      } as never);

      const res = createMockResponse();
      await service.streamTurn(
        1,
        baseSession.id,
        { content: "Hello", interviewLocale: "en", turnId },
        res,
      );

      const output = res.chunks.join("");
      expect(output).toContain('"isFinished":true');
      expect(output).toContain('"reviewGenerationStatus":"pending"');
      expect(reviewGenerationQueue.add).not.toHaveBeenCalled();
    });

    it("answers a saved turn that never got its reply, from the stored answer, without saving it again", async () => {
      arrangeSession();
      vi.mocked(messageRepository.findTurn).mockResolvedValue({
        human: storedHuman,
        ai: null,
      } as never);
      vi.mocked(messageRepository.findLatestBySessionId).mockResolvedValue(
        storedHuman as never,
      );

      await service.streamTurn(
        1,
        baseSession.id,
        { content: "different text", interviewLocale: "en", turnId },
        createMockResponse(),
      );

      expect(messageRepository.createHuman).not.toHaveBeenCalled();
      expect(graph.streamMessages).toHaveBeenCalledWith(
        expect.objectContaining({
          messages: [{ role: "human", content: "My stored answer" }],
          candidateAction: "answer",
        }),
        expect.anything(),
      );
      expect(messageRepository.createAi).toHaveBeenCalledWith(
        expect.objectContaining({ turnId }),
      );
    });

    it("refuses to re-answer a saved turn that later turns already followed", async () => {
      arrangeSession();
      vi.mocked(messageRepository.findTurn).mockResolvedValue({
        human: storedHuman,
        ai: null,
      } as never);
      vi.mocked(messageRepository.findLatestBySessionId).mockResolvedValue({
        ...storedHuman,
        id: "later",
      } as never);

      await expect(
        service.streamTurn(
          1,
          baseSession.id,
          { content: "Hello", interviewLocale: "en", turnId },
          createMockResponse(),
        ),
      ).rejects.toMatchObject({ statusCode: 409, code: "turn_superseded" });
      expect(graph.streamMessages).not.toHaveBeenCalled();
    });

    it("maps a duplicate turn id insert to turn_in_progress", async () => {
      arrangeSession();
      vi.mocked(messageRepository.createHuman).mockRejectedValue(
        Object.assign(new Error("Unique constraint failed"), { code: "P2002" }),
      );

      await expect(
        service.streamTurn(
          1,
          baseSession.id,
          { content: "Hello", interviewLocale: "en", turnId },
          createMockResponse(),
        ),
      ).rejects.toBeInstanceOf(TurnInProgressError);
      expect(graph.streamMessages).not.toHaveBeenCalled();
    });
  });

  describe("abort-safe, atomic bookkeeping", () => {
    function arrangeOpenSession(session: InterviewSessionRow = baseSession) {
      vi.mocked(sessionRepository.findByIdAndUserId).mockResolvedValue(session);
      vi.mocked(resumeRepository.findByIdAndUserId).mockResolvedValue({
        id: "resume-1",
        structuredSummary,
      } as unknown as Awaited<ReturnType<ResumeRepository["findByIdAndUserId"]>>);
      vi.mocked(messageRepository.createHuman).mockResolvedValue({} as never);
      vi.mocked(messageRepository.createAi).mockResolvedValue({} as never);
    }

    it("saves the candidate message before the stream opens", async () => {
      arrangeOpenSession();
      vi.mocked(messageRepository.createHuman).mockRejectedValue(
        new Error("connection pool timeout"),
      );

      const res = createMockResponse();
      await expect(
        service.streamTurn(
          1,
          baseSession.id,
          { content: "Hello", interviewLocale: "en" },
          res,
        ),
      ).rejects.toThrow("connection pool timeout");

      expect(res.writeHead).not.toHaveBeenCalled();
      expect(graph.streamMessages).not.toHaveBeenCalled();
      expect(turnLock.held.size).toBe(0);
    });

    it("finishes and saves the reply when the client disconnects mid-stream", async () => {
      arrangeOpenSession();
      let resume: () => void = () => undefined;
      vi.mocked(graph.streamMessages).mockImplementation(async function* () {
        yield { content: "Partial " };
        await new Promise<void>((r) => {
          resume = r;
        });
        yield { content: "reply" };
        return { content: "Partial reply" };
      });

      const res = createMockResponse();
      const pending = service.streamTurn(
        1,
        baseSession.id,
        { content: "Hello", interviewLocale: "en" },
        res,
      );
      await vi.waitFor(() => {
        expect(res.chunks.join("")).toContain("Partial");
      });
      res.emitClose();
      resume();
      await pending;

      expect(messageRepository.createAi).toHaveBeenCalledWith({
        sessionId: baseSession.id,
        userId: 1,
        content: "Partial reply",
      });
      expect(sessionRepository.incrementTurnCount).toHaveBeenCalledTimes(1);
      expect(tokenUsageService.recordUsage).toHaveBeenCalled();
      const output = res.chunks.join("");
      expect(output).not.toContain('"content":"reply"');
      expect(output).not.toContain("event: meta");
      expect(turnLock.held.size).toBe(0);
    });

    it("still finishes the interview on a final turn the client left", async () => {
      arrangeOpenSession({ ...baseSession, turnCount: 4, maxTurns: 5 });
      vi.mocked(graph.streamMessages).mockImplementation(async function* () {
        yield { content: "Thanks" };
        return { content: "Thanks" };
      });

      const res = createMockResponse();
      vi.mocked(res.write).mockImplementation((chunk: string) => {
        res.chunks.push(chunk);
        // The client goes away as soon as the first token arrives.
        if (chunk.includes("Thanks")) res.emitClose();
        return true;
      });

      await service.streamTurn(
        1,
        baseSession.id,
        { content: "Last answer", interviewLocale: "en" },
        res,
      );

      expect(sessionRepository.markFinished).toHaveBeenCalledTimes(1);
      expect(reviewGenerationQueue.add).toHaveBeenCalledWith({
        sessionId: baseSession.id,
      });
    });
  });

  describe("last-question double send", () => {
    /** A stateful stand-in for the session row behind completeTurn. */
    function useStatefulSession(initial: InterviewSessionRow) {
      const row = { ...initial };
      vi.mocked(sessionRepository.findByIdAndUserId).mockImplementation(
        async () => ({ ...row }) as never,
      );
      vi.mocked(sessionRepository.completeTurn).mockImplementation(
        async (params) => {
          await messageRepository.createAi({
            sessionId: params.sessionId,
            userId: params.userId,
            content: params.aiContent,
          });
          // Same rules as the SQL: conditional increment, finish from the
          // updated row.
          if (
            params.consumesTurn &&
            !row.isFinished &&
            row.turnCount < row.maxTurns
          ) {
            row.turnCount += 1;
          }
          const finishedNow =
            !row.isFinished &&
            (params.endedEarly || row.turnCount >= row.maxTurns);
          if (finishedNow) {
            row.isFinished = true;
            row.reviewGenerationStatus = "pending";
          }
          return { session: { ...row } as never, finishedNow };
        },
      );
      vi.mocked(resumeRepository.findByIdAndUserId).mockResolvedValue({
        id: "resume-1",
        structuredSummary,
      } as unknown as Awaited<ReturnType<ResumeRepository["findByIdAndUserId"]>>);
      vi.mocked(messageRepository.createHuman).mockResolvedValue({} as never);
      vi.mocked(messageRepository.createAi).mockResolvedValue({} as never);
      return row;
    }

    function slowReply() {
      let resume: () => void = () => undefined;
      vi.mocked(graph.streamMessages).mockImplementation(async function* () {
        yield { content: "Closing feedback" };
        await new Promise<void>((r) => {
          resume = r;
        });
        return { content: "Closing feedback" };
      });
      return () => resume();
    }

    it("answers the last question once: the second tap gets 409 and the session ends at its limit", async () => {
      const row = useStatefulSession({
        ...baseSession,
        turnCount: 4,
        maxTurns: 5,
      });
      const finishReply = slowReply();

      const first = createMockResponse();
      const firstTurn = service.streamTurn(
        1,
        baseSession.id,
        { content: "Final answer", interviewLocale: "en" },
        first,
      );
      await vi.waitFor(() => {
        expect(first.chunks.join("")).toContain("Closing feedback");
      });

      await expect(
        service.streamTurn(
          1,
          baseSession.id,
          { content: "Final answer", interviewLocale: "en" },
          createMockResponse(),
        ),
      ).rejects.toMatchObject({ code: "turn_in_progress" });

      finishReply();
      await firstTurn;

      // A late resend after the end is refused, not answered.
      await expect(
        service.streamTurn(
          1,
          baseSession.id,
          { content: "Final answer", interviewLocale: "en" },
          createMockResponse(),
        ),
      ).rejects.toBeInstanceOf(ConflictError);

      expect(row).toMatchObject({ turnCount: 5, isFinished: true });
      expect(messageRepository.createHuman).toHaveBeenCalledTimes(1);
      expect(graph.streamMessages).toHaveBeenCalledTimes(1);
      expect(reviewGenerationQueue.add).toHaveBeenCalledTimes(1);
      const metas = first.chunks.filter((c) => c.includes('"isFinished":true'));
      expect(metas).toHaveLength(1);
    });

    it("never passes the turn limit or strands the session, even if both taps get past the lock", async () => {
      const row = useStatefulSession({
        ...baseSession,
        turnCount: 4,
        maxTurns: 5,
      });
      // Redis down: the lock fails open and both requests run.
      const openLock = { acquire: async () => ({ release: async () => {} }) };
      const unlocked = new InterviewStreamService(
        sessionRepository,
        messageRepository,
        resumeRepository,
        graph,
        reviewGenerationQueue,
        weakAnswerQueue,
        coverageExtractionQueue,
        softCoveragePromptLoader,
        tokenUsageService,
        reviewRepository,
        openLock,
      );
      const finishReplies: (() => void)[] = [];
      vi.mocked(graph.streamMessages).mockImplementation(async function* () {
        yield { content: "Closing" };
        await new Promise<void>((r) => finishReplies.push(r));
        return { content: "Closing" };
      });

      const a = createMockResponse();
      const b = createMockResponse();
      const turns = [
        unlocked.streamTurn(1, baseSession.id, { content: "x", interviewLocale: "en" }, a),
        unlocked.streamTurn(1, baseSession.id, { content: "x", interviewLocale: "en" }, b),
      ];
      await vi.waitFor(() => expect(finishReplies).toHaveLength(2));
      finishReplies.forEach((finish) => finish());
      await Promise.all(turns);

      expect(row.turnCount).toBe(5);
      expect(row.isFinished).toBe(true);
      expect(reviewGenerationQueue.add).toHaveBeenCalledTimes(1);
      const finishedMetas = [a, b].filter((r) =>
        r.chunks.join("").includes('"turnCount":5,"maxTurns":5,"isFinished":true'),
      );
      expect(finishedMetas).toHaveLength(2);
    });
  });

  describe("SSE heartbeat", () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    it("pings while the model is silent and stops when the turn ends", async () => {
      vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
      vi.mocked(sessionRepository.findByIdAndUserId).mockResolvedValue(
        baseSession,
      );
      vi.mocked(resumeRepository.findByIdAndUserId).mockResolvedValue({
        id: "resume-1",
        structuredSummary,
      } as unknown as Awaited<ReturnType<ResumeRepository["findByIdAndUserId"]>>);
      vi.mocked(messageRepository.createHuman).mockResolvedValue({} as never);
      vi.mocked(messageRepository.createAi).mockResolvedValue({} as never);
      let think: () => void = () => undefined;
      let started = false;
      vi.mocked(graph.streamMessages).mockImplementation(async function* () {
        started = true;
        // Reasoning: nothing to send for a while.
        await new Promise<void>((r) => {
          think = r;
        });
        yield { content: "Answer" };
        return { content: "Answer" };
      });

      const res = createMockResponse();
      const turn = service.streamTurn(
        1,
        baseSession.id,
        { content: "Hello", interviewLocale: "en" },
        res,
      );
      await vi.waitFor(() => expect(started).toBe(true));

      vi.advanceTimersByTime(45_000);
      const pings = res.chunks.filter((c) => c === ": ping\n\n");
      expect(pings).toHaveLength(3);

      think();
      await turn;
      const written = res.chunks.length;
      vi.advanceTimersByTime(60_000);

      expect(res.chunks).toHaveLength(written);
      expect(res.chunks.join("")).toContain("data: [DONE]");
    });

    it("stops pinging when the model stream fails", async () => {
      vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
      vi.mocked(sessionRepository.findByIdAndUserId).mockResolvedValue(
        baseSession,
      );
      vi.mocked(resumeRepository.findByIdAndUserId).mockResolvedValue({
        id: "resume-1",
        structuredSummary,
      } as unknown as Awaited<ReturnType<ResumeRepository["findByIdAndUserId"]>>);
      vi.mocked(messageRepository.createHuman).mockResolvedValue({} as never);
      vi.mocked(graph.streamMessages).mockImplementation(async function* () {
        yield { content: "x" };
        throw new Error("model failed");
      });

      const res = createMockResponse();
      await service.streamTurn(
        1,
        baseSession.id,
        { content: "Hello", interviewLocale: "en" },
        res,
      );

      expect(vi.getTimerCount()).toBe(0);
    });
  });
});
