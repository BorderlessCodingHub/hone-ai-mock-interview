"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChevronRight,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { formatDate, formatNumber } from "@/features/app-locale/lib/format";
import { trackEvent } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import type { DashboardEvolution } from "@/types/evolution";
import type { TopicOutcome } from "@/types/interview";

import {
  MIN_SCORED_FOR_LINE,
  SCORE_BANDS,
  learnedPercent,
  markCelebrationSeen,
  pickCelebration,
  readSeenCelebrations,
  summarizeTrend,
  type Celebration,
} from "../lib/evolution";
import type { PracticeRhythm } from "../lib/practice-rhythm";
import { LineChart } from "./line-chart";
import { MiniBars } from "./mini-bars";
import { WeeklyGoalCard } from "./weekly-goal-card";

const cardClass = "landing-mist-card flex min-w-0 flex-col gap-4 p-5! sm:p-6!";

const BAND_FILL = {
  // Neutral status surface: a visible warm gray in light, a soft veil in dark.
  developing: "fill-(--status-neutral-surface)",
  good: "fill-jade-pale",
  ready: "fill-jade-mist",
} as const;

const BAND_SWATCH = {
  developing: "bg-(--status-neutral-surface)",
  good: "bg-jade-pale",
  ready: "bg-jade-mist",
} as const;

const OUTCOME_CHIP: Record<TopicOutcome, string> = {
  covered: "bg-jade-deep text-paper-white",
  partial: "bg-jade-mist text-jade-deep",
  missed: "border border-border-hairline bg-paper-white text-text-base",
  skipped: "border border-border-hairline bg-paper-white text-text-base",
};

function CardTitle({ children }: { children: ReactNode }) {
  return (
    <h3 className="manrope text-sm font-semibold text-ink-black">{children}</h3>
  );
}

/**
 * "Your evolution": the score line, the weekly goal and streak, interviews
 * by month and level, the study funnel, flashcards, themes and mastered
 * topics. Shows the trend, never a single drop.
 */
export function EvolutionSection({
  evolution,
  rhythm,
  dueFlashcards,
}: {
  evolution: DashboardEvolution;
  rhythm: PracticeRhythm;
  /** Null when the flashcards could not be loaded. */
  dueFlashcards: number | null;
}) {
  const { t } = useAppLocale();
  const copy = t.dashboard.evolution;
  const hasLine = evolution.scores.scoredCount >= MIN_SCORED_FOR_LINE;
  const trend =
    hasLine && evolution.scores.trend
      ? summarizeTrend(evolution.scores.trend)
      : null;

  const viewed = useRef(false);
  useEffect(() => {
    if (viewed.current) return;
    viewed.current = true;
    trackEvent({
      name: "evolution_viewed",
      properties: {
        scored_interviews: evolution.scores.scoredCount,
        trend: trend?.kind ?? "none",
        has_weekly_goal: evolution.weeklyGoal !== null,
        mastered_topics: evolution.topics.mastered,
      },
    });
  }, [evolution, trend]);

  return (
    <section
      aria-labelledby="dashboard-evolution-title"
      data-testid="dashboard-evolution"
      className="space-y-4"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="landing-tag mb-1 text-text-base!">{copy.eyebrow}</p>
          <h2
            id="dashboard-evolution-title"
            className="instrument-serif text-2xl leading-tight text-ink-black"
          >
            {copy.title}
          </h2>
        </div>
        <CelebrationPill evolution={evolution} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <ScoreCard
          evolution={evolution}
          trend={trend}
          className="lg:col-span-2"
        />
        <WeeklyGoalCard
          goal={evolution.weeklyGoal}
          thisWeek={evolution.interviews.thisWeek}
          streakDays={rhythm.streakDays}
          practicedToday={rhythm.practicedToday}
        />
        <InterviewsCard evolution={evolution} />
        <StudyFunnelCard evolution={evolution} />
        <FlashcardsCard evolution={evolution} dueFlashcards={dueFlashcards} />
        <ThemesCard evolution={evolution} className="lg:col-span-2" />
        <MasteredCard evolution={evolution} />
      </div>
    </section>
  );
}

