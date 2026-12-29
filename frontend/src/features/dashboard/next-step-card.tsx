"use client";

import { useEffect } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  FileUp,
  Layers,
  Loader2,
  MessageSquare,
  Play,
  type LucideIcon,
} from "lucide-react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { LevelExpectationLine } from "@/features/guide/level-expectation";
import { toDisplayTurns } from "@/features/interview/lib/display-turns";
import { getTopicCardLabels } from "@/features/study/lib/format-topic-angle";
import { useStartReviewSession } from "@/features/study/use-start-review-session";
import { useSessionQuota } from "@/lib/query/hooks/use-session-quota";
import { trackEvent } from "@/lib/analytics";
import { useOfflineLock } from "@/lib/use-offline-lock";
import type { InterviewLevel, SessionSummary } from "@/types/interview";

import type { NextStep } from "./lib/next-step";

const primaryClass =
  "manrope inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-jade-deep bg-jade-deep px-5 text-sm font-medium text-paper-white transition-colors hover:border-ink-black hover:bg-ink-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade-deep disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none";
const secondaryClass =
  "manrope inline-flex min-h-11 items-center justify-center rounded-full border border-jade-deep bg-transparent px-5 text-sm font-medium text-jade-deep transition-colors hover:bg-jade-pale focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade-deep motion-reduce:transition-none";

const ICONS: Record<NextStep["kind"], LucideIcon> = {
  uploadResume: FileUp,
  continueInterview: MessageSquare,
  reviewFlashcards: Layers,
  studyTopic: BookOpen,
  startInterview: Play,
};

type NextStepCardProps = {
  step: NextStep;
  /** An unfinished interview to offer when it is not the primary action. */
  unfinished: SessionSummary | null;
  hasSessions: boolean;
  greeting: string;
  /** Level of the latest finished interview; null before the first one. */
  expectationLevel?: InterviewLevel | null;
};

/**
 * The dashboard's hero: a greeting and the one thing to do next, with its
 * reason. Secondary actions never repeat the primary one.
 */
export function NextStepCard({
  step,
  unfinished,
  hasSessions,
  greeting,
  expectationLevel = null,
}: NextStepCardProps) {
  const { t } = useAppLocale();
  const copy = t.dashboard.nextStep;
  const { title, reason } = describe(step, t);
  const Icon = ICONS[step.kind];
  const dueCount = step.kind === "reviewFlashcards" ? step.dueCount : 0;

  useEffect(() => {
    trackEvent({
      name: "next_step_shown",
      properties: { kind: step.kind, due_flashcards: dueCount },
    });
  }, [step.kind, dueCount]);

  const secondary =
    unfinished && step.kind !== "continueInterview"
      ? {
          href: `/interview/${unfinished.id}`,
          label: copy.continueInterviewShort,
        }
      : step.kind !== "startInterview"
        ? { href: "/practice", label: copy.newInterview }
        : hasSessions
          ? { href: "/feedback", label: copy.viewFeedback }
          : null;

  return (
    <section
      aria-labelledby="dashboard-next-step-title"
      data-testid="dashboard-next-step"
      data-step={step.kind}
      className="landing-artifact landing-jade-wash relative overflow-hidden p-5! sm:p-8!"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 -top-16 h-52 w-52 rounded-full bg-jade-mist/80 blur-2xl"
      />
      <div className="relative z-10 max-w-xl space-y-4">
        <h1 className="instrument-serif text-[1.75rem] leading-tight tracking-[-0.02em] text-ink-black sm:text-4xl">
          {greeting}
        </h1>
        <div className="flex items-start gap-3 sm:gap-4">
          <div className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full bg-paper-white shadow-(--shadow-subtle)">
            <Icon
              aria-hidden="true"
              className="h-4 w-4 text-jade-deep"
              strokeWidth={1.8}
            />
          </div>
          <div className="min-w-0 space-y-1">
            <p className="landing-tag text-text-base!">{copy.eyebrow}</p>
            <h2
              id="dashboard-next-step-title"
              className="manrope text-lg font-semibold leading-snug break-words text-ink-black sm:text-xl"
            >
              {title}
            </h2>
            <p className="manrope max-w-[58ch] text-sm leading-relaxed text-text-base">
              {reason}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3 pt-1">
          <PrimaryAction step={step} />
          {secondary && (
            <Link
              href={secondary.href}
              data-tour={
                secondary.href === "/practice"
                  ? "tour-start-practice"
                  : undefined
              }
              className={secondaryClass}
            >
              {secondary.label}
            </Link>
          )}
        </div>
        {expectationLevel && (
          <div className="border-t border-jade-mist pt-4">
            <LevelExpectationLine level={expectationLevel} />
          </div>
        )}
      </div>
    </section>
  );
}

