"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
} from "react";
import Link from "next/link";
import { Check, ChevronDown, Lightbulb, Loader2, Play } from "lucide-react";

import { AppCard } from "@/components/app/app-card";
import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { TranslatingText } from "@/features/study/content-translation-ui";
import {
  topicCardPrimaryActionClass,
  topicCardSecondaryActionClass,
  topicCardTertiaryActionClass,
} from "@/features/study/study-topic-card";
import { useStartReviewSession } from "@/features/study/use-start-review-session";
import { trackEvent } from "@/lib/analytics";
import { useSessionQuota } from "@/lib/query/hooks/use-session-quota";
import { useUpdateReviewItemStatus } from "@/lib/query/hooks/use-update-review-item-status";
import { useOfflineLock } from "@/lib/use-offline-lock";
import { cn } from "@/lib/utils";
import type { ReviewItem, TopicPractice } from "@/types/review-items";

import {
  ARGUMENT_FIELDS,
  countArgumentFields,
  MAX_NOTE_LENGTH,
  type ArgumentField,
  type RoadmapState,
} from "./roadmap-state";

/** The id the "Skip to practice" link jumps to. */
export const TOPIC_PRACTICE_ID = "topic-practice";

export type TopicProgress = {
  studied: boolean;
  reviewed: boolean;
  argument: boolean;
  practiced: boolean;
};

const PROGRESS_STEPS = [
  "studied",
  "reviewed",
  "argument",
  "practiced",
] as const;

/** Four small chips: estudou / revisou / argumento / praticou. */
export function TopicProgressChips({ progress }: { progress: TopicProgress }) {
  const { t } = useAppLocale();
  const copy = t.study.roadmap.loop;
  return (
    <div className="space-y-1.5" data-testid="topic-progress">
      <p className="text-xs font-semibold text-text-base">
        {copy.progressTitle}
      </p>
      <ul className="flex flex-wrap gap-1.5">
        {PROGRESS_STEPS.map((step) => {
          const done = progress[step];
          const label = copy.progressStep[step];
          return (
            <li
              key={step}
              data-step={step}
              data-done={done || undefined}
              aria-label={
                done ? copy.progressDone(label) : copy.progressTodo(label)
              }
              className={cn(
                "manrope inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium",
                done
                  ? "bg-jade-pale text-jade-deep"
                  : "border border-border-hairline text-text-base",
              )}
            >
              {done && <Check aria-hidden="true" className="h-3 w-3" />}
              <span aria-hidden="true">{label}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** "Interview tips": the weak-answer feedback and the item description. */
export function InterviewTips({
  item,
  translating,
}: {
  item: ReviewItem;
  translating: boolean;
}) {
  const { t } = useAppLocale();
  const copy = t.study.roadmap.loop;
  const feedback = item.weakAnswer?.feedback.trim();
  const tracked = useRef(false);

  useEffect(() => {
    if (tracked.current) return;
    tracked.current = true;
    trackEvent({
      name: "topic_tips_viewed",
      properties: {
        has_weak_answer: Boolean(item.weakAnswer),
        has_stronger_answer: (item.weakAnswer?.strongerAnswer.length ?? 0) > 0,
      },
    });
  }, [item.weakAnswer]);

  if (!feedback && !item.description) return null;

  return (
    <AppCard
      as="section"
      aria-labelledby="topic-tips-title"
      data-testid="topic-tips"
      className="manrope space-y-3 p-5 sm:p-6"
    >
      <h2
        id="topic-tips-title"
        className="flex items-center gap-2 text-base font-semibold text-ink-black"
      >
        <Lightbulb aria-hidden="true" className="h-4 w-4 text-jade-deep" />
        {copy.tipsTitle}
      </h2>
      <TranslatingText translating={translating}>
        <dl className="space-y-3">
          {feedback && (
            <div>
              <dt className="text-xs font-semibold text-text-base">
                {copy.tipsFeedback}
              </dt>
              <dd className="mt-1 text-sm leading-relaxed whitespace-pre-line wrap-break-word text-ink-black">
                {feedback}
              </dd>
            </div>
          )}
          {item.description && (
            <div>
              <dt className="text-xs font-semibold text-text-base">
                {copy.tipsContext}
              </dt>
              <dd className="mt-1 text-sm leading-relaxed whitespace-pre-line wrap-break-word text-ink-black">
                {item.description}
              </dd>
            </div>
          )}
        </dl>
      </TranslatingText>
    </AppCard>
  );
}

/**
 * "Your answer × Stronger answer", collapsed until opened. Only for topics
 * whose weak answer has a stronger-answer structure (older ones keep just
 * the feedback in the tips).
 */
export function AnswerComparison({
  item,
  translating,
}: {
  item: ReviewItem;
  translating: boolean;
}) {
  const { t } = useAppLocale();
  const copy = t.study.roadmap.loop;
  const [open, setOpen] = useState(false);
  const tracked = useRef(false);
  const panelId = useId();
  const weakAnswer = item.weakAnswer;
  const bullets = weakAnswer?.strongerAnswer.filter((b) => b.trim()) ?? [];
  if (!weakAnswer || bullets.length === 0) return null;

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next && !tracked.current) {
      tracked.current = true;
      trackEvent({
        name: "stronger_answer_viewed",
        properties: { bullets: bullets.length },
      });
    }
  }

  return (
    <AppCard as="section" className="manrope p-2" data-testid="topic-compare">
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={toggle}
          className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-2xl px-3 py-2 text-left text-base font-semibold text-ink-black transition-colors hover:bg-mist-gray focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade"
        >
          <span className="flex-1">{copy.compareShow}</span>
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "h-4 w-4 shrink-0 transition-transform motion-reduce:transition-none",
              open && "rotate-180",
            )}
          />
        </button>
      </h2>
      {open && (
        <div id={panelId} className="grid gap-3 px-3 pt-1 pb-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-border-hairline px-4 py-3">
            <p className="text-xs font-semibold text-text-base">
              {copy.yourAnswer}
            </p>
            <p
              data-testid="topic-your-answer"
              className="mt-1 text-sm leading-relaxed whitespace-pre-line wrap-break-word text-ink-black"
            >
              {weakAnswer.userAnswer}
            </p>
          </div>
          <div className="rounded-2xl bg-jade-pale px-4 py-3">
            <p className="text-xs font-semibold text-jade-deep">
              {copy.strongerAnswer}
            </p>
            <TranslatingText translating={translating}>
              <ul
                data-testid="topic-stronger-answer"
                className="mt-1 list-disc space-y-1.5 pl-4 text-sm leading-relaxed wrap-break-word text-ink-black"
              >
                {bullets.map((bullet, index) => (
                  <li key={index}>{bullet}</li>
                ))}
              </ul>
            </TranslatingText>
            <p className="mt-2 text-xs text-text-base">{copy.compareHint}</p>
          </div>
        </div>
      )}
    </AppCard>
  );
}

/** "Build your answer": four short fields, saved with the roadmap. */
/** Grows with its text so a long line is never cut off on a phone. */
function AutoGrowTextarea({ value, ...props }: ComponentProps<"textarea">) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    const border = el.offsetHeight - el.clientHeight;
    el.style.height = `${el.scrollHeight + border}px`;
  }, [value]);
  return <textarea ref={ref} value={value} {...props} />;
}

