import { describe, expect, it, vi } from "vitest";

import type { IContentLocalizer } from "@/modules/content-translation/protocols/content-localizer";
import type { ISourceLocaleReader } from "@/modules/content-translation/protocols/source-locale-reader";
import type { ListMessagesResult } from "@/modules/interview/service/session-service";

import { ClosingFeedbackLocalizer } from "./closing-feedback-localizer";

const createdAt = new Date("2026-01-01T00:00:00.000Z");

function page(lastRole: "ai" | "human" = "ai"): ListMessagesResult {
  return {
    hasMore: false,
    messages: [
      { id: "m1", role: "ai", kind: "answer", content: "Question?", createdAt },
      {
        id: "m2",
        role: "human",
        kind: "answer",
        content: "My answer",
        createdAt,
      },
      {
        id: "m3",
        role: lastRole,
        kind: "answer",
        content: "## What went well\n- Clear",
        createdAt,
      },
    ],
  };
}

function makeLocalizer(isFinished = true) {
  const localizer = {
    localize: vi.fn(async (_locale, contents) =>
      contents.map((c: { fields: { content: string } }) => ({
        content: `pt:${c.fields.content}`,
      })),
    ),
  } as unknown as IContentLocalizer & { localize: ReturnType<typeof vi.fn> };
  const sourceLocales = {
    findInterviewSessions: vi.fn(
      async () =>
        new Map([["s", { interviewLocale: "en" as const, isFinished }]]),
    ),
  } as unknown as ISourceLocaleReader;
  return {
    localizer,
    subject: new ClosingFeedbackLocalizer(localizer, sourceLocales),
  };
}

describe("ClosingFeedbackLocalizer", () => {
  it("translates only the closing message of a finished interview", async () => {
    const { subject, localizer } = makeLocalizer();

    const result = await subject.localize("s", page(), true, "pt");

    expect(result.messages.map((m) => m.content)).toEqual([
      "Question?",
      "My answer",
      "pt:## What went well\n- Clear",
    ]);
    expect(localizer.localize.mock.calls[0]![1][0]).toMatchObject({
      entityType: "interview_closing_feedback",
      entityId: "m3",
      sourceLocale: "en",
    });
  });

  it.each([
    ["no locale", null, true, true, "ai"],
    ["an older page", "pt", false, true, "ai"],
    ["an unfinished interview", "pt", true, false, "ai"],
    ["a last message from the candidate", "pt", true, true, "human"],
  ] as const)(
    "leaves messages untouched for %s",
    async (_label, locale, isNewestPage, isFinished, lastRole) => {
      const { subject } = makeLocalizer(isFinished);
      const original = page(lastRole);

      const result = await subject.localize(
        "s",
        original,
        isNewestPage,
        locale,
      );

      expect(result).toEqual(original);
    },
  );
});