type Messages = ReturnType<typeof useAppLocale>["t"];

function describe(step: NextStep, t: Messages) {
  const copy = t.dashboard.nextStep;
  switch (step.kind) {
    case "uploadResume":
      return step.resumeProcessing ? copy.resumeProcessing : copy.uploadResume;
    case "continueInterview": {
      const display = toDisplayTurns(
        step.session.turnCount,
        step.session.maxTurns,
      );
      return {
        title: copy.continueInterview.title,
        reason: copy.continueInterview.reason(
          display.turnCount,
          display.maxTurns,
          t.dashboard.levels[step.session.level],
        ),
      };
    }
    case "reviewFlashcards":
      return {
        title: copy.reviewFlashcards.title(step.dueCount),
        reason: copy.reviewFlashcards.reason,
      };
    case "studyTopic": {
      const { title } = getTopicCardLabels(step.item.topic, step.item.angle);
      return {
        title: copy.studyTopic.title(title),
        reason: copy.studyTopic.reason,
      };
    }
    case "startInterview":
      return step.firstTime ? copy.firstInterview : copy.startInterview;
  }
}

function PrimaryAction({ step }: { step: NextStep }) {
  const { t } = useAppLocale();
  const copy = t.dashboard.nextStep;
  const arrow = <ArrowRight aria-hidden="true" className="h-4 w-4" />;

  switch (step.kind) {
    case "uploadResume":
      return (
        <Link href="/resumes" className={primaryClass}>
          {step.resumeProcessing
            ? copy.resumeProcessing.action
            : copy.uploadResume.action}
          {arrow}
        </Link>
      );
    case "continueInterview":
      return (
        <Link href={`/interview/${step.session.id}`} className={primaryClass}>
          {copy.continueInterview.action}
          {arrow}
        </Link>
      );
    case "reviewFlashcards":
      return (
        <Link href="/study/flashcards?from=dashboard" className={primaryClass}>
          {copy.reviewFlashcards.action}
          {arrow}
        </Link>
      );
    case "studyTopic":
      return <StudyTopicAction itemId={step.item.id} />;
    case "startInterview":
      return (
        <Link
          href="/practice"
          data-tour="tour-start-practice"
          className={primaryClass}
        >
          {step.firstTime
            ? copy.firstInterview.action
            : copy.startInterview.action}
          {arrow}
        </Link>
      );
  }
}

/** Same single-topic practice action as the study cards. */
function StudyTopicAction({ itemId }: { itemId: string }) {
  const { t } = useAppLocale();
  const copy = t.dashboard.nextStep.studyTopic;
  const { offline, hint } = useOfflineLock();
  const startReviewSession = useStartReviewSession();
  const quotaQuery = useSessionQuota();
  const quotaExhausted =
    quotaQuery.isSuccess && quotaQuery.data?.study.remaining === 0;
  const isStarting = startReviewSession.isStartingItem(itemId);

  if (quotaExhausted) {
    // No study sessions left: Study says when the next one opens.
    return (
      <Link
        href="/study"
        title={t.study.item.practiceQuotaExhausted}
        className={primaryClass}
      >
        {copy.quotaExhausted}
        <ArrowRight aria-hidden="true" className="h-4 w-4" />
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={() => void startReviewSession.start([itemId])}
      disabled={startReviewSession.isStarting || offline}
      title={hint}
      aria-busy={isStarting}
      className={primaryClass}
    >
      {isStarting ? (
        <Loader2
          aria-hidden="true"
          className="h-4 w-4 animate-spin motion-reduce:animate-none"
        />
      ) : (
        <Play aria-hidden="true" className="h-4 w-4" />
      )}
      {isStarting ? t.study.selection.starting : copy.action}
    </button>
  );
}
