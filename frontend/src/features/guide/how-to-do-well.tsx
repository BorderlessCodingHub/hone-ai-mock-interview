"use client";

import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Lightbulb,
  XCircle,
} from "lucide-react";

import { AppPageHeader } from "@/components/app/app-page-header";
import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import type { GuideMessages } from "@/features/app-locale/messages/en/guide";
import { cn } from "@/lib/utils";

import { CRITERIA, CRITERION_ANCHORS, type Criterion } from "./criteria";
import { LevelGuideSection } from "./level-expectation";

/** Which criterion each part of the annotated answer meets, in order. */
const ANNOTATED_PARTS: {
  key: keyof GuideMessages["annotated"]["parts"];
  criterion: Criterion;
}[] = [
  { key: "p1", criterion: "answersTheQuestion" },
  { key: "p2", criterion: "structureAndClarity" },
  { key: "p3", criterion: "evidenceAndImpact" },
  { key: "p4", criterion: "technicalDepth" },
  { key: "p5", criterion: "tradeOffs" },
  { key: "p6", criterion: "evidenceAndImpact" },
];

const MISTAKES = ["nameOnly", "weDid", "skipping", "rambling"] as const;
const CHECKLIST = [
  "stories",
  "role",
  "tradeOff",
  "answerFirst",
  "unknown",
] as const;

// Clears the phone's sticky top bar when a criterion is opened by its anchor.
const anchorOffset = "scroll-mt-[calc(var(--app-sticky-top,0px)+1rem)]";

