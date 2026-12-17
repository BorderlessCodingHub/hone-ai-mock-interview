import { describe, expect, it } from "vitest";

import { MAX_CANVAS_PIXELS, canvasPixelRatio, clampZoom } from "./canvas-size";

describe("canvasPixelRatio", () => {
  it("uses the screen's pixel ratio for a phone-sized page", () => {
    expect(canvasPixelRatio(358, 506, 3)).toBe(3);
    expect(canvasPixelRatio(358, 506, 2)).toBe(2);
  });

  it("caps very dense screens and treats a missing ratio as 1", () => {
    expect(canvasPixelRatio(300, 400, 4)).toBe(3);
    expect(canvasPixelRatio(300, 400, 0)).toBe(1);
  });

  it("stays inside the pixel budget for a zoomed page", () => {
    const ratio = canvasPixelRatio(1074, 1519, 3);
    expect(ratio).toBeLessThan(3);
    expect(1074 * ratio * 1519 * ratio).toBeLessThanOrEqual(
      MAX_CANVAS_PIXELS + 1,
    );
  });
});

describe("clampZoom", () => {
  it("snaps near fit-to-width and caps the maximum", () => {
    expect(clampZoom(0.5)).toBe(1);
    expect(clampZoom(1.05)).toBe(1);
    expect(clampZoom(1.5)).toBe(1.5);
    expect(clampZoom(7)).toBe(3);
    expect(clampZoom(Number.NaN)).toBe(1);
  });
});
