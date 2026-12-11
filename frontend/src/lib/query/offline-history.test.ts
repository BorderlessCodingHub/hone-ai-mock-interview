import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";

import { queryKeys } from "./keys";
import {
  OFFLINE_HISTORY_MAX_AGE,
  isOfflineHistoryKey,
  offlineHistoryBuster,
  shouldPersistQuery,
} from "./offline-history";

describe("isOfflineHistoryKey", () => {
  it("keeps practice and study history", () => {
    expect(isOfflineHistoryKey(queryKeys.sessions)).toBe(true);
    expect(isOfflineHistoryKey(queryKeys.sessionsList)).toBe(true);
    expect(isOfflineHistoryKey(queryKeys.session("s1"))).toBe(true);
    expect(isOfflineHistoryKey(queryKeys.sessionMessages("s1"))).toBe(true);
    expect(isOfflineHistoryKey(queryKeys.reviewItems())).toBe(true);
    expect(isOfflineHistoryKey(queryKeys.reviewItems("all"))).toBe(true);
    expect(isOfflineHistoryKey(queryKeys.reviewSession("r1"))).toBe(true);
    expect(isOfflineHistoryKey(queryKeys.reviewSessionsList("open"))).toBe(
      true,
    );
    expect(isOfflineHistoryKey(queryKeys.weakAnswers)).toBe(true);
  });

  it("leaves resumes, quota and anything else out", () => {
    expect(isOfflineHistoryKey(queryKeys.resumes)).toBe(false);
    expect(isOfflineHistoryKey(queryKeys.resume("cv1"))).toBe(false);
    expect(isOfflineHistoryKey(queryKeys.sessionQuota)).toBe(false);
    expect(isOfflineHistoryKey(["user"])).toBe(false);
    expect(isOfflineHistoryKey(["interview"])).toBe(false);
    expect(isOfflineHistoryKey([])).toBe(false);
  });
});

describe("shouldPersistQuery", () => {
  const now = 1_000_000_000_000;

  function queryWith(key: readonly unknown[], data: unknown, updatedAt = now) {
    const client = new QueryClient();
    client.setQueryData(key, data, { updatedAt });
    const query = client.getQueryCache().find({ queryKey: key, exact: true });
    if (!query) throw new Error("query not cached");
    return query;
  }

  it("persists successful history queries", () => {
    expect(shouldPersistQuery(queryWith(queryKeys.weakAnswers, []), now)).toBe(
      true,
    );
  });

  it("skips non-history keys even with data", () => {
    expect(shouldPersistQuery(queryWith(queryKeys.resumes, []), now)).toBe(
      false,
    );
    expect(shouldPersistQuery(queryWith(queryKeys.sessionQuota, {}), now)).toBe(
      false,
    );
  });

  it("skips queries without data", () => {
    const client = new QueryClient();
    const query = client
      .getQueryCache()
      .build(client, { queryKey: queryKeys.weakAnswers });
    expect(shouldPersistQuery(query, now)).toBe(false);
  });

  it("drops data older than 7 days", () => {
    const old = now - OFFLINE_HISTORY_MAX_AGE;
    expect(
      shouldPersistQuery(queryWith(queryKeys.weakAnswers, [], old), now),
    ).toBe(false);
    expect(
      shouldPersistQuery(queryWith(queryKeys.weakAnswers, [], old + 1), now),
    ).toBe(true);
  });
});

describe("offlineHistoryBuster", () => {
  it("differs per user", () => {
    expect(offlineHistoryBuster("u1")).not.toBe(offlineHistoryBuster("u2"));
  });
});
