import { beforeEach, describe, expect, it, vi } from "vitest";

import type { IInterviewEvaluator } from "@/modules/interview/protocols/interview-evaluator";
import type { InterviewEvaluationRepository } from "@/modules/interview/repository/interview-evaluation-repository";
import type { InterviewEvaluationGeneratorOutput } from "@/modules/interview/validations/interview-evaluation-schemas";
import type { TokenUsageService } from "@/modules/token-usage/service/token-usage-service";
import { logger } from "@/shared";

import {
  InterviewEvaluationService,
  type EvaluateSessionInput,
} from "./interview-evaluation-service";

vi.mock("@/modules/token-usage/callbacks/token-usage-callback", () => ({
  createUsageCaptureCallback: vi.fn(() => ({
    callback: {},
    getUsage: () => ({ inputTokens: 10, outputTokens: 5 }),
  })),
}));

const output: InterviewEvaluationGeneratorOutput = {
  rubric: {
    answersTheQuestion: { score: 4, evidence: "Direct answers." },
    evidenceAndImpact: { score: 3, evidence: "One real example." },
    tradeOffs: { score: 2, evidence: "No alternatives." },
    technicalDepth: { score: null, evidence: "Too few answers." },
    structureAndClarity: { score: 4, evidence: "Ordered." },
  },
  topics: [
    { theme: "caching", topic: "Cache invalidation", outcome: "partial" },
  ],
};

const input: EvaluateSessionInput = {
  session: {
    id: "session-1",
    userId: 7,
    level: "mid",
    interviewLocale: "pt",
    jobDescription: "Backend role",
    endedEarly: false,
  },
  messages: [
    { role: "human", kind: "answer", content: "ready" },
    { role: "ai", content: "Q1" },
    { role: "human", kind: "answer", content: "A1" },
    { role: "ai", content: "Q2" },
    { role: "human", kind: "skip", content: "[skip]" },
    { role: "ai", content: "Q3" },
    { role: "human", kind: "answer", content: "A3" },
    { role: "ai", content: "Feedback" },
  ],
  transcript: "human: ready\nai: Q1",
  structuredSummary: {
    personal_info: { name: "Maya Okafor", title: "Engineer", about: "" },
    skills: [],
    experiences: [],
    projects: [],
    certifications: [],
  },
};

describe("InterviewEvaluationService", () => {
  let evaluator: IInterviewEvaluator;
  let repository: InterviewEvaluationRepository;
  let tokenUsageService: TokenUsageService;
  let service: InterviewEvaluationService;

  beforeEach(() => {
    vi.clearAllMocks();
    evaluator = { evaluate: vi.fn().mockResolvedValue(output) };
    repository = {
      existsForSession: vi.fn().mockResolvedValue(false),
      create: vi.fn().mockResolvedValue("created"),
    } as unknown as InterviewEvaluationRepository;
    tokenUsageService = {
      recordUsage: vi.fn().mockResolvedValue(undefined),
    } as unknown as TokenUsageService;
    service = new InterviewEvaluationService(
      evaluator,
      repository,
      tokenUsageService,
    );
  });

  it("evaluates the interview and saves the rubric, counts and topics", async () => {
    await expect(service.evaluateSession(input)).resolves.toBe("created");

    expect(evaluator.evaluate).toHaveBeenCalledWith(
      {
        transcript: input.transcript,
        structuredSummary: input.structuredSummary,
        interviewLocale: "pt",
        level: "mid",
        jobDescription: "Backend role",
      },
      expect.objectContaining({ callbacks: expect.any(Array) }),
    );
    expect(tokenUsageService.recordUsage).toHaveBeenCalledWith(7, {
      inputTokens: 10,
      outputTokens: 5,
    });
    expect(repository.create).toHaveBeenCalledWith({
      sessionId: "session-1",
      userId: 7,
      level: "mid",
      rubric: output.rubric,
      questionsAnswered: 2,
      questionsSkipped: 1,
      endedEarly: false,
      topics: output.topics,
    });
  });

  it("does not evaluate a session twice", async () => {
    vi.mocked(repository.existsForSession).mockResolvedValue(true);

    await expect(service.evaluateSession(input)).resolves.toBe("exists");

    expect(evaluator.evaluate).not.toHaveBeenCalled();
    expect(repository.create).not.toHaveBeenCalled();
  });

  it("reports a concurrent write as existing", async () => {
    vi.mocked(repository.create).mockResolvedValue("exists");

    await expect(service.evaluateSession(input)).resolves.toBe("exists");
  });

  it("copies an early end from the session", async () => {
    await service.evaluateSession({
      ...input,
      session: { ...input.session, endedEarly: true },
    });

    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({ endedEarly: true }),
    );
  });

  it("logs and reports a failure instead of throwing", async () => {
    const warn = vi.spyOn(logger, "warn").mockImplementation(() => undefined);
    vi.mocked(evaluator.evaluate).mockRejectedValue(new Error("bad output"));

    await expect(service.evaluateSession(input)).resolves.toBe("failed");

    expect(repository.create).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith("Interview evaluation failed", {
      sessionId: "session-1",
      error: "bad output",
    });
  });
});
