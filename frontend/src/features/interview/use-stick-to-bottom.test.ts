import { describe, expect, it } from "vitest";

import {
  distanceFromBottom,
  nextAtBottom,
  scrollsItself,
  STICK_TO_BOTTOM_PX,
} from "./use-stick-to-bottom";

describe("scrollsItself", () => {
  it("is true for a list that scrolls its own messages", () => {
    expect(scrollsItself("auto")).toBe(true);
    expect(scrollsItself("scroll")).toBe(true);
  });

  it("is false when the list grows and the document scrolls (doc-scroll)", () => {
    expect(scrollsItself("visible")).toBe(false);
    expect(scrollsItself("clip")).toBe(false);
  });

  it("is false for a clipped list (the expanded editor hides it)", () => {
    expect(scrollsItself("hidden")).toBe(false);
  });
});

describe("distanceFromBottom", () => {
  it("is what is left below the visible area", () => {
    expect(
      distanceFromBottom({ scrollTop: 100, scrollHeight: 1000, clientHeight: 800 }),
    ).toBe(100);
  });

  it("is 0 at the end", () => {
    expect(
      distanceFromBottom({ scrollTop: 200, scrollHeight: 1000, clientHeight: 800 }),
    ).toBe(0);
  });
});

describe("nextAtBottom", () => {
  const base = { atBottom: true, scrolledUp: false, byReader: false };

  it("re-attaches whenever the reader reaches the end", () => {
    expect(
      nextAtBottom({ ...base, atBottom: false, distance: STICK_TO_BOTTOM_PX }),
    ).toBe(true);
  });

  it("lets go when the reader scrolls up", () => {
    expect(
      nextAtBottom({ ...base, distance: 400, scrolledUp: true, byReader: true }),
    ).toBe(false);
  });

  it("holds on when the page shifts up by itself (composer shrinking after Send)", () => {
    expect(
      nextAtBottom({ ...base, distance: 120, scrolledUp: true, byReader: false }),
    ).toBe(true);
  });

  it("holds on while gliding down to a new message", () => {
    expect(nextAtBottom({ ...base, distance: 300, byReader: true })).toBe(true);
  });

  it("stays detached while the reader reads older messages", () => {
    expect(
      nextAtBottom({ ...base, atBottom: false, distance: 600, byReader: true }),
    ).toBe(false);
  });
});
