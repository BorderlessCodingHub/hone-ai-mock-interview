import { describe, expect, it, vi } from "vitest";

import { ContentTranslatorAdapter } from "./content-translator-adapter";

describe("ContentTranslatorAdapter", () => {
  it("maps translations by segment id and drops unknown ids", async () => {
    const node = vi.fn(async () => ({
      translations: [
        { id: "1", text: "limitação de taxa" },
        { id: "99", text: "intruso" },
      ],
    }));
    const adapter = new ContentTranslatorAdapter(node);

    const result = await adapter.translate(
      [
        { id: "1", kind: "label", text: "rate limiting" },
        { id: "2", kind: "text", text: "Explain it." },
      ],
      "pt",
    );

    expect([...result]).toEqual([["1", "limitação de taxa"]]);
    expect(node).toHaveBeenCalledWith(expect.any(Array), "pt");
  });

  it("does not call the model for an empty batch", async () => {
    const node = vi.fn();
    const adapter = new ContentTranslatorAdapter(node);

    expect((await adapter.translate([], "pt")).size).toBe(0);
    expect(node).not.toHaveBeenCalled();
  });
});