export function ArgumentBuilder({
  argument,
  onChange,
  statusLabel,
}: {
  argument: RoadmapState["argument"];
  onChange: (field: ArgumentField, value: string) => void;
  /** "Saving…" / "Saved" / "Not saved", shared with the notes. */
  statusLabel: string | null;
}) {
  const { t } = useAppLocale();
  const copy = t.study.roadmap.loop.argument;
  const baseId = useId();
  const filled = countArgumentFields({ argument });
  const hints: Record<ArgumentField, string> = {
    direct: copy.directHint,
    evidence: copy.evidenceHint,
    tradeOff: copy.tradeOffHint,
    whenNot: copy.whenNotHint,
  };

  return (
    <AppCard
      as="section"
      aria-labelledby={`${baseId}-title`}
      data-testid="topic-argument"
      className="manrope space-y-4 p-5 sm:p-6"
    >
      <div className="space-y-1">
        <div className="flex items-baseline justify-between gap-3">
          <h2
            id={`${baseId}-title`}
            className="text-base font-semibold text-ink-black"
          >
            {copy.title}
          </h2>
          <span className="shrink-0 text-xs text-text-base tabular-nums">
            {copy.filled(filled, ARGUMENT_FIELDS.length)}
          </span>
        </div>
        <p className="text-sm leading-relaxed text-text-base">
          {copy.description}
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {ARGUMENT_FIELDS.map((field) => (
          <div key={field} className="space-y-1.5">
            <label
              htmlFor={`${baseId}-${field}`}
              className="text-sm font-medium text-ink-black"
            >
              {copy[field]}
            </label>
            <AutoGrowTextarea
              id={`${baseId}-${field}`}
              name={`argument-${field}`}
              value={argument[field]}
              maxLength={MAX_NOTE_LENGTH}
              rows={2}
              placeholder={hints[field]}
              onChange={(event) => onChange(field, event.target.value)}
              className="block w-full resize-none overflow-hidden rounded-2xl border border-border-hairline bg-paper-white px-4 py-3 text-base leading-relaxed text-ink-black placeholder:text-text-base/80 focus-visible:border-jade focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade/30 sm:text-sm"
            />
          </div>
        ))}
      </div>
      <p aria-live="polite" className="min-h-5 text-xs text-text-base">
        {statusLabel}
      </p>
    </AppCard>
  );
}

