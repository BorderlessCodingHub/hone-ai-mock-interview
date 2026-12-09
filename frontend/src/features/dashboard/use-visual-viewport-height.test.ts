import { describe, expect, it } from "vitest";

import { isKeyboardOpen } from "./use-visual-viewport-height";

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
