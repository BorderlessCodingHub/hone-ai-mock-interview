import { afterAll, afterEach, describe, expect, it } from "vitest";

import prisma from "@/infrastructure/database";
import { disconnectDatabase, resetDatabase } from "@/test/integration/helpers";

import { ContentTranslationRepository } from "./content-translation-repository";
import { SourceLocaleRepository } from "./source-locale-repository";

afterAll(() => disconnectDatabase());

describe("ContentTranslationRepository (integration)", () => {
  const repository = new ContentTranslationRepository();

  afterEach(async () => {
    await prisma.contentTranslation.deleteMany();
  });

  it("saves translations and finds them by entity and locale", async () => {
    await repository.saveMany("pt", [
      {
        entityType: "review_item",
        entityId: "a",
        sourceHash: "h1",
        payload: { topic: "feedback de ia", wentWell: ["ok"] },
      },
      {
        entityType: "weak_answer",
        entityId: "a",
        sourceHash: "h2",
        payload: { question: "Pergunta?" },
      },
    ]);

    const rows = await repository.findMany("pt", [
      { entityType: "review_item", entityId: "a" },
      { entityType: "weak_answer", entityId: "a" },
      { entityType: "review_item", entityId: "missing" },
    ]);

    expect(rows).toHaveLength(2);
    expect(rows).toEqual(
      expect.arrayContaining([
        {
          entityType: "review_item",
          entityId: "a",
          sourceHash: "h1",
          payload: { topic: "feedback de ia", wentWell: ["ok"] },
        },
        {
          entityType: "weak_answer",
          entityId: "a",
          sourceHash: "h2",
          payload: { question: "Pergunta?" },
        },
      ]),
    );
    expect(
      await repository.findMany("en", [
        { entityType: "review_item", entityId: "a" },
      ]),
    ).toEqual([]);
  });

  it("replaces a stale translation instead of violating the unique key", async () => {
    const key = { entityType: "review_item" as const, entityId: "a" };
    await repository.saveMany("pt", [
      { ...key, sourceHash: "old", payload: { topic: "velho" } },
    ]);
    await repository.saveMany("pt", [
      { ...key, sourceHash: "new", payload: { topic: "novo" } },
    ]);

    const rows = await repository.findMany("pt", [key]);
    expect(rows).toEqual([
      { ...key, sourceHash: "new", payload: { topic: "novo" } },
    ]);
  });

  it("does not fail when concurrent requests save the same translation", async () => {
    const entry = {
      entityType: "review_item" as const,
      entityId: "a",
      sourceHash: "h",
      payload: { topic: "x" },
    };

    await expect(
      Promise.all(
        Array.from({ length: 5 }, () => repository.saveMany("pt", [entry])),
      ),
    ).resolves.toBeDefined();
    expect(await prisma.contentTranslation.count()).toBe(1);
  });
});

describe("SourceLocaleRepository (integration)", () => {
  const repository = new SourceLocaleRepository();

  afterEach(() => resetDatabase());

  it("reads interview locales, review item locales and review session topic locales", async () => {
    const user = await prisma.user.create({
      data: { name: "Locale User", email: "locale@example.com" },
    });
    const ptSession = await prisma.interviewSession.create({
      data: {
        userId: user.id,
        level: "mid",
        maxTurns: 5,
        interviewLocale: "pt",
        isFinished: true,
      },
    });
    const ptItem = await prisma.reviewItem.create({
      data: {
        userId: user.id,
        sessionId: ptSession.id,
        topic: "cache",
        angle: "invalidação",
        description: "d",
        priority: "high",
      },
    });
    const orphanItem = await prisma.reviewItem.create({
      data: {
        userId: user.id,
        topic: "sse",
        angle: "reconnect",
        description: "d",
        priority: "low",
      },
    });
    const reviewSession = await prisma.reviewSession.create({
      data: {
        userId: user.id,
        items: {
          create: [
            {
              reviewItemId: ptItem.id,
              order: 0,
              topic: "cache",
              angle: "invalidação",
              description: "d",
              currentPriority: "high",
            },
          ],
        },
      },
    });

    const sessions = await repository.findInterviewSessions([
      ptSession.id,
      ptSession.id,
    ]);
    expect(sessions.get(ptSession.id)).toEqual({
      interviewLocale: "pt",
      isFinished: true,
    });

    const itemLocales = await repository.findReviewItemLocales([
      ptItem.id,
      orphanItem.id,
    ]);
    expect(itemLocales.get(ptItem.id)).toBe("pt");
    expect(itemLocales.has(orphanItem.id)).toBe(false);

    const topicLocales = await repository.findReviewSessionTopicLocales([
      reviewSession.id,
    ]);
    expect(topicLocales.get(reviewSession.id)).toBe("pt");
  });
});
