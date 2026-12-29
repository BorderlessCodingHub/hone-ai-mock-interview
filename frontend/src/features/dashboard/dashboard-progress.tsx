"use client";

import Link from "next/link";
import { ArrowRight, Flame } from "lucide-react";

import {
  EmptyStatePreview,
  GhostBars,
  GhostProgress,
} from "@/components/app/empty-state-preview";
import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { formatDate, formatNumber } from "@/features/app-locale/lib/format";
import { cn } from "@/lib/utils";
import type { ReviewPriority } from "@/types/review-items";

import type { PracticeRhythm } from "./lib/practice-rhythm";
import type { StudyProgress } from "./lib/study-progress";

const PRIORITIES: ReviewPriority[] = ["high", "medium", "low"];

const PRIORITY_DOT: Record<ReviewPriority, string> = {
  high: "bg-(--status-critical-foreground)",
  medium: "bg-jade",
  low: "bg-(--status-neutral-foreground)/45",
};

const cardClass = "landing-mist-card flex min-w-0 flex-col gap-4 p-5! sm:p-6!";

/** Study progress and practice rhythm, side by side from `lg`. */
export function DashboardProgress({
  study,
  rhythm,
  hasFinished,
  inProgressTopics = null,
}: {
  /** Null when the learned topics could not be loaded. */
  study: StudyProgress | null;
  rhythm: PracticeRhythm;
  /** Without a finished interview the chart is a labeled sketch. */
  hasFinished: boolean;
  /** Open topics mid-cycle (argument built or practiced); null if unknown. */
  inProgressTopics?: number | null;
}) {
  const { t } = useAppLocale();
  return (
    <section
      aria-label={t.dashboard.progress.ariaLabel}
      className={cn("grid gap-4", study && "lg:grid-cols-2")}
    >
      {study && (
        <StudyProgressCard progress={study} inProgress={inProgressTopics} />
      )}
      <PracticeRhythmCard rhythm={rhythm} hasFinished={hasFinished} />
    </section>
  );
}

function CardHeader({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div>
      <p className="landing-tag mb-1 text-text-base!">{eyebrow}</p>
      <h2 className="instrument-serif text-2xl leading-tight text-ink-black">
        {title}
      </h2>
    </div>
  );
}

