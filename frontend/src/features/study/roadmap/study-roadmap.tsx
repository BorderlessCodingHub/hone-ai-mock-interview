"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  CloudOff,
  ExternalLink,
  Loader2,
  Play,
  RotateCcw,
  Timer,
} from "lucide-react";

import { AppCard } from "@/components/app/app-card";
import {
  AppErrorState,
  getErrorMessage,
} from "@/components/app/app-error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import {
  ContentTranslationAnnouncer,
  ContentTranslationNotice,
  TranslatingBadge,
  TranslatingText,
} from "@/features/study/content-translation-ui";
import { getTopicCardLabels } from "@/features/study/lib/format-topic-angle";
import { ReviewPriorityIndicator } from "@/features/study/review-priority-indicator";
import {
  topicCardPrimaryActionClass,
  topicCardSecondaryActionClass,
} from "@/features/study/study-topic-card";
import { useStartReviewSession } from "@/features/study/use-start-review-session";
import {
  useContentTranslation,
  type ContentTranslation,
} from "@/lib/query/hooks/use-content-translation";
import { useReviewItems } from "@/lib/query/hooks/use-review-items";
import { useSessionQuota } from "@/lib/query/hooks/use-session-quota";
import { useUpdateReviewItemStatus } from "@/lib/query/hooks/use-update-review-item-status";
import { useOfflineLock } from "@/lib/use-offline-lock";
import { cn } from "@/lib/utils";
import type { ReviewItem } from "@/types/review-items";

import {
  countDoneSteps,
  MAX_NOTE_LENGTH,
  ROADMAP_NOTE_FIELDS,
  ROADMAP_STEPS,
  setNote,
  toggleStep,
  type RoadmapState,
  type RoadmapStep,
} from "./roadmap-state";
import type { RoadmapSaveStatus } from "./roadmap-sync";
import {
  initialRoadmapFor,
  useStudyRoadmapQuery,
  useStudyRoadmapSync,
} from "./use-study-roadmap";
import {
  buildSearchQuery,
  googleSearchUrl,
  youtubeSearchUrl,
} from "./search-links";

const TIMER_SECONDS = 60;

/** Loads the topic and shows its roadmap, or a way back when it is gone. */
export function StudyRoadmapPage({ itemId }: { itemId: string }) {
  const { t } = useAppLocale();
  const copy = t.study.roadmap;
  const query = useReviewItems("all");
  // After a language switch the topic is re-fetched in the new language.
  const translation = useContentTranslation(query);
  const roadmapQuery = useStudyRoadmapQuery(itemId);

  if (query.isLoading || roadmapQuery.isLoading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4" aria-hidden="true">
        <Skeleton className="h-5 w-32 rounded-full" />
        <Skeleton className="h-10 w-3/4 rounded-2xl" />
        <Skeleton className="h-40 w-full rounded-3xl" />
        <Skeleton className="h-40 w-full rounded-3xl" />
      </div>
    );
  }

  // A failed translation keeps the original text on screen with a note.
  if (query.error && !translation.failed) {
    return (
      <AppErrorState
        title={copy.loadError}
        error={query.error}
        onRetry={() => void query.refetch()}
        isRetrying={query.isFetching}
        backHref="/study"
        backLabel={copy.back}
        headingLevel={1}
        className="min-h-[55vh]"
      />
    );
  }

  const item = query.data?.reviewItems.find((entry) => entry.id === itemId);
  if (!item) {
    return (
      <AppErrorState
        title={copy.notFoundTitle}
        error={null}
        fallbackMessage={copy.notFoundDescription}
        backHref="/study"
        backLabel={copy.back}
        headingLevel={1}
        className="min-h-[55vh]"
      />
    );
  }

  // Without an answer from the server (offline), the device copy is used.
  const initial = initialRoadmapFor(
    item.id,
    roadmapQuery.isError ? undefined : (roadmapQuery.data?.roadmap ?? null),
  );

  // Keyed by item so the stored state is read again for another topic.
  return (
    <StudyRoadmap
      key={item.id}
      item={item}
      translation={translation}
      initial={initial}
    />
  );
}

