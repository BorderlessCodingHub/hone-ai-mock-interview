import { beforeEach, describe, expect, it, vi } from "vitest";

import type { createReviewItemsGeneratorNode } from "@/infrastructure/ai/langgraph/nodes/review-items-generator-node";
import {
  EXISTING_REVIEW_ITEMS_PROMPT_LIMIT,
  PINNED_REVIEW_ITEMS_PROMPT_LIMIT,
  ReviewItemsGeneratorAdapter,
} from "@/infrastructure/ai/langgraph/review-items-generator-adapter";
import type { ReviewRepository } from "@/modules/interview/repository/review-repository";
import type { ReviewItemRecord } from "@/modules/interview/types/review-item-record";
import type { ReviewItemsGeneratorParams } from "@/modules/interview/protocols/review-items-generator";
import type { StructuredSummary } from "@/modules/resumes/validations/resume-schemas";

const structuredSummary: StructuredSummary = {
  personal_info: { name: "Jane", title: "Engineer", about: "" },
  skills: ["TypeScript"],
  experiences: [],
  projects: [],
  certifications: [],
};

const baseParams: ReviewItemsGeneratorParams = {
  userId: 42,
  sessionId: "550e8400-e29b-41d4-a716-446655440000",
  transcript: "ai: Tell me about yourself.\nhuman: I build APIs.",
  structuredSummary,
  interviewLocale: "en",
  level: "entry",
};

function reviewItem(index: number): ReviewItemRecord {
  return {
    id: `item-${index}`,
    userId: 42,
    sessionId: "old-session",
    topic: `topic ${index}`,
    angle: `angle ${index}`,
    theme: null,
    description: `Description ${index}`,
    priority: "medium",
    status: "active",
    learnedAt: null,
    sourceQuestion: null,
    weakAnswerId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

function toPromptItem(item: ReviewItemRecord) {
  return {
    topic: item.topic,
    angle: item.angle,
    description: item.description,
    priority: item.priority,
  };
}

describe("ReviewItemsGeneratorAdapter", () => {
  let reviewRepository: ReviewRepository;
  let generateItems: ReturnType<typeof createReviewItemsGeneratorNode>;
  let adapter: ReviewItemsGeneratorAdapter;

  beforeEach(() => {
    reviewRepository = {
      listRelevantForGeneration: vi.fn(),
    } as unknown as ReviewRepository;

    generateItems = vi.fn();

    adapter = new ReviewItemsGeneratorAdapter(generateItems, reviewRepository);
  });

  it("asks for the items relevant to the interview, capped, and passes them to the generator", async () => {
    const items = [reviewItem(1), reviewItem(2)];
    vi.mocked(reviewRepository.listRelevantForGeneration).mockResolvedValue(
      items,
    );

    const generated = {
      items: [
        {
          topic: "System design",
          angle: "caching trade-offs",
          description: "Practice trade-offs",
          priority: "high" as const,
        },
      ],
    };
    vi.mocked(generateItems).mockResolvedValue(generated);

    const result = await adapter.generate({
      ...baseParams,
      jobDescription: "Backend engineer, Node.js and Postgres",
    });

    expect(reviewRepository.listRelevantForGeneration).toHaveBeenCalledWith(
      42,
      {
        queries: [
          "Tell me about yourself.",
          "I build APIs.",
          "Backend engineer, Node.js and Postgres",
        ],
        limit: EXISTING_REVIEW_ITEMS_PROMPT_LIMIT,
        pinnedLimit: PINNED_REVIEW_ITEMS_PROMPT_LIMIT,
      },
    );
    expect(EXISTING_REVIEW_ITEMS_PROMPT_LIMIT).toBe(40);
    expect(PINNED_REVIEW_ITEMS_PROMPT_LIMIT).toBeLessThan(
      EXISTING_REVIEW_ITEMS_PROMPT_LIMIT,
    );
    expect(generateItems).toHaveBeenCalledWith(
      {
        transcript: baseParams.transcript,
        structuredSummary: baseParams.structuredSummary,
        interviewLocale: "en",
        level: "entry",
        jobDescription: "Backend engineer, Node.js and Postgres",
        existingItems: items.map(toPromptItem),
      },
      undefined,
    );
    expect(result).toEqual(generated);
  });

  it("passes every item the repository returns, in order, up to the cap", async () => {
    const items = Array.from(
      { length: EXISTING_REVIEW_ITEMS_PROMPT_LIMIT },
      (_, index) => reviewItem(index),
    );
    vi.mocked(reviewRepository.listRelevantForGeneration).mockResolvedValue(
      items,
    );
    vi.mocked(generateItems).mockResolvedValue({ items: [] });

    await adapter.generate(baseParams);

    const input = vi.mocked(generateItems).mock.calls[0]?.[0];
    expect(input?.existingItems).toEqual(items.map(toPromptItem));
  });

  it("passes an empty existingItems list when the user has no review items", async () => {
    vi.mocked(reviewRepository.listRelevantForGeneration).mockResolvedValue(
      [],
    );

    const generated = { items: [] };
    vi.mocked(generateItems).mockResolvedValue(generated);

    const result = await adapter.generate(baseParams);

    expect(generateItems).toHaveBeenCalledWith(
      {
        transcript: baseParams.transcript,
        structuredSummary: baseParams.structuredSummary,
        interviewLocale: "en",
        level: "entry",
        existingItems: [],
      },
      undefined,
    );
    expect(result).toEqual(generated);
  });

  it("forwards callbacks to the generator", async () => {
    vi.mocked(reviewRepository.listRelevantForGeneration).mockResolvedValue(
      [],
    );
    vi.mocked(generateItems).mockResolvedValue({ items: [] });
    const callbacks = [{}] as never;

    await adapter.generate(baseParams, { callbacks });

    expect(vi.mocked(generateItems).mock.calls[0]?.[1]).toEqual({ callbacks });
  });
});