function CelebrationPill({ evolution }: { evolution: DashboardEvolution }) {
  const { t } = useAppLocale();
  const copy = t.dashboard.evolution.celebration;
  const reduceMotion = useReducedMotion();
  // Picked once on mount (the section only renders on the client, after
  // the data loads): the pill stays for this visit, never the next one.
  const [picked] = useState<Celebration | null>(() =>
    pickCelebration(evolution, readSeenCelebrations()),
  );
  const [dismissed, setDismissed] = useState(false);
  const celebration = dismissed ? null : picked;

  useEffect(() => {
    if (!picked) return;
    markCelebrationSeen(picked.key);
    trackEvent({
      name: "evolution_celebration_shown",
      properties: {
        kind: picked.kind,
        value: picked.kind === "record" ? picked.score : picked.milestone,
      },
    });
  }, [picked]);

  return (
    <AnimatePresence>
      {celebration && (
        <motion.div
          role="status"
          data-testid="evolution-celebration"
          initial={reduceMotion ? false : { opacity: 0, scale: 0.9, y: 6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95 }}
          transition={{ type: "spring", stiffness: 320, damping: 22 }}
          className="manrope inline-flex items-center gap-1.5 rounded-full bg-jade-deep py-1 pr-1 pl-3 text-sm font-medium text-paper-white"
        >
          <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
          {celebration.kind === "record"
            ? copy.record(celebration.score)
            : copy.mastered(celebration.milestone)}
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label={copy.dismiss}
            className="flex size-8 items-center justify-center rounded-full hover:bg-paper-white/15 focus-visible:outline-2 focus-visible:outline-paper-white"
          >
            <X aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function ScoreCard({
  evolution,
  trend,
  className,
}: {
  evolution: DashboardEvolution;
  trend: ReturnType<typeof summarizeTrend> | null;
  className?: string;
}) {
  const { t, locale } = useAppLocale();
  const copy = t.dashboard.evolution;
  const bands = t.feedback.detail.score.bands;
  const points = evolution.scores.points;
  const hasLine = evolution.scores.scoredCount >= MIN_SCORED_FOR_LINE;
  const shortDate = (iso: string) =>
    formatDate(locale, iso, { day: "numeric", month: "short" });
  const compared = evolution.scores.trend?.level ?? null;

  return (
    <article className={cn(cardClass, className)} data-testid="evolution-score">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <CardTitle>{copy.score.title}</CardTitle>
        {hasLine && (
          <span className="manrope text-xs text-text-base">
            {compared
              ? copy.score.sameLevel(t.dashboard.levels[compared])
              : copy.score.allLevels}
          </span>
        )}
      </div>

      {!hasLine ? (
        <div
          className="flex flex-1 flex-col items-start justify-center gap-3 rounded-2xl bg-paper-white/70 p-5"
          data-testid="evolution-score-empty"
        >
          <TrendingUp aria-hidden="true" className="h-5 w-5 text-jade-deep" />
          <p className="manrope text-base font-semibold text-ink-black">
            {copy.empty.title}
          </p>
          <p className="manrope max-w-[52ch] text-sm leading-relaxed text-text-base">
            {copy.empty.description}
          </p>
          <Link
            href="/practice"
            className="manrope inline-flex min-h-11 items-center gap-2 rounded-full border border-jade-deep bg-jade-deep px-5 text-sm font-medium text-paper-white transition-colors hover:border-ink-black hover:bg-ink-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade-deep"
          >
            {copy.empty.action}
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <>
          {trend && (
            <div className="manrope space-y-0.5">
              <p
                className="text-xl font-semibold leading-snug text-ink-black"
                data-testid="evolution-trend"
              >
                {trend.kind === "up"
                  ? copy.score.trendUp(trend.from, trend.to, trend.count)
                  : copy.score.trendSteady(trend.average, trend.count)}
              </p>
              {evolution.scores.best !== null && (
                <p className="text-xs text-text-base">
                  {copy.score.best(evolution.scores.best)}
                </p>
              )}
            </div>
          )}
          <LineChart
            testId="evolution-score-chart"
            ariaLabel={copy.score.chartLabel}
            yMax={100}
            height={180}
            bands={SCORE_BANDS.map((band) => ({
              from: band.from,
              to: band.to,
              label: bands[band.band],
              fillClass: BAND_FILL[band.band],
              swatchClass: BAND_SWATCH[band.band],
            }))}
            series={[
              {
                key: "score",
                label: copy.score.title,
                values: points.map((point) => point.score),
                strokeClass: "stroke-jade-deep",
                fillClass: "fill-jade-deep",
              },
            ]}
            xLabels={points.map((point) => shortDate(point.createdAt))}
            describe={(index) => {
              const point = points[index]!;
              return `${copy.score.point(shortDate(point.createdAt), point.score, bands[point.band])} · ${t.dashboard.levels[point.level]}`;
            }}
          />
          <table className="sr-only">
            <caption>{copy.score.tableCaption}</caption>
            <thead>
              <tr>
                <th scope="col">{copy.score.date}</th>
                <th scope="col">{copy.score.level}</th>
                <th scope="col">{copy.score.scoreColumn}</th>
              </tr>
            </thead>
            <tbody>
              {points.map((point) => (
                <tr key={point.sessionId}>
                  <td>{shortDate(point.createdAt)}</td>
                  <td>{t.dashboard.levels[point.level]}</td>
                  <td>{`${point.score} (${bands[point.band]})`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </article>
  );
}

function InterviewsCard({ evolution }: { evolution: DashboardEvolution }) {
  const { t, locale } = useAppLocale();
  const copy = t.dashboard.evolution.interviews;
  const months = evolution.interviews.months;
  const total = months.reduce((sum, month) => sum + month.count, 0);
  const monthLabel = (month: string) =>
    formatDate(locale, `${month}-15T12:00:00Z`, {
      month: "short",
      timeZone: "UTC",
    });
  const levels = evolution.interviews.levels;

  return (
    <article className={cardClass} data-testid="evolution-interviews">
      <div className="space-y-0.5">
        <CardTitle>{copy.title}</CardTitle>
        <p className="manrope text-xs text-text-base">{copy.total(total)}</p>
      </div>
      <MiniBars
        testId="evolution-months-chart"
        ariaLabel={copy.chartLabel}
        bars={months.map((month, index) => ({
          key: month.month,
          label: monthLabel(month.month),
          description: copy.monthOf(monthLabel(month.month), month.count),
          value: month.count,
          isCurrent: index === months.length - 1,
        }))}
      />
      {levels.length > 0 && (
        <div className="space-y-1.5">
          <p className="manrope text-xs font-medium text-text-base">
            {copy.levels}
          </p>
          <ol className="manrope flex flex-wrap items-center gap-1 text-xs">
            {levels.map((level, index) => (
              <li key={level.level} className="flex items-center gap-1">
                {index > 0 && (
                  <ChevronRight
                    aria-hidden="true"
                    className="h-3.5 w-3.5 text-text-base"
                  />
                )}
                <span className="rounded-full bg-paper-white px-2.5 py-1 text-text-base">
                  <span className="font-semibold text-ink-black">
                    {t.dashboard.levels[level.level]}
                  </span>{" "}
                  · {copy.levelCount(level.count)}
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </article>
  );
}

function StudyFunnelCard({ evolution }: { evolution: DashboardEvolution }) {
  const { t, locale } = useAppLocale();
  const copy = t.dashboard.evolution.study;
  const funnel = evolution.reviewItems;
  const weeks = funnel.weeks;
  const weekDate = (start: string) =>
    formatDate(locale, `${start}T12:00:00Z`, {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  const stages = [
    {
      key: "generated",
      value: funnel.generated,
      label: copy.generated(funnel.generated),
      bar: "bg-jade-light",
    },
    {
      key: "reviewed",
      value: funnel.reviewed,
      label: copy.reviewed(funnel.reviewed),
      bar: "bg-jade",
    },
    {
      key: "learned",
      value: funnel.learned,
      label: copy.learned(funnel.learned),
      bar: "bg-jade-deep",
    },
  ];

  return (
    <article className={cardClass} data-testid="evolution-study">
      <CardTitle>{copy.title}</CardTitle>
      {funnel.generated === 0 ? (
        <p className="manrope text-sm leading-relaxed text-text-base">
          {copy.empty}
        </p>
      ) : (
        <>
          <p
            className="manrope text-sm font-medium text-ink-black"
            data-testid="evolution-funnel"
          >
            {stages.map((stage) => stage.label).join(" · ")}
          </p>
          <ul className="space-y-1.5" aria-hidden="true">
            {stages.map((stage) => (
              <li
                key={stage.key}
                className="h-2 w-full rounded-full bg-paper-white"
              >
                <div
                  className={cn(
                    "h-full rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none",
                    stage.bar,
                  )}
                  style={{
                    width: `${Math.max(stage.value > 0 ? 3 : 0, (stage.value / funnel.generated) * 100)}%`,
                  }}
                />
              </li>
            ))}
          </ul>
          <p className="manrope text-xs text-text-base">
            {copy.conversion(learnedPercent(funnel))}
          </p>
          <LineChart
            testId="evolution-study-chart"
            ariaLabel={copy.chartLabel}
            yMax={Math.max(1, ...weeks.map((week) => week.generated))}
            height={120}
            endLabels
            series={[
              {
                key: "generated",
                label: copy.series.generated,
                values: weeks.map((w) => w.generated),
                strokeClass: "stroke-jade-light",
                fillClass: "fill-jade-light",
              },
              {
                key: "reviewed",
                label: copy.series.reviewed,
                values: weeks.map((w) => w.reviewed),
                strokeClass: "stroke-jade",
                fillClass: "fill-jade",
              },
              {
                key: "learned",
                label: copy.series.learned,
                values: weeks.map((w) => w.learned),
                strokeClass: "stroke-jade-deep",
                fillClass: "fill-jade-deep",
              },
            ]}
            xLabels={weeks.map((week) => weekDate(week.start))}
            describe={(index) => {
              const week = weeks[index]!;
              return copy.weekOf(
                weekDate(week.start),
                week.generated,
                week.reviewed,
                week.learned,
              );
            }}
          />
          <table className="sr-only">
            <caption>{copy.chartLabel}</caption>
            <tbody>
              {weeks.map((week) => (
                <tr key={week.start}>
                  <td>
                    {copy.weekOf(
                      weekDate(week.start),
                      week.generated,
                      week.reviewed,
                      week.learned,
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </article>
  );
}

function FlashcardsCard({
  evolution,
  dueFlashcards,
}: {
  evolution: DashboardEvolution;
  dueFlashcards: number | null;
}) {
  const { t, locale } = useAppLocale();
  const copy = t.dashboard.evolution.flashcards;
  const weeks = evolution.flashcards.weeks;
  const weekDate = (start: string) =>
    formatDate(locale, `${start}T12:00:00Z`, {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });

  return (
    <article className={cardClass} data-testid="evolution-flashcards">
      <div className="space-y-0.5">
        <CardTitle>{copy.title}</CardTitle>
        <p className="manrope text-xs text-text-base">
          {copy.inRotation(evolution.flashcards.cardsInRotation)}
        </p>
      </div>
      {dueFlashcards !== null && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p
            className="manrope text-base font-medium text-ink-black"
            data-testid="evolution-flashcards-due"
          >
            {copy.due(dueFlashcards)}
          </p>
          {dueFlashcards > 0 && (
            <Link
              href="/study/flashcards?from=dashboard"
              className="manrope flex min-h-11 items-center gap-1.5 text-sm font-medium text-jade-deep underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-jade-deep"
            >
              {copy.review}
              <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      )}
      {evolution.flashcards.cardsInRotation === 0 ? (
        <p className="manrope text-sm leading-relaxed text-text-base">
          {copy.empty}
        </p>
      ) : (
        <MiniBars
          testId="evolution-flashcards-chart"
          ariaLabel={copy.chartLabel}
          bars={weeks.map((week, index) => ({
            key: week.start,
            label:
              index === weeks.length - 1
                ? t.dashboard.evolution.thisWeek
                : weekDate(week.start),
            description: copy.weekOf(weekDate(week.start), week.count),
            value: week.count,
            isCurrent: index === weeks.length - 1,
          }))}
        />
      )}
    </article>
  );
}

function ThemesCard({
  evolution,
  className,
}: {
  evolution: DashboardEvolution;
  className?: string;
}) {
  const { t } = useAppLocale();
  const copy = t.dashboard.evolution.themes;
  const themeLabel = (theme: string) => t.study.themes[theme] ?? theme;

  return (
    <article
      className={cn(cardClass, className)}
      data-testid="evolution-themes"
    >
      <div className="space-y-0.5">
        <CardTitle>{copy.title}</CardTitle>
        <p className="manrope text-xs text-text-base">{copy.description}</p>
      </div>
      {evolution.themes.length === 0 ? (
        <p className="manrope text-sm leading-relaxed text-text-base">
          {copy.empty}
        </p>
      ) : (
        <ul className="divide-y divide-border-hairline">
          {evolution.themes.map((theme) => (
            <li
              key={theme.theme}
              aria-label={copy.comparison(
                themeLabel(theme.theme),
                copy.outcome[theme.first],
                copy.outcome[theme.latest],
              )}
              className="manrope flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 py-2.5 first:pt-0 last:pb-0"
            >
              <span className="min-w-0 text-sm font-medium text-ink-black">
                {themeLabel(theme.theme)}
              </span>
              <span
                aria-hidden="true"
                className="flex items-center gap-1.5 text-xs"
              >
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5",
                    OUTCOME_CHIP[theme.first],
                  )}
                >
                  {copy.outcome[theme.first]}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-text-base" />
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 font-semibold",
                    OUTCOME_CHIP[theme.latest],
                  )}
                >
                  {copy.outcome[theme.latest]}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

function MasteredCard({ evolution }: { evolution: DashboardEvolution }) {
  const { t, locale } = useAppLocale();
  const copy = t.dashboard.evolution.topics;

  return (
    <article className={cardClass} data-testid="evolution-mastered">
      <CardTitle>{copy.title}</CardTitle>
      <p
        className="manrope text-5xl font-medium leading-none tabular-nums text-ink-black"
        data-testid="evolution-mastered-count"
      >
        {formatNumber(locale, evolution.topics.mastered)}
      </p>
      <p className="manrope text-sm leading-relaxed text-text-base">
        {copy.description}
      </p>
      {evolution.topics.inProgress > 0 && (
        <p className="manrope mt-auto text-xs font-medium text-jade-deep">
          {copy.inProgress(evolution.topics.inProgress)}
        </p>
      )}
    </article>
  );
}
