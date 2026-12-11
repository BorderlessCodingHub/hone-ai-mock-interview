import { describe, expect, it } from "vitest";

import type { ReviewSessionItemReport } from "@/types/review-sessions";

import {
  ApplyPayloadValidationError,
  buildApplyPayload,
} from "./build-apply-payload";
import { deriveReviewResultsSummary } from "./derive-review-results-summary";
import { initReportCardState } from "./report-card-state";
import {
  getReviewItemCoverage,
  isApplicableReviewItem,
} from "./review-item-coverage";

function item(
  id: string,
  patch: Partial<ReviewSessionItemReport> = {},
): ReviewSessionItemReport {
  return {
    id,
    reviewItemId: `r-${id}`,
    topic: "system design",
    angle: "sharding",
    currentPriority: "medium",
    suggestedStatus: "active",
    suggestedPriority: "high",
    confirmedStatus: null,
    confirmedPriority: null,
    turns: [],
    wentWell: [],
    workOn: [],
    skipped: false,
    answered: true,
    ...patch,
  };
}

const skipped = item("s", {
  skipped: true,
  answered: false,
  suggestedStatus: null,
  suggestedPriority: null,
});
const unanswered = item("u", {
  answered: false,
  suggestedStatus: null,
  suggestedPriority: null,
});

describe("getReviewItemCoverage", () => {
  it("tells answered, skipped and unanswered topics apart", () => {
    expect(getReviewItemCoverage(item("a"))).toBe("answered");
    expect(getReviewItemCoverage(skipped)).toBe("skipped");
    expect(getReviewItemCoverage(unanswered)).toBe("not_answered");
  });

  it("reads items cached before the fields existed as answered", () => {
    expect(getReviewItemCoverage({})).toBe("answered");
    expect(isApplicableReviewItem({})).toBe(true);
  });

  it("calls a skipped topic skipped even if it had an answer", () => {
    expect(getReviewItemCoverage({ skipped: true, answered: true })).toBe(
      "skipped",
    );
  });
});

describe("initReportCardState", () => {
  it("does not flag a skipped topic as a failed evaluation", () => {
    const card = initReportCardState(skipped);
    expect(card.coverage).toBe("skipped");
    expect(card.evaluationFailed).toBe(false);
  });

  it("still flags an answered topic without a suggestion", () => {
    const card = initReportCardState(
      item("f", { suggestedStatus: null, suggestedPriority: null }),
    );
    expect(card.coverage).toBe("answered");
    expect(card.evaluationFailed).toBe(true);
  });
});

describe("buildApplyPayload", () => {
  it("sends only the answered, non-skipped topics", () => {
    const cards = [item("a"), skipped, unanswered, item("b")].map(
      initReportCardState,
    );
    expect(buildApplyPayload(cards)).toEqual({
      items: [
        { reviewSessionItemId: "a", status: "active", priority: "high" },
        { reviewSessionItemId: "b", status: "active", priority: "high" },
      ],
    });
  });

  it("does not validate topics it leaves out", () => {
    const card = { ...initReportCardState(skipped), priority: null };
    expect(buildApplyPayload([card])).toEqual({ items: [] });
  });

  it("still requires a priority on an active answered topic", () => {
    const card = { ...initReportCardState(item("a")), priority: null };
    expect(() => buildApplyPayload([card])).toThrow(
      ApplyPayloadValidationError,
    );
  });
});

describe("deriveReviewResultsSummary", () => {
  it("counts only the topics that were reviewed", () => {
    const summary = deriveReviewResultsSummary(
      [
        item("a", { suggestedStatus: "learned", suggestedPriority: null }),
        skipped,
        unanswered,
      ],
      "suggested",
    );
    expect(summary).toEqual({
      topicCount: 1,
      learnedCount: 1,
      priorityChangeCount: 0,
    });
  });
});
