import { describe, expect, it } from "vitest";

import { corsOriginList } from "./cors-origin-schema";

const schema = corsOriginList();

describe("corsOriginList", () => {
  it("parses a single origin into a one-item list", () => {
    expect(schema.parse("http://localhost:3001")).toEqual([
      "http://localhost:3001",
    ]);
  });

  it("parses a comma-separated list, trimming spaces and empty entries", () => {
    expect(
      schema.parse(
        " https://labs.borderlesscoding.com , http://localhost:3001,,",
      ),
    ).toEqual(["https://labs.borderlesscoding.com", "http://localhost:3001"]);
  });

  it("drops a trailing slash so the value matches the browser Origin header", () => {
    expect(schema.parse("https://labs.borderlesscoding.com/")).toEqual([
      "https://labs.borderlesscoding.com",
    ]);
  });

  it.each([
    ["*"],
    ["http://localhost:3001,*"],
    ["not-a-url"],
    ["ftp://example.com"],
    ["https://example.com/app"],
    ["https://example.com?x=1"],
    [""],
    [" , "],
  ])("rejects %j", (value) => {
    expect(schema.safeParse(value).success).toBe(false);
  });
});