/** The "How to do well" guide: the five criteria every answer is scored on. */
export function HowToDoWell() {
  const { t } = useAppLocale();
  const copy = t.guide;

  return (
    <article className="mx-auto max-w-4xl space-y-10 pb-6">
      <div className="space-y-5">
        <AppPageHeader
          eyebrow={copy.page.eyebrow}
          title={copy.page.title}
          description={copy.page.intro}
        />
        <nav aria-label={copy.page.criteriaNavLabel}>
          <ol className="flex flex-wrap gap-2">
            {CRITERIA.map((criterion, index) => (
              <li key={criterion}>
                <a
                  href={`#${CRITERION_ANCHORS[criterion]}`}
                  className="manrope inline-flex min-h-11 items-center gap-2 rounded-full border border-border-hairline bg-paper-white px-4 text-sm font-medium text-ink-black transition-colors hover:border-jade hover:bg-jade-pale focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade-deep motion-reduce:transition-none"
                >
                  <span className="text-jade-deep">{index + 1}</span>
                  {copy.criteria[criterion].name}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </div>

      <section aria-labelledby="guide-criteria-title" className="space-y-5">
        <h2 id="guide-criteria-title" className="sr-only">
          {copy.page.criteriaNavLabel}
        </h2>
        {CRITERIA.map((criterion, index) => (
          <CriterionCard
            key={criterion}
            criterion={criterion}
            number={index + 1}
          />
        ))}
      </section>

      <LevelGuideSection />

      <AnnotatedAnswer />

      <section aria-labelledby="guide-mistakes-title" className="space-y-4">
        <h2
          id="guide-mistakes-title"
          className="instrument-serif text-2xl leading-tight text-ink-black sm:text-3xl"
        >
          {copy.mistakes.title}
        </h2>
        <ul className="grid gap-3 md:grid-cols-2">
          {MISTAKES.map((key) => (
            <li key={key} className="landing-mist-card flex gap-3 p-4! sm:p-5!">
              <AlertTriangle
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0 text-(--status-critical-foreground)"
                strokeWidth={1.8}
              />
              <div className="manrope min-w-0 space-y-1">
                <h3 className="text-sm font-semibold text-ink-black">
                  {copy.mistakes.items[key].title}
                </h3>
                <p className="text-sm leading-relaxed text-text-base">
                  {copy.mistakes.items[key].description}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section
        aria-labelledby="guide-checklist-title"
        className="landing-artifact landing-jade-wash space-y-4 p-5! sm:p-8!"
      >
        <div>
          <h2
            id="guide-checklist-title"
            className="instrument-serif text-2xl leading-tight text-ink-black sm:text-3xl"
          >
            {copy.checklist.title}
          </h2>
          <p className="manrope mt-1 text-sm text-text-base">
            {copy.checklist.description}
          </p>
        </div>
        <ul className="manrope space-y-3">
          {CHECKLIST.map((key) => (
            <li key={key} className="flex gap-3 text-sm text-ink-black">
              <span
                aria-hidden="true"
                className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-jade-deep text-paper-white"
              >
                <Check className="h-3 w-3" strokeWidth={2.5} />
              </span>
              <span className="leading-relaxed">
                {copy.checklist.items[key]}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}

function CriterionCard({
  criterion,
  number,
}: {
  criterion: Criterion;
  number: number;
}) {
  const { t } = useAppLocale();
  const labels = t.guide.card;
  const copy = t.guide.criteria[criterion];
  const titleId = `guide-criterion-${CRITERION_ANCHORS[criterion]}-title`;

  return (
    <section
      id={CRITERION_ANCHORS[criterion]}
      aria-labelledby={titleId}
      data-criterion={criterion}
      tabIndex={-1}
      className={cn(
        "landing-artifact space-y-5 p-5! focus:outline-none sm:p-7!",
        anchorOffset,
      )}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="manrope flex size-9 shrink-0 items-center justify-center rounded-full bg-jade-mist text-sm font-semibold text-jade-deep"
        >
          {number}
        </span>
        <div className="min-w-0">
          <h3
            id={titleId}
            className="instrument-serif text-2xl leading-tight text-ink-black"
          >
            {copy.name}
          </h3>
          <p className="manrope mt-1 text-sm leading-relaxed text-text-base">
            <span className="sr-only">{labels.whatItIs}: </span>
            {copy.whatItIs}
          </p>
        </div>
      </div>

      <div className="manrope space-y-3">
        <p className="text-sm text-ink-black">
          <span className="font-semibold">{labels.question}: </span>
          {copy.question}
        </p>
        <div className="grid gap-3 md:grid-cols-2">
          <figure className="space-y-2 rounded-2xl border border-border-hairline bg-fog-white p-4">
            <figcaption className="flex items-center gap-1.5 text-xs font-semibold text-(--status-critical-foreground)">
              <XCircle aria-hidden="true" className="h-3.5 w-3.5" />
              {labels.weak}
            </figcaption>
            <blockquote className="text-sm leading-relaxed text-text-base">
              {copy.weak}
            </blockquote>
          </figure>
          <figure className="space-y-2 rounded-2xl border border-jade/30 bg-jade-pale p-4">
            <figcaption className="flex items-center gap-1.5 text-xs font-semibold text-jade-deep">
              <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
              {labels.strong}
            </figcaption>
            <blockquote className="text-sm leading-relaxed text-ink-black">
              {copy.strong}
            </blockquote>
          </figure>
        </div>
        <p className="flex gap-2 rounded-2xl bg-mist-gray px-4 py-3 text-sm text-ink-black">
          <Lightbulb
            aria-hidden="true"
            className="mt-0.5 h-4 w-4 shrink-0 text-jade-deep"
            strokeWidth={1.8}
          />
          <span>
            <span className="font-semibold">{labels.tip}: </span>
            {copy.tip}
          </span>
        </p>
      </div>
    </section>
  );
}

function AnnotatedAnswer() {
  const { t } = useAppLocale();
  const copy = t.guide.annotated;

  return (
    <section
      id="annotated-answer"
      aria-labelledby="guide-annotated-title"
      data-testid="guide-annotated-answer"
      className={cn("space-y-4", anchorOffset)}
    >
      <div>
        <h2
          id="guide-annotated-title"
          className="instrument-serif text-2xl leading-tight text-ink-black sm:text-3xl"
        >
          {copy.title}
        </h2>
        <p className="manrope mt-1 text-sm text-text-base">
          {copy.description}
        </p>
      </div>
      <div className="landing-mist-card manrope space-y-4 p-5! sm:p-7!">
        <p className="text-sm font-semibold text-ink-black">
          {t.guide.card.question}: {copy.question}
        </p>
        <ol className="space-y-3">
          {ANNOTATED_PARTS.map(({ key, criterion }) => (
            <li
              key={key}
              className="flex flex-col gap-1.5 rounded-2xl bg-paper-white p-3 sm:flex-row sm:items-start sm:gap-4 sm:p-4"
            >
              <a
                href={`#${CRITERION_ANCHORS[criterion]}`}
                className="inline-flex w-fit shrink-0 items-center rounded-full bg-jade-mist px-2.5 py-1 text-[11px] font-semibold text-jade-deep transition-colors hover:bg-jade-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade-deep motion-reduce:transition-none sm:w-44 sm:justify-center"
              >
                <span className="sr-only">{copy.legend}: </span>
                {t.guide.criteria[criterion].name}
              </a>
              <p className="text-sm leading-relaxed text-ink-black">
                {copy.parts[key]}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
