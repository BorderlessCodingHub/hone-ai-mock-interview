import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";

import { queryKeys } from "./keys";
import {
  createLocaleChangeTracker,
  isLocalizedQueryKey,
  isNoticedTranslationFailure,
  TRANSLATION_NOTICE_META,
  refreshLocalizedQueries,
} from "./localized-queries";

describe("isLocalizedQueryKey", () => {
  it("covers queries that return AI-generated text", () => {
    expect(isLocalizedQueryKey(queryKeys.reviewItems())).toBe(true);
    expect(isLocalizedQueryKey(queryKeys.reviewItems("all"))).toBe(true);
    expect(isLocalizedQueryKey(queryKeys.reviewSession("s1"))).toBe(true);
    expect(isLocalizedQueryKey(queryKeys.reviewSessionsList("open"))).toBe(
      true,
    );
    expect(isLocalizedQueryKey(queryKeys.weakAnswers)).toBe(true);
    // The closing feedback inside an interview's messages is translated.
    expect(isLocalizedQueryKey(queryKeys.sessionMessages("s1"))).toBe(true);
  });

  it("leaves untranslated data alone", () => {
    expect(isLocalizedQueryKey(queryKeys.sessionQuota)).toBe(false);
    expect(isLocalizedQueryKey(queryKeys.resumes)).toBe(false);
    expect(isLocalizedQueryKey(queryKeys.resume("r1"))).toBe(false);
    expect(isLocalizedQueryKey(queryKeys.sessions)).toBe(false);
    expect(isLocalizedQueryKey(queryKeys.sessionsList)).toBe(false);
    expect(isLocalizedQueryKey(queryKeys.session("s1"))).toBe(false);
    expect(isLocalizedQueryKey([])).toBe(false);
  });
});

describe("refreshLocalizedQueries", () => {
  it("refetches on-screen localized queries and drops hidden ones", async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const fetched: string[] = [];
    const watch = (queryKey: readonly unknown[], name: string) =>
      new QueryObserver(client, {
        queryKey,
        queryFn: async () => {
          fetched.push(name);
          return name;
        },
      }).subscribe(() => {});

    // On screen: review items (translated) and the quota (not).
    const stopReview = watch(queryKeys.reviewItems(), "review-items");
    const stopQuota = watch(queryKeys.sessionQuota, "quota");
    await waitUntil(
      () =>
        client.getQueryData(queryKeys.reviewItems()) !== undefined &&
        client.getQueryData(queryKeys.sessionQuota) !== undefined,
    );

    // Cached but not on screen.
    client.setQueryData(queryKeys.weakAnswers, "old weak answers");
    client.setQueryData(queryKeys.resumes, "resumes");

    fetched.length = 0;
    await refreshLocalizedQueries(client);

    expect(fetched).toEqual(["review-items"]);
    expect(client.getQueryData(queryKeys.reviewItems())).toBe("review-items");
    expect(client.getQueryData(queryKeys.weakAnswers)).toBeUndefined();
    expect(client.getQueryData(queryKeys.resumes)).toBe("resumes");
    expect(client.getQueryData(queryKeys.sessionQuota)).toBe("quota");

    stopReview();
    stopQuota();
    client.clear();
  });
});

describe("createLocaleChangeTracker", () => {
  it("ignores the first locale and reports only real changes", () => {
    const changed = createLocaleChangeTracker();
    expect(changed("en")).toBe(false);
    expect(changed("en")).toBe(false);
    expect(changed("pt")).toBe(true);
    expect(changed("pt")).toBe(false);
    expect(changed("en")).toBe(true);
  });
});

async function waitUntil(condition: () => boolean) {
  for (let i = 0; i < 50 && !condition(); i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  expect(condition()).toBe(true);
}

describe("isNoticedTranslationFailure", () => {
  it("flags a failed translation of data fetched before the switch", async () => {
    const before = Date.now() - 1_000;
    await refreshLocalizedQueries(new QueryClient());

    expect(
      isNoticedTranslationFailure({
        meta: TRANSLATION_NOTICE_META,
        state: { dataUpdatedAt: before },
      }),
    ).toBe(true);
  });

  it("leaves failures of data fetched after the switch to the toast", async () => {
    await refreshLocalizedQueries(new QueryClient());

    expect(
      isNoticedTranslationFailure({
        meta: TRANSLATION_NOTICE_META,
        state: { dataUpdatedAt: Date.now() + 1_000 },
      }),
    ).toBe(false);
  });

  it("only applies to queries whose screens show the note", async () => {
    const before = Date.now() - 1_000;
    await refreshLocalizedQueries(new QueryClient());

    expect(
      isNoticedTranslationFailure({ state: { dataUpdatedAt: before } }),
    ).toBe(false);
  });
});
