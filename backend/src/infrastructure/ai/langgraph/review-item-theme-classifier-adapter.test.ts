import { describe, expect, it, vi } from "vitest";

import { ReviewItemThemeClassifierAdapter } from "./review-item-theme-classifier-adapter";

const items = ["a", "b", "c", "d"].map((id) => ({
  id,
  topic: `topic ${id}`,
  angle: `angle ${id}`,
  description: `description ${id}`,
}));

describe("ReviewItemThemeClassifierAdapter", () => {
  it("keeps only valid themes for known ids, first answer per id", async () => {
    const node = vi.fn().mockResolvedValue({
      items: [
        { id: "a", theme: "caching" },
        { id: "a", theme: "testing" },
        { id: "b", theme: "Made Up Theme" },
        { id: "zzz", theme: "testing" },
        { id: "d", theme: "system-design" },
      ],
    });

    const result = await new ReviewItemThemeClassifierAdapter(node).classify(
      items,
    );

    expect(node).toHaveBeenCalledWith(items, [expect.any(Object)]);
    expect([...result.themes]).toEqual([
      ["a", "caching"],
      ["d", "system-design"],
    ]);
    expect(result.themes.has("b")).toBe(false);
    expect(result.themes.has("c")).toBe(false);
  });

  it("skips the call for an empty batch", async () => {
    const node = vi.fn();

    const result = await new ReviewItemThemeClassifierAdapter(node).classify(
      [],
    );

    expect(node).not.toHaveBeenCalled();
    expect(result.themes.size).toBe(0);
  });

  it("rejects when the call fails", async () => {
    const node = vi.fn().mockRejectedValue(new Error("timeout"));

    await expect(
      new ReviewItemThemeClassifierAdapter(node).classify(items),
    ).rejects.toThrow("timeout");
  });
});
