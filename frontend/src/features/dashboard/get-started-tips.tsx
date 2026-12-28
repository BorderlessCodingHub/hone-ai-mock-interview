"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import type { GuideMessages } from "@/features/app-locale/messages/en/guide";
import {
  criterionHref,
  HOW_TO_DO_WELL_PATH,
  type Criterion,
} from "@/features/guide/criteria";

/** Each tip opens the guide at the criterion it improves. */
const TIPS: {
  key: keyof GuideMessages["tips"]["items"];
  criterion: Criterion;
}[] = [
  { key: "answerFirst", criterion: "answersTheQuestion" },
  { key: "evidence", criterion: "evidenceAndImpact" },
  { key: "tradeOffs", criterion: "tradeOffs" },
  { key: "unknown", criterion: "technicalDepth" },
  { key: "star", criterion: "structureAndClarity" },
];

/**
 * "Get started": five one-line habits for the first interviews. A swipeable
 * row up to `xl`, then a compact grid, always below the next step.
 */
export function GetStartedTips() {
  const { t } = useAppLocale();
  const copy = t.guide.tips;

  return (
    <section
      aria-labelledby="dashboard-tips-title"
      data-testid="dashboard-get-started"
      className="space-y-3"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
        <div>
          <p className="landing-tag mb-1 text-text-base!">{copy.eyebrow}</p>
          <h2
            id="dashboard-tips-title"
            className="instrument-serif text-2xl leading-tight text-ink-black"
          >
            {copy.title}
          </h2>
        </div>
        <Link
          href={HOW_TO_DO_WELL_PATH}
          className="manrope flex min-h-11 items-center gap-1.5 text-sm font-medium text-jade-deep underline-offset-4 transition-colors hover:text-ink-black hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade-deep motion-reduce:transition-none"
        >
          {copy.seeGuide}
          <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
        </Link>
      </div>
      {/* Bleeds to the screen edge on phones so the next card peeks in. */}
      <ol
        aria-label={copy.listLabel}
        className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-1 [scrollbar-width:none] sm:-mx-6 sm:scroll-px-6 sm:px-6 md:-mx-10 md:scroll-px-10 md:px-10 xl:mx-0 xl:grid xl:grid-cols-5 xl:overflow-visible xl:px-0 xl:pb-0"
      >
        {TIPS.map(({ key, criterion }, index) => (
          <li
            key={key}
            className="w-[72%] max-w-64 shrink-0 snap-start xl:w-auto xl:max-w-none"
          >
            <Link
              href={criterionHref(criterion)}
              className="landing-mist-card manrope group flex h-full flex-col gap-2 p-4! transition-colors hover:bg-jade-pale focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade-deep motion-reduce:transition-none"
            >
              <span className="flex items-start gap-2.5">
                <span
                  aria-hidden="true"
                  className="flex size-6 shrink-0 items-center justify-center rounded-full bg-paper-white text-xs font-semibold text-jade-deep"
                >
                  {index + 1}
                </span>
                <span className="text-sm leading-snug font-medium text-ink-black">
                  {copy.items[key]}
                </span>
              </span>
              <span className="mt-auto flex items-center gap-1 pl-8.5 text-xs text-jade-deep">
                {t.guide.criteria[criterion].name}
                <ArrowRight
                  aria-hidden="true"
                  className="h-3 w-3 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
                />
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