const PRACTICE_TRACKED_PREFIX = "hone:topic-practice-tracked:";

function markPracticeTracked(id: string): boolean {
  try {
    const key = `${PRACTICE_TRACKED_PREFIX}${id}`;
    if (window.localStorage.getItem(key)) return false;
    window.localStorage.setItem(key, "1");
    return true;
  } catch {
    return false;
  }
}

/**
 * "Practice this topic": the primary action of the page. Starts a short
 * review session with just this topic (the AI opens with the interview
 * question or a variant). After it, a self-check: the user's argument next
 * to what they answered, plus the session's own "went well / work on". No
 * extra AI call; when the evaluation suggests "learned", the page offers
 * "Mark as learned".
 */
export function TopicPracticeSection({
  item,
  title,
  translating,
  argument,
  practice,
  onPracticeStarted,
}: {
  item: ReviewItem;
  title: string;
  translating: boolean;
  argument: RoadmapState["argument"];
  practice: TopicPractice | null | undefined;
  onPracticeStarted: () => void;
}) {
  const { t } = useAppLocale();
  const copy = t.study.roadmap.loop.practice;
  const argumentLabels = t.study.roadmap.loop.argument;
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

  const finished =
    practice &&
    practice.sessionStatus !== "in_progress" &&
    !practice.skipped &&
    practice.turns.length > 0
      ? practice
      : null;
  const suggestLearned = Boolean(
    finished && finished.suggestedStatus === "learned" && isActive,
  );

  useEffect(() => {
    if (!finished || !markPracticeTracked(finished.reviewSessionId)) return;
    trackEvent({
      name: "topic_practice_completed",
      properties: {
        answers: finished.turns.length,
        suggested_status: finished.suggestedStatus ?? "none",
      },
    });
  }, [finished]);

  function start() {
    onPracticeStarted();
    trackEvent({
      name: "topic_practice_started",
      properties: {
        source: "topic_page",
        has_original_question: Boolean(item.weakAnswer),
      },
    });
    void startReviewSession.start([item.id]);
  }

  function markLearned() {
    trackEvent({
      name: "topic_marked_learned_from_loop",
      properties: { practiced: Boolean(finished) },
    });
    updateStatus.mutate({ itemId: item.id, status: "learned" });
  }

  const startClass = suggestLearned
    ? topicCardSecondaryActionClass
    : topicCardPrimaryActionClass;
  const lastAnswer = finished?.turns[finished.turns.length - 1]?.answer;
  // Before / after: the weak interview answer next to the latest practice.
  const interviewAnswer = item.weakAnswer?.userAnswer.trim() || null;
  const argumentLines = ARGUMENT_FIELDS.filter((field) =>
    argument[field].trim(),
  );

  return (
    <AppCard
      as="section"
      id={TOPIC_PRACTICE_ID}
      aria-labelledby={`${TOPIC_PRACTICE_ID}-title`}
      data-testid="topic-practice"
      className="manrope scroll-mt-24 space-y-4 p-5 sm:p-6"
    >
      <div className="space-y-1">
        <h2
          id={`${TOPIC_PRACTICE_ID}-title`}
          className="text-base font-semibold text-ink-black"
        >
          {copy.title}
        </h2>
        <p className="text-sm leading-relaxed text-text-base">
          {copy.description}
        </p>
      </div>

      {practice?.sessionStatus === "in_progress" && (
        <p className="rounded-2xl bg-mist-gray px-4 py-2.5 text-sm text-ink-black">
          {copy.inProgress}{" "}
          <Link
            href={`/review-session/${practice.reviewSessionId}`}
            className="font-semibold text-jade-deep underline-offset-2 hover:underline"
          >
            {copy.continue}
          </Link>
        </p>
      )}
      {practice?.skipped && practice.sessionStatus !== "in_progress" && (
        <p className="text-sm text-text-base">{copy.skipped}</p>
      )}

      {finished && (
        <div className="space-y-3" data-testid="topic-practice-result">
          <h3 className="text-sm font-semibold text-ink-black">
            {copy.lastTitle}
          </h3>
          {interviewAnswer && (
            <div className="space-y-2" data-testid="topic-before-after">
              <p className="text-xs font-semibold text-text-base">
                {copy.beforeAfterTitle}
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl bg-mist-gray px-4 py-3">
                  <p className="text-xs font-semibold text-text-base">
                    {copy.before}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed whitespace-pre-line wrap-break-word text-ink-black">
                    {interviewAnswer}
                  </p>
                </div>
                <div className="rounded-2xl border border-jade-mist bg-jade-pale px-4 py-3">
                  <p className="text-xs font-semibold text-jade-deep">
                    {copy.after}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed whitespace-pre-line wrap-break-word text-ink-black">
                    {lastAnswer}
                  </p>
                </div>
              </div>
            </div>
          )}
          <div
            className={cn("grid gap-3", !interviewAnswer && "sm:grid-cols-2")}
          >
            <div className="rounded-2xl border border-border-hairline px-4 py-3">
              <p className="text-xs font-semibold text-text-base">
                {copy.yourArgument}
              </p>
              {argumentLines.length > 0 ? (
                <dl className="mt-1 space-y-1.5 text-sm leading-relaxed text-ink-black">
                  {argumentLines.map((field) => (
                    <div key={field}>
                      <dt className="text-xs text-text-base">
                        {argumentLabels[field]}
                      </dt>
                      <dd className="wrap-break-word whitespace-pre-line">
                        {argument[field]}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="mt-1 text-sm text-text-base">{copy.noArgument}</p>
              )}
            </div>
            {!interviewAnswer && (
              <div className="rounded-2xl border border-border-hairline px-4 py-3">
                <p className="text-xs font-semibold text-text-base">
                  {copy.whatYouSaid}
                </p>
                <p className="mt-1 text-sm leading-relaxed whitespace-pre-line wrap-break-word text-ink-black">
                  {lastAnswer}
                </p>
              </div>
            )}
          </div>
          <div className="rounded-2xl bg-mist-gray px-4 py-3">
            <p className="text-xs font-semibold text-text-base">
              {copy.checkTitle}
            </p>
            <ul className="mt-1.5 space-y-1 text-sm text-ink-black">
              {[copy.checkDirect, copy.checkEvidence, copy.checkTradeOff].map(
                (question) => (
                  <li key={question} className="flex items-start gap-2">
                    <span
                      aria-hidden="true"
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-jade"
                    />
                    {question}
                  </li>
                ),
              )}
            </ul>
          </div>
          {(finished.wentWell.length > 0 || finished.workOn.length > 0) && (
            <TranslatingText translating={translating}>
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                {finished.wentWell.length > 0 && (
                  <div>
                    <dt className="text-xs font-semibold text-jade-deep">
                      {copy.wentWell}
                    </dt>
                    <dd>
                      <ul className="mt-1 list-disc space-y-1 pl-4 text-ink-black">
                        {finished.wentWell.map((line, index) => (
                          <li key={index}>{line}</li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                )}
                {finished.workOn.length > 0 && (
                  <div>
                    <dt className="text-xs font-semibold text-text-base">
                      {copy.workOn}
                    </dt>
                    <dd>
                      <ul className="mt-1 list-disc space-y-1 pl-4 text-ink-black">
                        {finished.workOn.map((line, index) => (
                          <li key={index}>{line}</li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                )}
              </dl>
            </TranslatingText>
          )}
          {suggestLearned && (
            <p className="text-sm font-medium text-jade-deep">
              {copy.suggestLearned}
            </p>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {suggestLearned && (
          <button
            type="button"
            onClick={markLearned}
            disabled={isUpdating || offline || translating}
            title={hint}
            className={topicCardPrimaryActionClass}
          >
            <Check aria-hidden="true" className="h-3.5 w-3.5" />
            {copy.markLearned}
          </button>
        )}
        {quotaExhausted ? (
          <Link
            href="/study"
            title={t.study.item.practiceQuotaExhausted}
            className={startClass}
          >
            <Play aria-hidden="true" className="h-3.5 w-3.5" />
            {copy.start}
          </Link>
        ) : (
          <button
            type="button"
            onClick={start}
            disabled={startReviewSession.isStarting || offline || translating}
            title={hint}
            aria-busy={isStarting}
            aria-label={t.study.item.practiceLabel(title)}
            className={startClass}
          >
            {isStarting ? (
              <Loader2
                aria-hidden="true"
                className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none"
              />
            ) : (
              <Play aria-hidden="true" className="h-3.5 w-3.5" />
            )}
            {isStarting ? t.study.selection.starting : copy.start}
          </button>
        )}
        {/* Always optional: the topic can be marked learned without practice. */}
        {isActive && !suggestLearned && (
          <button
            type="button"
            onClick={markLearned}
            disabled={isUpdating || isStarting || offline || translating}
            title={hint}
            aria-label={t.study.item.markLearnedLabel(title)}
            className={topicCardTertiaryActionClass}
          >
            <Check aria-hidden="true" className="h-3.5 w-3.5" />
            {t.study.item.markLearnedShort}
          </button>
        )}
        {!isActive && (
          <span className="text-sm font-medium text-jade-deep">
            {copy.learned}
          </span>
        )}
      </div>
    </AppCard>
  );
}
