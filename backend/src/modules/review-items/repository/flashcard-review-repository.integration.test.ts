import { afterAll, afterEach, describe, expect, it } from "vitest";
import prisma from "@/infrastructure/database";
import { disconnectDatabase, resetDatabase } from "@/test/integration/helpers";
import { FlashcardReviewRepository } from "./flashcard-review-repository";

async function seedItem(email: string) {
  const user = await prisma.user.create({
    data: { name: "Maya Okafor", email, password: "hashed-password" },
  });
  const item = await prisma.reviewItem.create({
    data: {
      userId: user.id,
      topic: "caching",
      angle: "invalidation",
      description: "Practice cache invalidation.",
      priority: "medium",
    },
  });
  return { user, item };
}

describe("FlashcardReviewRepository (integration)", () => {
  const repository = new FlashcardReviewRepository();

  afterEach(() => resetDatabase());
  afterAll(() => disconnectDatabase());

  it("creates a card's schedule and replaces it on the next answer", async () => {
    const { user, item } = await seedItem("flash-save@example.com");
    const reviewedAt = new Date("2026-12-28T12:00:00.000Z");

    await expect(
      repository.findOne(user.id, item.id, "auto"),
    ).resolves.toBeNull();

    await repository.save(user.id, item.id, "auto", {
      intervalDays: 1,
      dueAt: new Date("2026-12-29T12:00:00.000Z"),
      reviewedAt,
    });
    const updated = await repository.save(user.id, item.id, "auto", {
      intervalDays: 3,
      dueAt: new Date("2026-12-31T12:00:00.000Z"),
      reviewedAt,
    });

    expect(updated).toMatchObject({ field: "auto", intervalDays: 3 });
    await expect(
      repository.findOne(user.id, item.id, "auto"),
    ).resolves.toMatchObject({
      intervalDays: 3,
      dueAt: new Date("2026-12-31T12:00:00.000Z"),
    });
    expect(await prisma.flashcardReview.count()).toBe(1);
  });

  it("keeps one schedule per field and per user", async () => {
    const mine = await seedItem("flash-mine@example.com");
    const theirs = await seedItem("flash-theirs@example.com");
    const params = {
      intervalDays: 1,
      dueAt: new Date("2026-12-29T12:00:00.000Z"),
      reviewedAt: new Date("2026-12-28T12:00:00.000Z"),
    };
    await repository.save(mine.user.id, mine.item.id, "auto", params);
    await repository.save(mine.user.id, mine.item.id, "definition", params);
    await repository.save(theirs.user.id, theirs.item.id, "auto", params);

    const list = await repository.listByUserId(mine.user.id);

    expect(list.map((entry) => entry.field).sort()).toEqual([
      "auto",
      "definition",
    ]);
  });

  it("is deleted with its review item", async () => {
    const { user, item } = await seedItem("flash-cascade@example.com");
    await repository.save(user.id, item.id, "auto", {
      intervalDays: 1,
      dueAt: new Date(),
      reviewedAt: new Date(),
    });

    await prisma.reviewItem.delete({ where: { id: item.id } });

    await expect(repository.listByUserId(user.id)).resolves.toEqual([]);
  });
});
