"use client";

import Link from "next/link";
import { ArrowRight, ChevronDown, Compass } from "lucide-react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { cn } from "@/lib/utils";
import type { InterviewLevel } from "@/types/interview";

import { LEVEL_ANCHORS, LEVEL_ORDER, levelHref } from "./levels";

function Bullets({
  bullets,
  className,
}: {
  bullets: string[];
  className?: string;
}) {
  return (
    <ul className={cn("space-y-1", className)}>
      {bullets.map((bullet) => (
        <li key={bullet} className="flex gap-2">
          <span
            aria-hidden="true"
            className="mt-[0.45rem] size-1.5 shrink-0 rounded-full bg-jade"
          />
          <span>{bullet}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * "What the interviewer expects from you" for the level picked on practice
 * setup. The sentence is always visible; on phones the bullets fold into a
 * disclosure so the start button stays close.
 */
export function LevelExpectationCard({
  level,
  className,
}: {
  level: InterviewLevel;
  className?: string;
}) {
  const { t } = useAppLocale();
  const copy = t.guide.levels;
  const item = copy.items[level];

  return (
    <section
      aria-label={copy.title}
      aria-live="polite"
      data-testid="level-expectation"
      data-level={level}
      className={cn(
        "manrope rounded-2xl border border-border-hairline bg-fog-white px-3.5 py-3 text-xs leading-relaxed text-text-base",
        className,
      )}
    >
      <p className="mb-1 flex items-center gap-1.5 font-semibold text-ink-black">
        <Compass
          aria-hidden="true"
          className="h-3.5 w-3.5 shrink-0 text-jade-deep"
          strokeWidth={1.8}
        />
        {copy.title}
      </p>
      <p className="text-ink-black">{item.sentence}</p>
      <Bullets
        bullets={Object.values(item.bullets)}
        className="mt-2 hidden md:block"
      />
      <details className="group mt-1.5 md:hidden">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 font-medium text-jade-deep focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade-deep [&::-webkit-details-marker]:hidden">
          {copy.showMore}
          <ChevronDown
            aria-hidden="true"
            className="h-3.5 w-3.5 transition-transform group-open:rotate-180 motion-reduce:transition-none"
          />
        </summary>
        <Bullets bullets={Object.values(item.bullets)} className="pb-1" />
      </details>
    </section>
  );
}

// Clears the phone's sticky top bar when a level is opened by its anchor.
const anchorOffset = "scroll-mt-[calc(var(--app-sticky-top,0px)+1rem)]";

/** "What changes by level": one card per level on the guide page. */
export function LevelGuideSection() {
  const { t } = useAppLocale();
  const copy = t.guide.levels;

  return (
    <section aria-labelledby="guide-levels-title" className="space-y-4">
      <div>
        <h2
          id="guide-levels-title"
          className="instrument-serif text-2xl leading-tight text-ink-black sm:text-3xl"
        >
          {copy.sectionTitle}
        </h2>
        <p className="manrope mt-1 max-w-[62ch] text-sm leading-relaxed text-text-base">
          {copy.sectionIntro}
        </p>
      </div>
      <ul className="grid gap-3 md:grid-cols-3">
        {LEVEL_ORDER.map((level) => {
          const item = copy.items[level];
          return (
            <li
              key={level}
              id={LEVEL_ANCHORS[level]}
              data-testid={`guide-level-${level}`}
              className={cn(
                "landing-mist-card manrope flex min-w-0 flex-col gap-3 p-4! sm:p-5!",
                anchorOffset,
              )}
            >
              <h3 className="instrument-serif text-xl leading-tight text-ink-black">
                {t.dashboard.levels[level]}
              </h3>
              <p className="text-sm leading-relaxed font-medium text-ink-black">
                {item.sentence}
              </p>
              <Bullets
                bullets={Object.values(item.bullets)}
                className="text-sm leading-relaxed text-text-base"
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** One line on the dashboard: the expectation for the latest level. */
export function LevelExpectationLine({ level }: { level: InterviewLevel }) {
  const { t } = useAppLocale();
  const copy = t.guide.levels;

  return (
    <p
      data-testid="dashboard-level-expectation"
      className="manrope max-w-[62ch] text-sm leading-relaxed text-text-base"
    >
      <span className="font-semibold text-ink-black">
        {copy.dashboardPrefix(t.dashboard.levels[level])}
      </span>{" "}
      {copy.items[level].sentence}{" "}
      <Link
        href={levelHref(level)}
        className="inline-flex items-center gap-1 font-medium whitespace-nowrap text-jade-deep underline-offset-4 hover:text-ink-black hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade-deep"
      >
        {copy.seeAll}
        <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
      </Link>
    </p>
  );
}