export function StudyProgressCard({
  progress,
  inProgress = null,
}: {
  progress: StudyProgress;
  /** Open topics with an argument built or a practice done. */
  inProgress?: number | null;
}) {
  const { t, locale } = useAppLocale();
  const copy = t.dashboard.progress.study;
  const n = (value: number) => formatNumber(locale, value);

  return (
    <article className={cardClass} data-testid="dashboard-study-progress">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <CardHeader eyebrow={copy.eyebrow} title={copy.title} />
        <Link
          href="/study"
          className="manrope flex min-h-11 items-center gap-1.5 text-sm font-medium text-jade-deep underline-offset-4 transition-colors hover:text-ink-black hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade-deep"
        >
          {copy.goToStudy}
          <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
        </Link>
      </div>

      {progress.total === 0 ? (
        <div className="space-y-3" data-testid="dashboard-study-progress-empty">
          <EmptyStatePreview label={t.common.emptyPreview}>
            <GhostProgress />
          </EmptyStatePreview>
          <p className="manrope text-sm leading-relaxed text-text-base">
            {copy.empty}
          </p>
        </div>
      ) : (
        <>
          <div className="space-y-2">
            <div className="manrope flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <p className="text-3xl font-medium leading-none text-ink-black">
                {formatNumber(locale, progress.learnedPercent / 100, {
                  style: "percent",
                })}
              </p>
              {/* The open count always sits beside the learned count. */}
              <p className="text-sm text-text-base">
                <span className="font-medium text-ink-black">
                  {copy.learned(progress.learned)}
                </span>
                <span aria-hidden="true"> · </span>
                <span className="font-medium text-ink-black">
                  {copy.open(progress.open)}
                </span>
                {inProgress !== null && inProgress > 0 && (
                  <>
                    <span aria-hidden="true"> · </span>
                    <span
                      className="font-medium text-jade-deep"
                      title={copy.inProgressHint}
                      data-testid="dashboard-study-in-progress"
                    >
                      {copy.inProgress(inProgress)}
                    </span>
                  </>
                )}
              </p>
            </div>
            <div
              role="progressbar"
              aria-label={copy.percentLabel(progress.learnedPercent)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress.learnedPercent}
              className="h-2.5 w-full overflow-hidden rounded-full bg-paper-white"
            >
              <div
                className="h-full rounded-full bg-jade transition-[width] duration-500 ease-out motion-reduce:transition-none"
                style={{ width: `${progress.learnedPercent}%` }}
              />
            </div>
            <p className="manrope text-xs text-text-base">
              {copy.learnedThisMonth(progress.learnedThisMonth)}
            </p>
          </div>

          {progress.open === 0 ? (
            <p className="manrope text-sm text-jade-deep">{copy.allLearned}</p>
          ) : (
            <div className="space-y-2">
              <p className="manrope text-xs font-medium text-text-base">
                {copy.openByPriority}
              </p>
              <ul className="manrope flex flex-wrap gap-2">
                {PRIORITIES.map((priority) => (
                  <li
                    key={priority}
                    className="inline-flex items-center gap-2 rounded-full bg-paper-white px-3 py-1.5 text-xs text-text-base"
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "h-2 w-2 rounded-full",
                        PRIORITY_DOT[priority],
                      )}
                    />
                    <span>{t.study.priority[priority]}</span>
                    <span className="font-semibold text-ink-black">
                      {n(progress.openByPriority[priority])}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </article>
  );
}

export function PracticeRhythmCard({
  rhythm,
  hasFinished = true,
}: {
  rhythm: PracticeRhythm;
  hasFinished?: boolean;
}) {
  const { t, locale } = useAppLocale();
  const copy = t.dashboard.progress.rhythm;
  const max = Math.max(1, ...rhythm.weeks.map((week) => week.count));
  const weekDate = (start: string) =>
    // Noon UTC keeps the label on the same calendar day in any time zone.
    formatDate(locale, `${start}T12:00:00Z`, {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  const streakHint =
    rhythm.streakDays === 0
      ? copy.startStreak
      : rhythm.practicedToday
        ? copy.practicedToday
        : copy.keepStreak;

  return (
    <article className={cardClass} data-testid="dashboard-practice-rhythm">
      <CardHeader eyebrow={copy.eyebrow} title={copy.title} />

      <div className="flex items-center gap-3">
        <div
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-full",
            rhythm.streakDays > 0 ? "bg-jade-mist" : "bg-paper-white",
          )}
        >
          <Flame
            aria-hidden="true"
            className={cn(
              "h-4 w-4",
              rhythm.streakDays > 0 ? "text-jade-deep" : "text-text-base",
            )}
            strokeWidth={1.8}
          />
        </div>
        <div className="manrope min-w-0">
          <p className="text-base font-medium text-ink-black">
            {rhythm.streakDays > 0
              ? copy.streak(rhythm.streakDays)
              : copy.noStreak}
          </p>
          <p className="text-xs text-text-base">{streakHint}</p>
        </div>
      </div>

      {!hasFinished ? (
        <div
          className="mt-auto space-y-3"
          data-testid="dashboard-practice-rhythm-empty"
        >
          <EmptyStatePreview label={t.common.emptyPreview}>
            <GhostBars />
          </EmptyStatePreview>
          <p className="manrope text-sm leading-relaxed text-text-base">
            {copy.empty}
          </p>
        </div>
      ) : (
        <figure className="mt-auto space-y-2">
          <figcaption className="manrope text-xs text-text-base">
            {copy.finishedInRange(rhythm.finishedInRange)}
          </figcaption>
          <ol
            aria-label={copy.chartLabel}
            className="grid h-28 grid-cols-6 items-end gap-0.5 border-b border-border-hairline"
          >
            {rhythm.weeks.map((week) => {
              const label = copy.weekOf(weekDate(week.start), week.count);
              return (
                <li
                  key={week.start}
                  title={label}
                  aria-label={label}
                  className="flex h-full flex-col items-center justify-end gap-1 px-1"
                >
                  {week.count > 0 && (
                    <span
                      aria-hidden="true"
                      className="manrope text-[11px] font-medium text-ink-black"
                    >
                      {formatNumber(locale, week.count)}
                    </span>
                  )}
                  <span
                    aria-hidden="true"
                    className={cn(
                      "block w-full max-w-10 rounded-t-[4px] transition-[height] duration-500 ease-out motion-reduce:transition-none",
                      week.count === 0
                        ? "h-0.5 bg-border-hairline"
                        : week.isCurrent
                          ? "bg-jade-deep"
                          : "bg-jade",
                    )}
                    style={
                      week.count > 0
                        ? { height: `${(week.count / max) * 80}%` }
                        : undefined
                    }
                  />
                </li>
              );
            })}
          </ol>
          <div
            aria-hidden="true"
            className="manrope grid grid-cols-6 gap-0.5 text-center text-[10px] leading-tight text-text-base"
          >
            {rhythm.weeks.map((week) => (
              <span
                key={week.start}
                className={cn(
                  "min-w-0 break-words",
                  week.isCurrent && "font-semibold text-ink-black",
                )}
              >
                {week.isCurrent ? copy.thisWeek : weekDate(week.start)}
              </span>
            ))}
          </div>
        </figure>
      )}
    </article>
  );
}