function StudyRoadmap({
  item,
  translation,
  initial,
}: {
  item: ReviewItem;
  translation: ContentTranslation;
  initial: ReturnType<typeof initialRoadmapFor>;
}) {
  const { translating } = translation;
  const { t, locale } = useAppLocale();
  const copy = t.study.roadmap;
  const { eyebrow, title } = getTopicCardLabels(item.topic, item.angle);
  // Mounted only on the client, after the item and its roadmap have loaded.
  const { state, update, status, localSaveFailed, retry } = useStudyRoadmapSync(
    item.id,
    initial,
  );
  const done = countDoneSteps(state);
  const total = ROADMAP_STEPS.length;

  // From the item as shown, so it follows the translated topic and angle.
  const query = buildSearchQuery(
    getTopicCardLabels(item.topic).title,
    item.angle ? getTopicCardLabels(item.angle).title : null,
    locale,
  );

  const steps: Record<RoadmapStep, ReactNode> = {
    watch: (
      <TranslatingText translating={translating}>
        <WatchStep query={query} />
      </TranslatingText>
    ),
    understand: (
      <UnderstandStep
        description={item.description}
        translating={translating}
      />
    ),
    notes: (
      <NotesStep
        notes={state.notes}
        status={status}
        localSaveFailed={localSaveFailed}
        onRetry={retry}
        onChange={(field, value) => update(setNote(state, field, value))}
      />
    ),
    alone: <AloneStep />,
    practice: (
      <PracticeStep
        item={item}
        title={title}
        translating={translating}
        onPractice={() => update(toggleStep(state, "practice", true))}
      />
    ),
  };

  return (
    <article className="mx-auto max-w-3xl space-y-6 pb-6">
      <Link
        href="/study"
        className="manrope -ml-1 inline-flex min-h-11 items-center gap-1.5 rounded-full px-1 text-sm font-medium text-jade-deep transition-colors hover:text-ink-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade-deep motion-reduce:transition-none"
      >
        <ArrowLeft aria-hidden="true" className="h-4 w-4" />
        {copy.back}
      </Link>

      <ContentTranslationAnnouncer translation={translation} />
      <ContentTranslationNotice translation={translation} />

      <header className="space-y-3" aria-busy={translating || undefined}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {translating ? (
            <TranslatingBadge />
          ) : (
            <p className="landing-tag text-text-base!">
              {eyebrow ? `${copy.eyebrow} · ${eyebrow}` : copy.eyebrow}
            </p>
          )}
          <ReviewPriorityIndicator priority={item.priority} />
          {item.status === "learned" && (
            <span className="manrope rounded-full bg-jade-pale px-2.5 py-0.5 text-xs font-medium text-jade-deep">
              {copy.learnedBadge}
            </span>
          )}
        </div>
        <TranslatingText translating={translating}>
          <h1 className="instrument-serif text-[1.75rem] leading-tight tracking-[-0.02em] wrap-break-word text-ink-black sm:text-4xl">
            {title}
          </h1>
        </TranslatingText>
        <p className="manrope max-w-[60ch] text-sm leading-relaxed text-text-base">
          {copy.intro}
        </p>
        <div className="manrope space-y-2 pt-1" data-testid="roadmap-progress">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="font-semibold text-ink-black">
              {copy.progress(done, total)}
            </span>
            {done === total ? (
              <span className="text-jade-deep">{copy.allDone}</span>
            ) : (
              <SaveIndicator status={status} />
            )}
          </div>
          <div
            role="progressbar"
            aria-label={copy.progressLabel(done, total)}
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={done}
            className="h-2 w-full overflow-hidden rounded-full bg-mist-gray"
          >
            <div
              className="h-full rounded-full bg-jade transition-[width] duration-300 ease-out motion-reduce:transition-none"
              style={{ width: `${(done / total) * 100}%` }}
            />
          </div>
        </div>
      </header>

      <ol className="space-y-4">
        {ROADMAP_STEPS.map((step, index) => (
          <StepCard
            key={step}
            step={step}
            number={index + 1}
            done={state.done[step]}
            onToggle={() => update(toggleStep(state, step))}
          >
            {steps[step]}
          </StepCard>
        ))}
      </ol>
    </article>
  );
}

