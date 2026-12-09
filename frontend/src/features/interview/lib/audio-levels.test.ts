import { describe, expect, it } from "vitest";

import { levelsFromFrequencyData } from "./audio-levels";

describe("levelsFromFrequencyData", () => {
  it("returns the floor for silence", () => {
    expect(levelsFromFrequencyData(new Uint8Array(128), 5)).toEqual([
      0.2, 0.2, 0.2, 0.2, 0.2,
    ]);
  });

  it("returns 1 for full-scale input", () => {
    expect(levelsFromFrequencyData(new Uint8Array(128).fill(255), 4)).toEqual(
      [1, 1, 1, 1],
    );
  });

  it("averages equal bands of the lower half of the spectrum", () => {
    const data = new Uint8Array(8);
    data.set([255, 255, 0, 0, 200, 200, 200, 200]);
    // Lower half = bins 0-3; two bars of two bins each. Upper half ignored.
    expect(levelsFromFrequencyData(data, 2, 0)).toEqual([1, 0]);
  });

  it("keeps levels within [floor, 1]", () => {
    const data = Uint8Array.from({ length: 64 }, (_, i) => (i * 37) % 256);
    for (const level of levelsFromFrequencyData(data, 7, 0.3)) {
      expect(level).toBeGreaterThanOrEqual(0.3);
      expect(level).toBeLessThanOrEqual(1);
    }
  });

  it("handles fewer bins than bars and no bars", () => {
    expect(levelsFromFrequencyData([255, 0], 3, 0)).toHaveLength(3);
    expect(levelsFromFrequencyData([255], 0)).toEqual([]);
  });
});
