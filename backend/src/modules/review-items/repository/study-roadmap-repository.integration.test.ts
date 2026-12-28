import { afterAll, afterEach, describe, expect, it } from "vitest";
import prisma from "@/infrastructure/database";
import { disconnectDatabase, resetDatabase } from "@/test/integration/helpers";
import type { StudyRoadmapInput } from "@/modules/review-items/validations/study-roadmap-schemas";
import { StudyRoadmapRepository } from "./study-roadmap-repository";

async function seedItem(email: string, topic = "caching") {
  const user = await prisma.user.create({
    data: { name: "Maya Okafor", email, password: "hashed-password" },
  });
  const item = await prisma.reviewItem.create({
    data: {
      userId: user.id,
      topic,
      angle: "invalidation",
      description: "Practice cache invalidation.",
      priority: "medium",
    },
  });
  return { user, item };
}

const roadmap: StudyRoadmapInput = {
  done: {
    watch: true,
    understand: true,
    notes: false,
    alone: false,
    practice: false,
  },
  notes: {
    definition: "A cache keeps hot data close to the reader.",
    example: "Redis in front of Postgres.",
    tradeOff: "",
  },
};

describe("StudyRoadmapRepository (integration)", () => {
  const repository = new StudyRoadmapRepository();

  afterEach(() => resetDatabase());
  afterAll(() => disconnectDatabase());

  it("returns null before anything is saved", async () => {
    const { user, item } = await seedItem("roadmap-empty@example.com");

    await expect(
      repository.findByUserIdAndReviewItemId(user.id, item.id),
    ).resolves.toBeNull();
  });

  it("creates the roadmap on first save and replaces it on the next", async () => {
    const { user, item } = await seedItem("roadmap-upsert@example.com");

    const created = await repository.upsert(user.id, item.id, roadmap);
    expect(created).toMatchObject({ reviewItemId: item.id, ...roadmap });

    const next: StudyRoadmapInput = {
      done: { ...roadmap.done, notes: true },
      notes: { ...roadmap.notes, tradeOff: "Stale reads after writes." },
    };
    const updated = await repository.upsert(user.id, item.id, next);
    expect(updated).toMatchObject(next);
    expect(updated.updatedAt.getTime()).toBeGreaterThanOrEqual(
      created.updatedAt.getTime(),
    );

    expect(
      await prisma.studyRoadmapProgress.count({ where: { userId: user.id } }),
    ).toBe(1);
    await expect(
      repository.findByUserIdAndReviewItemId(user.id, item.id),
    ).resolves.toMatchObject(next);
  });

  it("lists only the given user's roadmaps", async () => {
    const mine = await seedItem("roadmap-mine@example.com");
    const theirs = await seedItem("roadmap-theirs@example.com", "queues");
    await repository.upsert(mine.user.id, mine.item.id, roadmap);
    await repository.upsert(theirs.user.id, theirs.item.id, roadmap);

    const list = await repository.listByUserId(mine.user.id);

    expect(list.map((entry) => entry.reviewItemId)).toEqual([mine.item.id]);
  });

  it("is deleted with its review item", async () => {
    const { user, item } = await seedItem("roadmap-cascade@example.com");
    await repository.upsert(user.id, item.id, roadmap);

    await prisma.reviewItem.delete({ where: { id: item.id } });

    await expect(repository.listByUserId(user.id)).resolves.toEqual([]);
  });
});
