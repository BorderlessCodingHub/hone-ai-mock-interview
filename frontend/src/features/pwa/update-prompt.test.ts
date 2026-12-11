import { describe, expect, it } from "vitest";

import { isSessionPath } from "./update-prompt";

describe("isSessionPath", () => {
  it.each(["/interview/abc123", "/interview/abc123/", "/review-session/xyz"])(
    "holds the prompt on %s",
    (path) => {
      expect(isSessionPath(path)).toBe(true);
    },
  );

  it.each([
    "/",
    "/dashboard",
    "/practice",
    "/practice/new",
    "/study",
    "/review-session/xyz/report",
    "/interview",
    "/feedback",
    "",
  ])("lets the prompt through on %s", (path) => {
    expect(isSessionPath(path)).toBe(false);
  });

  it("treats a missing pathname as not a session", () => {
    expect(isSessionPath(null)).toBe(false);
    expect(isSessionPath(undefined)).toBe(false);
  });
});
