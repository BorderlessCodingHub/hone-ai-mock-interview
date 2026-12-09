import { describe, expect, it } from "vitest";

import {
  isKeyboardOpen,
  visibleAreaTop,
} from "./use-visual-viewport-height";

describe("visibleAreaTop", () => {
  it("is the visual viewport's offset when the page is not scrolled", () => {
    expect(visibleAreaTop({ offsetTop: 120, pageTop: 120 }, 0)).toBe(120);
  });

  it("includes the layout viewport's scroll (iOS revealing the caret)", () => {
    expect(visibleAreaTop({ offsetTop: 0, pageTop: 40 }, 40)).toBe(40);
  });

  it("falls back to offsetTop plus scrollY without pageTop", () => {
    expect(visibleAreaTop({ offsetTop: 10 }, 30)).toBe(40);
  });

  it("never goes negative (rubber-band overscroll)", () => {
    expect(visibleAreaTop({ offsetTop: 0, pageTop: -12 }, -12)).toBe(0);
  });
});

describe("isKeyboardOpen", () => {
  const base = { innerHeight: 844, clientHeight: 844, scale: 1 };

  it("is open when the visual viewport is much shorter (iOS)", () => {
    expect(isKeyboardOpen({ ...base, viewportHeight: 508 })).toBe(true);
  });

  it("ignores toolbars collapsing", () => {
    expect(isKeyboardOpen({ ...base, viewportHeight: 760 })).toBe(false);
  });

  it("still detects a keyboard when innerHeight follows it", () => {
    expect(
      isKeyboardOpen({ ...base, innerHeight: 508, viewportHeight: 508 }),
    ).toBe(true);
  });

  it("reads as closed when the layout viewport resizes (Android)", () => {
    expect(
      isKeyboardOpen({
        innerHeight: 585,
        clientHeight: 585,
        viewportHeight: 585,
        scale: 1,
      }),
    ).toBe(false);
  });

  it("ignores pinch-zoom", () => {
    expect(isKeyboardOpen({ ...base, viewportHeight: 400, scale: 2 })).toBe(
      false,
    );
  });
});