function StepCard({
  step,
  number,
  done,
  onToggle,
  children,
}: {
  step: RoadmapStep;
  number: number;
  done: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const { t } = useAppLocale();
  const copy = t.study.roadmap.steps[step];
  const titleId = useId();

  return (
    <AppCard
      as="li"
      aria-labelledby={titleId}
      data-step={step}
      data-done={done || undefined}
      className={cn(
        "manrope space-y-4 p-5 sm:p-6",
        done && "ring-1 ring-jade/40",
      )}
    >
      <div className="flex items-start gap-3">
        <label className="-m-2.5 flex shrink-0 cursor-pointer p-2.5">
          <input
            type="checkbox"
            checked={done}
            onChange={onToggle}
            aria-label={t.study.roadmap.markDone(copy.title)}
            className="h-6 w-6 cursor-pointer accent-jade focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2"
          />
        </label>
        <div className="min-w-0 space-y-1">
          <h2
            id={titleId}
            className={cn(
              "text-base leading-snug font-semibold text-ink-black",
              done && "text-jade-deep",
            )}
          >
            <span className="text-jade-deep">{number}. </span>
            {copy.title}
          </h2>
          <p className="text-sm leading-relaxed text-text-base">
            {copy.description}
          </p>
        </div>
      </div>
      <div className="sm:pl-9">{children}</div>
    </AppCard>
  );
}

function WatchStep({ query }: { query: string }) {
  const { t } = useAppLocale();
  const copy = t.study.roadmap.steps.watch;
  const links = [
    { href: youtubeSearchUrl(query), label: copy.youtube },
    { href: googleSearchUrl(query), label: copy.google },
  ];
  return (
    <div className="flex flex-wrap gap-2">
      {links.map((link) => (
        <a
          key={link.href}
          href={link.href}
          target="_blank"
          rel="noopener noreferrer"
          className={topicCardSecondaryActionClass}
        >
          <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
          {link.label}
          <span className="sr-only"> {copy.newTab}</span>
        </a>
      ))}
    </div>
  );
}

function UnderstandStep({
  description,
  translating,
}: {
  description: string;
  translating: boolean;
}) {
  const { t } = useAppLocale();
  const copy = t.study.roadmap.steps.understand;
  return (
    <div className="space-y-3">
      <ul className="space-y-2">
        {[copy.whatIsIt, copy.whyExists, copy.whenNot].map((question) => (
          <li
            key={question}
            className="rounded-2xl bg-mist-gray px-4 py-2.5 text-sm font-medium text-ink-black"
          >
            {question}
          </li>
        ))}
      </ul>
      {description && (
        <div className="rounded-2xl border border-border-hairline px-4 py-3">
          <p className="text-xs font-semibold text-text-base">{copy.context}</p>
          <TranslatingText translating={translating}>
            <p className="mt-1 text-sm leading-relaxed whitespace-pre-line text-ink-black">
              {description}
            </p>
          </TranslatingText>
        </div>
      )}
    </div>
  );
}

/** A quiet "Saving…" / "Saved" next to the progress (visual only). */
function SaveIndicator({ status }: { status: RoadmapSaveStatus }) {
  const { t } = useAppLocale();
  const copy = t.study.roadmap.steps.notes;
  const label =
    status.kind === "pending" || status.kind === "saving"
      ? copy.saving
      : status.kind === "saved"
        ? copy.saved
        : status.kind === "error"
          ? copy.notSaved
          : null;
  if (!label) return null;
  return (
    <span
      aria-hidden="true"
      data-testid="roadmap-save-indicator"
      className={cn(
        "text-xs",
        status.kind === "error"
          ? "text-(--status-critical-foreground)"
          : "text-text-base",
      )}
    >
      {label}
    </span>
  );
}

function NotesStep({
  notes,
  status,
  localSaveFailed,
  onRetry,
  onChange,
}: {
  notes: RoadmapState["notes"];
  status: RoadmapSaveStatus;
  /** The device copy could not be written either. */
  localSaveFailed: boolean;
  onRetry: () => void;
  onChange: (field: keyof RoadmapState["notes"], value: string) => void;
}) {
  const { t, locale } = useAppLocale();
  const copy = t.study.roadmap.steps.notes;
  const baseId = useId();
  const hasNotes = ROADMAP_NOTE_FIELDS.some((field) => notes[field]);

  return (
    <div className="space-y-3">
      {ROADMAP_NOTE_FIELDS.map((field) => (
        <div key={field} className="space-y-1.5">
          <label
            htmlFor={`${baseId}-${field}`}
            className="text-sm font-medium text-ink-black"
          >
            {copy[field]}
          </label>
          <textarea
            id={`${baseId}-${field}`}
            name={field}
            value={notes[field]}
            maxLength={MAX_NOTE_LENGTH}
            rows={2}
            onChange={(event) => onChange(field, event.target.value)}
            className="block w-full resize-y rounded-2xl border border-border-hairline bg-paper-white px-4 py-3 text-base leading-relaxed text-ink-black placeholder:text-text-base focus-visible:border-jade focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade/30 sm:text-sm"
          />
        </div>
      ))}
      <div role="status" className="min-h-5 text-xs">
        {status.kind === "error" ? (
          <div
            data-testid="roadmap-save-error"
            className="flex flex-col gap-1 rounded-2xl bg-mist-gray px-3 py-2.5 text-ink-black sm:flex-row sm:items-center sm:gap-3"
          >
            <p className="flex min-w-0 flex-1 items-start gap-2 leading-relaxed">
              <CloudOff
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0 text-(--status-critical-foreground)"
              />
              <span className="min-w-0">
                {localSaveFailed ? copy.saveFailedNoBackup : copy.saveFailed}{" "}
                <span className="text-text-base">
                  {getErrorMessage(
                    status.error,
                    copy.saveFailedFallback,
                    locale,
                  )}
                </span>
              </span>
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex min-h-11 self-start sm:min-h-9 sm:self-auto cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-jade-deep transition-colors hover:bg-paper-white hover:text-ink-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade"
            >
              <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
              {copy.retry}
            </button>
          </div>
        ) : (
          <span className="text-text-base">
            {status.kind === "pending" || status.kind === "saving"
              ? copy.saving
              : status.kind === "saved" || hasNotes
                ? copy.saved
                : null}
          </span>
        )}
      </div>
    </div>
  );
}

function AloneStep() {
  const { t } = useAppLocale();
  const copy = t.study.roadmap.steps.alone;
  const [remaining, setRemaining] = useState(TIMER_SECONDS);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setRemaining((value) => {
        if (value <= 1) {
          setRunning(false);
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  const finished = remaining === 0;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => {
            setRemaining(TIMER_SECONDS);
            setRunning(true);
          }}
          disabled={running}
          className={topicCardPrimaryActionClass}
        >
          <Timer aria-hidden="true" className="h-3.5 w-3.5" />
          {copy.start}
        </button>
        <button
          type="button"
          onClick={() => {
            setRunning(false);
            setRemaining(TIMER_SECONDS);
          }}
          disabled={!running && remaining === TIMER_SECONDS}
          className={topicCardSecondaryActionClass}
        >
          <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
          {copy.reset}
        </button>
        <span
          className="text-sm font-semibold tabular-nums text-ink-black"
          data-testid="roadmap-timer"
        >
          {finished ? copy.timeUp : copy.running(remaining)}
        </span>
      </div>
      <div
        aria-hidden="true"
        className="h-1.5 w-full overflow-hidden rounded-full bg-mist-gray"
      >
        <div
          className="h-full rounded-full bg-jade transition-[width] duration-1000 ease-linear motion-reduce:transition-none"
          style={{ width: `${(remaining / TIMER_SECONDS) * 100}%` }}
        />
      </div>
      {/* Announces only the end, not every second. */}
      <p role="status" className="sr-only">
        {finished ? copy.timeUp : ""}
      </p>
      <p className="text-sm text-text-base">{copy.tip}</p>
    </div>
  );
}

/** The study cards' practice and "Mark learned" actions, for this topic. */
function PracticeStep({
  item,
  title,
  translating,
  onPractice,
}: {
  item: ReviewItem;
  title: string;
  /** The topic is being re-fetched in the new language: actions wait. */
  translating: boolean;
  onPractice: () => void;
}) {
  const { t } = useAppLocale();
  const { offline, hint } = useOfflineLock();
  const startReviewSession = useStartReviewSession();
  const updateStatus = useUpdateReviewItemStatus();
  const quotaQuery = useSessionQuota();
  const quotaExhausted =
    quotaQuery.isSuccess && quotaQuery.data?.study.remaining === 0;
  const isStarting = startReviewSession.isStartingItem(item.id);
  const isUpdating =
    updateStatus.isPending && updateStatus.variables?.itemId === item.id;
  const isActive = item.status === "active";

  return (
    <div className="flex flex-wrap items-center gap-2">
      {quotaExhausted ? (
        <Link
          href="/study"
          title={t.study.item.practiceQuotaExhausted}
          className={topicCardPrimaryActionClass}
        >
          <Play aria-hidden="true" className="h-3.5 w-3.5" />
          {t.study.item.practice}
        </Link>
      ) : (
        <button
          type="button"
          onClick={() => {
            onPractice();
            void startReviewSession.start([item.id]);
          }}
          disabled={startReviewSession.isStarting || offline || translating}
          title={hint}
          aria-busy={isStarting}
          aria-label={t.study.item.practiceLabel(title)}
          className={topicCardPrimaryActionClass}
        >
          {isStarting ? (
            <Loader2
              aria-hidden="true"
              className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none"
            />
          ) : (
            <Play aria-hidden="true" className="h-3.5 w-3.5" />
          )}
          {isStarting ? t.study.selection.starting : t.study.item.practice}
        </button>
      )}
      {isActive && (
        <button
          type="button"
          onClick={() =>
            updateStatus.mutate({ itemId: item.id, status: "learned" })
          }
          disabled={isUpdating || isStarting || offline || translating}
          title={hint}
          aria-label={t.study.item.markLearnedLabel(title)}
          className={topicCardSecondaryActionClass}
        >
          <Check aria-hidden="true" className="h-3.5 w-3.5" />
          {t.study.item.markLearnedShort}
        </button>
      )}
    </div>
  );
}
