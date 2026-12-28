import { describe, expect, it, vi } from "vitest";

import type { IContentLocalizer } from "@/modules/content-translation/protocols/content-localizer";
import type { ISourceLocaleReader } from "@/modules/content-translation/protocols/source-locale-reader";
import type { ReviewItemResponse } from "@/modules/review-items/validations/review-items-schemas";

import { ReviewItemsLocalizer } from "./review-items-localizer";

function item(overrides: Partial<ReviewItemResponse> = {}): ReviewItemResponse {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    sessionId: "22222222-2222-4222-8222-222222222222",
    topic: "ai feedback",
    angle: "evaluating usefulness",
    theme: "caching",
    description: "Explain how you measure it.",
    priority: "high",
    status: "active",
    learnedAt: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function makeDeps() {
  const localizer = {
    localize: vi.fn(async (_locale, contents) =>
      contents.map((c: { fields: Record<string, string> }) =>
        Object.fromEntries(
          Object.entries(c.fields).map(([k, v]) => [k, `pt:${v}`]),
        ),
      ),
    ),
  } as unknown as IContentLocalizer & { localize: ReturnType<typeof vi.fn> };
  const sourceLocales: ISourceLocaleReader = {
    findInterviewSessions: vi.fn(
      async () =>
        new Map([
          [
            "22222222-2222-4222-8222-222222222222",
            { interviewLocale: "en" as const, isFinished: true },
          ],
        ]),
    ),
    findReviewItemLocales: vi.fn(),
    findReviewSessionTopicLocales: vi.fn(),
  };
  return { localizer, sourceLocales };
}

describe("ReviewItemsLocalizer", () => {
  it("returns items untouched without a requested locale", async () => {
    const { localizer, sourceLocales } = makeDeps();
    const items = [item()];

    const result = await new ReviewItemsLocalizer(
      localizer,
      sourceLocales,
    ).localize(items, null);

    expect(result).toBe(items);
    expect(localizer.localize).not.toHaveBeenCalled();
  });

  it("translates AI fields only, keeping the response shape, with the session locale as source", async () => {
    const { localizer, sourceLocales } = makeDeps();

    const [result] = await new ReviewItemsLocalizer(
      localizer,
      sourceLocales,
    ).localize([item(), item({ id: "x", sessionId: null })], "pt");

    expect(result).toEqual({
      ...item(),
      topic: "pt:ai feedback",
      angle: "pt:evaluating usefulness",
      description: "pt:Explain how you measure it.",
    });
    const contents = localizer.localize.mock.calls[0]![1];
    expect(contents[0].sourceLocale).toBe("en");
    expect(contents[0].entityType).toBe("review_item");
    expect(contents[1].sourceLocale).toBeNull();
  });

  it("falls back to the original items when the source lookup fails", async () => {
    const { localizer, sourceLocales } = makeDeps();
    vi.mocked(sourceLocales.findInterviewSessions).mockRejectedValueOnce(
      new Error("db down"),
    );
    const items = [item()];

    const result = await new ReviewItemsLocalizer(
      localizer,
      sourceLocales,
    ).localize(items, "pt");

    expect(result).toBe(items);
  });
});
