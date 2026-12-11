"use client";

import { AppCard } from "@/components/app/app-card";
import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import type { InterviewLocale } from "@/types/interview";
import type { ReviewSessionItemReport } from "@/types/review-sessions";

import { formatTopicAngleLabel } from "./lib/format-topic-angle";
import { getReviewItemCoverage } from "./lib/review-item-coverage";
import { ReviewUncoveredTopicCard } from "./review-uncovered-topic-card";
import { ReviewPriorityBadge } from "./review-priority-badge";
import { ReviewTopicRecap } from "./review-topic-recap";

export type ReviewHistoryResultCardProps = {
  item: ReviewSessionItemReport;
  locale: InterviewLocale;
};

function AppliedOutcome({ item }: { item: ReviewSessionItemReport }) {
  const { t } = useAppLocale();

  if (item.confirmedStatus === null) {
    return null;
  }

  if (item.confirmedStatus === "learned") {
    return (
      <p className="inline-flex items-center rounded-full bg-jade-pale px-2.5 py-1 text-[11px] font-semibold text-jade-deep">
        {t.study.transcript.markedLearned}
      </p>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-text-base">
      <span>{t.study.transcript.keptActive}</span>
      {item.confirmedPriority ? (
        <ReviewPriorityBadge priority={item.confirmedPriority} />
      ) : null}
    </div>
  );
}

export function ReviewHistoryResultCard({
  item,
  locale,
}: ReviewHistoryResultCardProps) {
  const hasOutcome = item.confirmedStatus !== null;
  const coverage = getReviewItemCoverage(item);

  if (coverage !== "answered") {
    return (
      <ReviewUncoveredTopicCard
        topic={formatTopicAngleLabel(item.topic, item.angle)}
        coverage={coverage}
      />
    );
  }

  return (
    <AppCard as="li" className="overflow-hidden p-0">
      <div className="space-y-4 p-5">
        <h2 className="font-semibold text-ink-black">
          {formatTopicAngleLabel(item.topic, item.angle)}
        </h2>
        <ReviewTopicRecap
          locale={locale}
          wentWell={item.wentWell}
          workOn={item.workOn}
          evaluationFailed={item.suggestedStatus === null}
        />
      </div>
      {hasOutcome ? (
        <div className="border-t border-border-hairline px-5 py-3">
          <AppliedOutcome item={item} />
        </div>
      ) : null}
    </AppCard>
  );
}
