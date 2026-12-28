import { describe, expect, it } from "vitest";

import {
  buildSearchQuery,
  googleSearchUrl,
  youtubeSearchUrl,
} from "./search-links";

describe("buildSearchQuery", () => {
  it("joins topic, angle and 'explained' in the app language", () => {
    expect(buildSearchQuery("Idempotency", "Idempotency keys", "en")).toBe(
      "Idempotency Idempotency keys explained",
    );
    expect(
      buildSearchQuery("Observabilidade", "Tracing distribuído", "pt"),
    ).toBe("Observabilidade Tracing distribuído explicação");
  });

  it("skips a missing angle and a repeated label, and tidies spaces", () => {
    expect(buildSearchQuery("  Caching ", null, "en")).toBe(
      "Caching explained",
    );
    expect(buildSearchQuery("Idempotência", "idempotência", "pt")).toBe(
      "Idempotência explicação",
    );
    expect(buildSearchQuery("SQL", "   ", "en")).toBe("SQL explained");
  });
});

describe("search urls", () => {
  it("encodes the query for YouTube and Google", () => {
    const query = "Idempotência & retries explicação";
    expect(youtubeSearchUrl(query)).toBe(
      "https://www.youtube.com/results?search_query=Idempot%C3%AAncia+%26+retries+explica%C3%A7%C3%A3o",
    );
    expect(googleSearchUrl(query)).toBe(
      "https://www.google.com/search?q=Idempot%C3%AAncia+%26+retries+explica%C3%A7%C3%A3o",
    );
  });
});
