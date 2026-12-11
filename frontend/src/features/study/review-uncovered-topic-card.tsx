"use client";

import { CircleDashed, SkipForward } from "lucide-react";

import { AppCard } from "@/components/app/app-card";
import { useAppLocale } from "@/features/app-locale/app-locale-provider";

import type { ReviewItemCoverage } from "./lib/review-item-coverage";

/**
 * A topic the session never evaluated (skipped, or not reached before the
 * session ended): read-only, no recap and no apply controls.
 */
export function ReviewUncoveredTopicCard({
  topic,
  coverage,
}: {
  topic: string;
  coverage: Exclude<ReviewItemCoverage, "answered">;
}) {
  const { t } = useAppLocale();
  const Icon = coverage === "skipped" ? SkipForward : CircleDashed;

  return (
    <AppCard
      as="li"
      className="overflow-hidden p-0"
      data-testid="review-uncovered-topic"
      data-coverage={coverage}
    >
      <div className="space-y-2 p-4 sm:p-5">
        <header className="flex flex-wrap items-start justify-between gap-2">
          <h2 className="min-w-0 font-semibold text-ink-black">{topic}</h2>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-(--status-neutral-surface) px-2 py-0.5 text-[11px] font-semibold text-(--status-neutral-foreground)">
            <Icon className="size-3" aria-hidden />
            {t.review.card.coverage[coverage]}
          </span>
        </header>
        <p className="text-xs text-text-base">{t.review.card.notEvaluated}</p>
      </div>
    </AppCard>
  );
}
