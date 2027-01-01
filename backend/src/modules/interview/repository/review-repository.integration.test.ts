import { afterAll, afterEach, describe, expect, it } from "vitest";
import prisma from "@/infrastructure/database";
import { ReviewPriority } from "../../../../prisma/generated/client";
import { disconnectDatabase, resetDatabase } from "@/test/integration/helpers";
import { ReviewRepository } from "./review-repository";

async function seedSession() {
  const user = await prisma.user.create({
    data: {
      name: "Review Test User",
      email: "review-test@example.com",
      password: "hashed-password",
    },
  });
  const resume = await prisma.resume.create({
    data: {
      userId: user.id,
      name: "Test Resume",
      sourceFormat: "pdf",
      storageKey: "resumes/review-test.pdf",
      status: "ready",
    },
  });
  const session = await prisma.interviewSession.create({
    data: {
      userId: user.id,
      resumeId: resume.id,
      level: "entry",
      interviewLocale: "en",
      maxTurns: 5,
    },
  });

  return { user, resume, session };
}

describe("ReviewRepository (integration)", () => {
  const repository = new ReviewRepository();

  afterEach(() => resetDatabase());
  afterAll(() => disconnectDatabase());

  it("upsert stores the theme and keeps it when a later upsert has none", async () => {
    const { user, session } = await seedSession();
    const base = {
      userId: user.id,
      sessionId: session.id,
      topic: "Caching",
      angle: "write-path invalidation",
      description: "Practice invalidation",
      priority: ReviewPriority.medium,
    };

    const created = await repository.upsert({ ...base, theme: "caching" });
    expect(created.theme).toBe("caching");

    const updated = await repository.upsert({ ...base, theme: null });
    expect(updated.theme).toBe("caching");

    const legacy = await repository.upsert({ ...base, angle: "hot keys" });
    expect(legacy.theme).toBeNull();
  });

  it("upsert creates a review item with normalized topic", async () => {
    const { user, session } = await seedSession();

    const created = await repository.upsert({
      userId: user.id,
      sessionId: session.id,
      topic: "System Design",
      angle: "scalability patterns",
      description: "Practice scalability patterns",
      priority: ReviewPriority.high,
    });

    expect(created).toMatchObject({
      userId: user.id,
      sessionId: session.id,
      topic: "system design",
      angle: "scalability patterns",
      description: "Practice scalability patterns",
      priority: ReviewPriority.high,
    });
    expect(created.id).toBeTruthy();
  });

  it("upsert updates an existing item for the same user, topic, and angle", async () => {
    const { user, session } = await seedSession();
    const otherSession = await prisma.interviewSession.create({
      data: {
        userId: user.id,
        resumeId: session.resumeId,
        level: "senior",
        interviewLocale: "en",
      maxTurns: 8,
      },
    });

    const created = await repository.upsert({
      userId: user.id,
      sessionId: session.id,
      topic: "Algorithms",
      angle: "dynamic programming",
      description: "Review sorting",
      priority: ReviewPriority.medium,
    });

    const updated = await repository.upsert({
      userId: user.id,
      sessionId: otherSession.id,
      topic: "ALGORITHMS",
      angle: "dynamic programming",
      description: "Review dynamic programming",
      priority: ReviewPriority.high,
    });

    expect(updated.id).toBe(created.id);
    expect(updated).toMatchObject({
      sessionId: otherSession.id,
      topic: "algorithms",
      description: "Review dynamic programming",
      priority: ReviewPriority.high,
    });

    const stored = await prisma.reviewItem.findMany({
      where: { userId: user.id },
    });
    expect(stored).toHaveLength(1);
  });

  it("listByUserId returns review items for the user ordered by updatedAt desc", async () => {
    const { user, session } = await seedSession();
    const otherSession = await prisma.interviewSession.create({
      data: {
        userId: user.id,
        resumeId: session.resumeId,
        level: "mid",
        interviewLocale: "en",
      maxTurns: 7,
      },
    });

    await repository.upsert({
      userId: user.id,
      sessionId: session.id,
      topic: "databases",
      angle: "indexing strategies",
      description: "Indexes and query plans",
      priority: ReviewPriority.low,
    });
    await repository.upsert({
      userId: user.id,
      sessionId: otherSession.id,
      topic: "networking",
      angle: "tcp fundamentals",
      description: "TCP and HTTP fundamentals",
      priority: ReviewPriority.high,
    });

    const forSession = await prisma.reviewItem.findMany({
      where: { sessionId: session.id },
      orderBy: { updatedAt: "desc" },
    });
    const listed = await repository.listByUserId(user.id);

    expect(listed).toHaveLength(2);
    expect(listed[0]!.updatedAt.getTime()).toBeGreaterThanOrEqual(
      listed[1]!.updatedAt.getTime(),
    );
    expect(forSession).toHaveLength(1);
    expect(forSession[0]).toMatchObject({
      sessionId: session.id,
      topic: "databases",
    });
    expect(listed.some((item) => item.sessionId === session.id)).toBe(true);
    expect(listed.some((item) => item.sessionId === otherSession.id)).toBe(
      true,
    );
  });

  it("findByUserIdAndTopicCaseInsensitive returns the same row regardless of topic casing", async () => {
    const { user, session } = await seedSession();

    const created = await repository.upsert({
      userId: user.id,
      sessionId: session.id,
      topic: "System Design",
      angle: "scalability patterns",
      description: "Practice scalability patterns",
      priority: ReviewPriority.high,
    });

    const found = await repository.findByUserIdAndTopicCaseInsensitive(
      user.id,
      "SYSTEM DESIGN",
    );

    expect(found).not.toBeNull();
    expect(found!.id).toBe(created.id);
    expect(found!.topic).toBe("system design");
  });

  // ReviewRepository uses PAIR_SIMILARITY_THRESHOLD = 0.7 (pg_trgm similarity on topic+angle).
  it("findSimilarByUserIdAndTopicAngle returns a row when the search phrase is similar enough", async () => {
    const { user, session } = await seedSession();

    const created = await repository.upsert({
      userId: user.id,
      sessionId: session.id,
      topic: "database indexing",
      angle: "b-tree and composite indexes",
      description: "B-tree and composite indexes",
      priority: ReviewPriority.medium,
    });

    const found = await repository.findSimilarByUserIdAndTopicAngle(
      user.id,
      "database index",
      "b-tree composite indexes",
    );

    expect(found).not.toBeNull();
    expect(found!.id).toBe(created.id);
    expect(found!.topic).toBe("database indexing");
    expect(found!.angle).toBe("b-tree and composite indexes");
  });

  it("findActiveByIdsAndUserId returns only active items owned by the user", async () => {
    const { user, session } = await seedSession();
    const otherUser = await prisma.user.create({
      data: {
        name: "Other User",
        email: "other-review@example.com",
        password: "hashed-password",
      },
    });
    const otherResume = await prisma.resume.create({
      data: {
        userId: otherUser.id,
        name: "Other Resume",
        sourceFormat: "pdf",
        storageKey: "resumes/other-review.pdf",
        status: "ready",
      },
    });
    const otherSession = await prisma.interviewSession.create({
      data: {
        userId: otherUser.id,
        resumeId: otherResume.id,
        level: "entry",
        interviewLocale: "en",
      maxTurns: 5,
      },
    });

    const activeItem = await repository.upsert({
      userId: user.id,
      sessionId: session.id,
      topic: "active topic",
      angle: "core concepts",
      description: "Still reviewing",
      priority: ReviewPriority.high,
    });
    const learnedItem = await prisma.reviewItem.create({
      data: {
        userId: user.id,
        sessionId: session.id,
        topic: "learned topic",
        angle: "general",
        description: "Already mastered",
        priority: ReviewPriority.medium,
        status: "learned",
      },
    });
    const otherUserItem = await prisma.reviewItem.create({
      data: {
        userId: otherUser.id,
        sessionId: otherSession.id,
        topic: "foreign topic",
        angle: "general",
        description: "Belongs to another user",
        priority: ReviewPriority.low,
        status: "active",
      },
    });
    const nonexistentId = "00000000-0000-4000-8000-000000000000";

    const found = await repository.findActiveByIdsAndUserId(user.id, [
      activeItem.id,
      learnedItem.id,
      otherUserItem.id,
      nonexistentId,
    ]);

    expect(found).toHaveLength(1);
    expect(found[0]!.id).toBe(activeItem.id);
  });

  it("findActiveByIdsAndUserId returns all matching active items when every id is valid", async () => {
    const { user, session } = await seedSession();

    const first = await repository.upsert({
      userId: user.id,
      sessionId: session.id,
      topic: "first topic",
      angle: "foundations",
      description: "First active item",
      priority: ReviewPriority.high,
    });
    const second = await repository.upsert({
      userId: user.id,
      sessionId: session.id,
      topic: "second topic",
      angle: "advanced patterns",
      description: "Second active item",
      priority: ReviewPriority.medium,
    });

    const found = await repository.findActiveByIdsAndUserId(user.id, [
      first.id,
      second.id,
    ]);

    expect(found).toHaveLength(2);
    expect(found.map((item) => item.id).sort()).toEqual(
      [first.id, second.id].sort(),
    );
  });
});

