import { RunnableLambda } from "@langchain/core/runnables";
import { describe, expect, it, vi } from "vitest";

import { ITEMS_SECTION_HEADER } from "@/modules/review-items/prompts/review-item-theme-classifier-prompt";

import { createReviewItemThemeClassifierNode } from "./review-item-theme-classifier-node";

function promptTextOf(input: unknown): string {
  if (
    typeof input === "object" &&
    input !== null &&
    "toChatMessages" in input &&
    typeof input.toChatMessages === "function"
  ) {
    const [message] = input.toChatMessages() as { content: unknown }[];
    return String(message?.content ?? "");
  }
  return "";
}

const items = [
  {
    id: "item-1",
    topic: "caching {braces}",
    angle: "hot keys",
    description: "Practice it",
  },
];

describe("createReviewItemThemeClassifierNode", () => {
  it("sends the rendered prompt and returns the parsed output", async () => {
    const invoke = vi.fn(async (input: unknown) => {
      expect(promptTextOf(input)).toContain(ITEMS_SECTION_HEADER);
      expect(promptTextOf(input)).toContain("caching {braces}");
      return { items: [{ id: "item-1", theme: "caching" }] };
    });
    const node = createReviewItemThemeClassifierNode({
      structuredModel: RunnableLambda.from(invoke),
    });

    const output = await node(items);

    expect(invoke).toHaveBeenCalledTimes(1);
    expect(output).toEqual({ items: [{ id: "item-1", theme: "caching" }] });
  });

  it("rejects output that does not match the schema", async () => {
    const node = createReviewItemThemeClassifierNode({
      structuredModel: RunnableLambda.from(async () => ({ items: "nope" })),
    });

    await expect(node(items)).rejects.toThrow();
  });
});
