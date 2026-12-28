import { afterAll, afterEach, describe, expect, it } from "vitest";

import prisma from "@/infrastructure/database";
import { UserRepository } from "@/modules/auth/repository/user-repository";
import type { Rubric } from "@/modules/interview/validations/interview-evaluation-schemas";
import type { InterviewLevel } from "@/modules/interview/validations/interview-schemas";
import { ResumeRepository } from "@/modules/resumes/repository/resume-repository";
import { disconnectDatabase, resetDatabase } from "@/test/integration/helpers";

import { InterviewEvaluationRepository } from "./interview-evaluation-repository";
import { SessionRepository } from "./session-repository";

const RUBRIC: Rubric = {
  answersTheQuestion: {
    score: 4,
    evidence: "Answered the caching question directly.",
  },
  evidenceAndImpact: {
    score: 3,
    evidence: "Mentioned a latency drop without numbers.",
  },
  tradeOffs: { score: null, evidence: "Not enough answers to judge." },
  technicalDepth: { score: 2, evidence: "Stayed at the surface on indexes." },
  structureAndClarity: {
    score: 5,
    evidence: "Context, action and result in order.",
  },
};

describe("InterviewEvaluationRepository (integration)", () => {
  const userRepository = new UserRepository();
  const resumeRepository = new ResumeRepository();
  const sessionRepository = new SessionRepository();
  const repository = new InterviewEvaluationRepository();

  async function seedSession(level: InterviewLevel = "mid", userId?: number) {
    const ownerId =
      userId ??
      (
        await userRepository.create({
          name: "Maya Okafor",
          email: `maya-${crypto.randomUUID()}@example.com`,
          password: "$2b$10$hashedpasswordplaceholderfortests",
        })
      ).id;
    const resumeId = crypto.randomUUID();
    await resumeRepository.createProcessing(
      ownerId,
      "CV.pdf",
      "storage-key",
      "pdf",
      resumeId,
    );
    const session = await sessionRepository.create({
      userId: ownerId,
      resumeId,
      resumeName: "CV.pdf",
      level,
      interviewLocale: "en",
    });
    return { userId: ownerId, session };
  }

  afterEach(() => resetDatabase());
  afterAll(() => disconnectDatabase());

  it("saves the evaluation with its topic outcomes", async () => {
    const { userId, session } = await seedSession();

    const result = await repository.create({
      sessionId: session.id,
      userId,
      level: "mid",
      rubric: RUBRIC,
      questionsAnswered: 4,
      questionsSkipped: 1,
      endedEarly: false,
      topics: [
        { theme: "caching", topic: "Cache invalidation", outcome: "partial" },
        { theme: "testing", topic: "Integration tests", outcome: "skipped" },
      ],
    });

    expect(result).toBe("created");
    expect(await repository.existsForSession(session.id)).toBe(true);

    const stored = await prisma.interviewEvaluation.findUniqueOrThrow({
      where: { sessionId: session.id },
      include: { topicOutcomes: { orderBy: { theme: "asc" } } },
    });
    expect(stored).toMatchObject({
      userId,
      level: "mid",
      rubric: RUBRIC,
      questionsAnswered: 4,
      questionsSkipped: 1,
      endedEarly: false,
    });
    expect(
      stored.topicOutcomes.map(
        ({ theme, topicLabel, outcome, userId: owner }) => ({
          theme,
          topicLabel,
          outcome,
          owner,
        }),
      ),
    ).toEqual([
      {
        theme: "caching",
        topicLabel: "Cache invalidation",
        outcome: "partial",
        owner: userId,
      },
      {
        theme: "testing",
        topicLabel: "Integration tests",
        outcome: "skipped",
        owner: userId,
      },
    ]);
  });

  it("keeps one evaluation per session and reports a second write", async () => {
    const { userId, session } = await seedSession();
    const params = {
      sessionId: session.id,
      userId,
      level: "mid" as const,
      rubric: RUBRIC,
      questionsAnswered: 3,
      questionsSkipped: 0,
      endedEarly: false,
      topics: [
        {
          theme: "caching" as const,
          topic: "TTL",
          outcome: "covered" as const,
        },
      ],
    };

    expect(await repository.create(params)).toBe("created");
    expect(await repository.create({ ...params, topics: [] })).toBe("exists");

    expect(
      await prisma.interviewEvaluation.count({
        where: { sessionId: session.id },
      }),
    ).toBe(1);
    expect(await prisma.interviewTopicOutcome.count()).toBe(1);
  });

  it("deletes the evaluation and its outcomes with the session", async () => {
    const { userId, session } = await seedSession();
    await repository.create({
      sessionId: session.id,
      userId,
      level: "mid",
      rubric: RUBRIC,
      questionsAnswered: 2,
      questionsSkipped: 0,
      endedEarly: false,
      topics: [{ theme: "caching", topic: "TTL", outcome: "covered" }],
    });

    await sessionRepository.deleteByIdAndUserId(session.id, userId);

    expect(await repository.existsForSession(session.id)).toBe(false);
    expect(await prisma.interviewTopicOutcome.count()).toBe(0);
  });

  it("lists the scoring history by level, oldest session first, up to a date", async () => {
    const first = await seedSession("mid");
    const userId = first.userId;
    const second = await seedSession("mid", userId);
    const senior = await seedSession("senior", userId);
    const later = await seedSession("mid", userId);

    const base = Date.parse("2026-12-01T10:00:00Z");
    const dated = [first, second, senior, later].map((seed, index) => ({
      ...seed,
      createdAt: new Date(base + index * 60_000),
    }));
    for (const { session, createdAt } of dated) {
      await prisma.interviewSession.update({
        where: { id: session.id },
        data: { createdAt },
      });
    }
    // Written in reverse so the order comes from the session date.
    for (const { session } of [...dated].reverse()) {
      await repository.create({
        sessionId: session.id,
        userId,
        level: session.level,
        rubric: RUBRIC,
        questionsAnswered: 3,
        questionsSkipped: 0,
        endedEarly: false,
        topics: [],
      });
    }

    const history = await repository.listScoringHistory(userId, {
      levels: ["mid"],
      until: dated[2]!.createdAt,
    });

    expect(history.map((row) => row.sessionId)).toEqual([
      first.session.id,
      second.session.id,
    ]);
    expect(history[0]).toMatchObject({
      level: "mid",
      rubric: RUBRIC,
      questionsAnswered: 3,
      endedEarly: false,
      sessionCreatedAt: dated[0]!.createdAt,
    });
    expect(
      await repository.listScoringHistory(userId, {
        levels: [],
        until: new Date(),
      }),
    ).toEqual([]);
  });
});
