import { describe, expect, it } from "vitest";

import { quotaCopy } from "./quota-copy";

describe("quotaCopy", () => {
  it("uses the limit from the API", () => {
    expect(quotaCopy.remaining(2, 3)).toBe("2 of 3 sessions left");
    expect(quotaCopy.remaining(4, 5)).toBe("4 of 5 sessions left");
    expect(quotaCopy.remaining(1, 1)).toBe("1 of 1 session left");
  });

  it("names the bucket in the exhausted title", () => {
    expect(quotaCopy.exhaustedTitle("practice", 3)).toBe(
      "You've used all 3 practice sessions",
    );
    expect(quotaCopy.exhaustedTitle("study", 4)).toBe(
      "You've used all 4 study sessions",
    );
    expect(quotaCopy.exhaustedTitle("study", 1)).toBe(
      "You've used your study session",
    );
  });

  it("never hardcodes the window length", () => {
    expect(quotaCopy.rolling).not.toMatch(/\d/);
  });

  it("announces state changes without the ticking countdown", () => {
    expect(quotaCopy.announceExhausted("practice", 3)).toBe(
      "You've used all 3 practice sessions. Start is unavailable until one frees up.",
    );
    expect(quotaCopy.announceAvailableAgain("study")).toBe(
      "A study session is available again.",
    );
  });
});