describe("ReviewRepository.listRelevantForGeneration (integration)", () => {
  const repository = new ReviewRepository();

  afterEach(() => resetDatabase());
  afterAll(() => disconnectDatabase());

  type SeedItem = {
    topic: string;
    angle: string;
    priority?: ReviewPriority;
    status?: "active" | "learned";
    minutesAgo: number;
  };

  async function seedItems(
    userId: number,
    sessionId: string,
    items: SeedItem[],
  ) {
    const now = Date.now();
    await prisma.reviewItem.createMany({
      data: items.map((item) => {
        const at = new Date(now - item.minutesAgo * 60_000);
        return {
          userId,
          sessionId,
          topic: item.topic,
          angle: item.angle,
          description: `Practice ${item.topic}`,
          priority: item.priority ?? ReviewPriority.low,
          status: item.status ?? "active",
          learnedAt: item.status === "learned" ? at : null,
          createdAt: at,
          updatedAt: at,
        };
      }),
    });
  }

  function fillers(count: number, startMinutesAgo: number): SeedItem[] {
    return Array.from({ length: count }, (_, index) => ({
      topic: `ux writing ${index}`,
      angle: `tone of voice ${index}`,
      status: index % 2 === 0 ? ("learned" as const) : ("active" as const),
      minutesAgo: startMinutesAgo + index,
    }));
  }

  it("returns every item, ordered like listByUserId, when the user has no more than the limit", async () => {
    const { user, session } = await seedSession();
    await seedItems(user.id, session.id, [
      { topic: "caching", angle: "write-path invalidation", minutesAgo: 30 },
      { topic: "sql", angle: "composite index order", minutesAgo: 10 },
      ...fillers(3, 20),
    ]);

    const relevant = await repository.listRelevantForGeneration(user.id, {
      queries: ["How do you invalidate a cache on writes?"],
      limit: 5,
      pinnedLimit: 2,
    });
    const all = await repository.listByUserId(user.id);

    expect(relevant).toEqual(all);
  });

  it("caps the result, keeps pinned open items and ranks items related to the queries above newer unrelated ones", async () => {
    const { user, session } = await seedSession();
    await seedItems(user.id, session.id, [
      ...fillers(30, 1),
      // Old but clearly related to the interview.
      {
        topic: "caching",
        angle: "write-path invalidation",
        minutesAgo: 500,
      },
      {
        topic: "sql indexes",
        angle: "composite index column order",
        status: "learned",
        minutesAgo: 600,
      },
      // Old and unrelated, but open and high priority: always pinned.
      {
        topic: "leadership",
        angle: "conflict resolution",
        priority: ReviewPriority.high,
        minutesAgo: 700,
      },
      // Pinned and related at once: must appear only once.
      {
        topic: "caching",
        angle: "cache stampede",
        priority: ReviewPriority.high,
        minutesAgo: 800,
      },
    ]);

    const result = await repository.listRelevantForGeneration(user.id, {
      queries: [
        "How would you handle cache invalidation on the write path?",
        "Which column order would you pick for a composite index in SQL?",
      ],
      limit: 6,
      pinnedLimit: 2,
    });

    const labels = result.map((item) => `${item.topic} / ${item.angle}`);
    expect(result).toHaveLength(6);
    expect(new Set(result.map((item) => item.id)).size).toBe(6);
    expect(labels).toEqual(
      expect.arrayContaining([
        "caching / write-path invalidation",
        "sql indexes / composite index column order",
        "leadership / conflict resolution",
        "caching / cache stampede",
      ]),
    );
    const updatedAts = result.map((item) => item.updatedAt.getTime());
    expect(updatedAts).toEqual([...updatedAts].sort((a, b) => b - a));
    expect(result.every((item) => item.userId === user.id)).toBe(true);
  });

  it("falls back to pinned and most recent items when there are no queries", async () => {
    const { user, session } = await seedSession();
    await seedItems(user.id, session.id, [
      ...fillers(10, 1),
      {
        topic: "leadership",
        angle: "conflict resolution",
        priority: ReviewPriority.high,
        minutesAgo: 700,
      },
    ]);

    const result = await repository.listRelevantForGeneration(user.id, {
      queries: [],
      limit: 3,
      pinnedLimit: 1,
    });

    expect(result.map((item) => item.topic)).toEqual([
      "ux writing 0",
      "ux writing 1",
      "leadership",
    ]);
  });

  it("never returns another user's items", async () => {
    const { user, session } = await seedSession();
    const other = await prisma.user.create({
      data: {
        name: "Other",
        email: "other-review@example.com",
        password: "hashed-password",
      },
    });
    await seedItems(user.id, session.id, fillers(2, 1));
    await seedItems(other.id, session.id, [
      { topic: "caching", angle: "write-path invalidation", minutesAgo: 1 },
    ]);

    const result = await repository.listRelevantForGeneration(user.id, {
      queries: ["cache invalidation on the write path"],
      limit: 5,
      pinnedLimit: 1,
    });

    expect(result).toHaveLength(2);
    expect(result.every((item) => item.userId === user.id)).toBe(true);
  });

  describe("theme backfill", () => {
    async function seedItems() {
      const { user, session } = await seedSession();
      const base = {
        userId: user.id,
        sessionId: session.id,
        description: "Practice it",
        priority: ReviewPriority.medium,
      };
      const legacyA = await repository.upsert({
        ...base,
        topic: "Caching",
        angle: "hot keys",
      });
      const legacyB = await repository.upsert({
        ...base,
        topic: "Testing",
        angle: "mocks",
      });
      const themed = await repository.upsert({
        ...base,
        topic: "SSE",
        angle: "reconnects",
        theme: "protocols-realtime",
      });
      return { legacyA, legacyB, themed };
    }

    it("listWithoutTheme pages through items without a theme by id", async () => {
      const { legacyA, legacyB } = await seedItems();
      const [firstId, secondId] = [legacyA.id, legacyB.id].sort();

      const first = await repository.listWithoutTheme({
        afterId: null,
        limit: 1,
      });
      expect(first).toEqual([
        {
          id: firstId,
          topic: expect.any(String),
          angle: expect.any(String),
          description: "Practice it",
        },
      ]);

      const second = await repository.listWithoutTheme({
        afterId: firstId!,
        limit: 10,
      });
      expect(second.map((item) => item.id)).toEqual([secondId]);
    });

    it("setThemeIfMissing fills a null theme without bumping updatedAt", async () => {
      const { legacyA } = await seedItems();

      const written = await repository.setThemeIfMissing(
        legacyA.id,
        "caching",
      );

      const row = await prisma.reviewItem.findUniqueOrThrow({
        where: { id: legacyA.id },
      });
      expect(written).toBe(true);
      expect(row.theme).toBe("caching");
      expect(row.updatedAt).toEqual(legacyA.updatedAt);
    });

    it("setThemeIfMissing never overwrites a stored theme", async () => {
      const { themed } = await seedItems();

      const written = await repository.setThemeIfMissing(themed.id, "testing");

      const row = await prisma.reviewItem.findUniqueOrThrow({
        where: { id: themed.id },
      });
      expect(written).toBe(false);
      expect(row.theme).toBe("protocols-realtime");
    });
  });
});
