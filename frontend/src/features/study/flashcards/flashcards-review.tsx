"use client";

import {
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import {
  animate,
  AnimatePresence,
  motion,
  useReducedMotion,
} from "motion/react";
import { ArrowLeft, Check, Layers, NotebookPen, X } from "lucide-react";
import { toast } from "sonner";

import { AppCard } from "@/components/app/app-card";
import {
  AppEmptyState,
  appEmptyStateActionClass,
} from "@/components/app/app-empty-state";
import {
  AppErrorState,
  getErrorMessage,
} from "@/components/app/app-error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import {
  ContentTranslationAnnouncer,
  ContentTranslationNotice,
} from "@/features/study/content-translation-ui";
import { useContentTranslation } from "@/lib/query/hooks/use-content-translation";
import {
  useAnswerFlashcard,
  useFlashcards,
} from "@/lib/query/hooks/use-flashcards";
import { useReviewItems } from "@/lib/query/hooks/use-review-items";
import { cn } from "@/lib/utils";
import type {
  FlashcardResult,
  FlashcardSchedule,
  ListFlashcardsResponse,
} from "@/types/flashcards";

import {
  buildDeck,
  earliestDue,
  formatNextReview,
  initialSession,
  parseFlashcardsSource,
  sessionCounts,
  sessionReducer,
  type SessionAnswer,
} from "./flashcard-deck";
import {
  FlashcardDeckView,
  type FlashcardDeckHandle,
} from "./flashcard-deck-view";
import {
  trackFlashcardAnswered,
  trackFlashcardsOpened,
  trackFlashcardsSessionCompleted,
} from "./flashcards-analytics";

const backLinkClass =
  "manrope -ml-1 inline-flex min-h-11 items-center gap-1.5 rounded-full px-1 text-sm font-medium text-jade-deep transition-colors hover:text-ink-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade-deep motion-reduce:transition-none";

const answerButtonClass =
  "manrope inline-flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-full px-3 text-[0.95rem] font-semibold whitespace-nowrap sm:px-5 sm:text-base transition-[background-color,color,transform] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100";

/** Loads the due cards and the topics they come from, then runs a session. */
export function FlashcardsReview() {
  const { t } = useAppLocale();
  const copy = t.study.flashcards;
  const itemsQuery = useReviewItems("all");
  // After a language switch the topics are re-fetched in the new language.
  const translation = useContentTranslation(itemsQuery);
  const flashcardsQuery = useFlashcards();
  // The deck of this visit: answers must not reshuffle it mid-session.
  const [snapshot, setSnapshot] = useState<ListFlashcardsResponse | null>(null);
  // Only from a fetch made on this visit, never a cached list from before.
  if (
    snapshot === null &&
    flashcardsQuery.data &&
    flashcardsQuery.isFetchedAfterMount
  ) {
    setSnapshot(flashcardsQuery.data);
  }

  if (
    itemsQuery.isLoading ||
    (!snapshot && !flashcardsQuery.error && flashcardsQuery.isFetching) ||
    (!snapshot && flashcardsQuery.isLoading)
  ) {
    return (
      <Shell>
        <div className="space-y-4" aria-hidden="true">
          <Skeleton className="h-2 w-full rounded-full" />
          <Skeleton className="h-80 w-full rounded-3xl" />
          <Skeleton className="h-14 w-full rounded-full" />
        </div>
      </Shell>
    );
  }

  const error =
    (itemsQuery.error && !translation.failed ? itemsQuery.error : null) ??
    (snapshot ? null : flashcardsQuery.error);
  if (error || !snapshot) {
    return (
      <AppErrorState
        title={copy.loadError}
        error={error}
        onRetry={() => {
          void itemsQuery.refetch();
          void flashcardsQuery.refetch();
        }}
        isRetrying={itemsQuery.isFetching || flashcardsQuery.isFetching}
        backHref="/study"
        backLabel={copy.back}
        headingLevel={1}
        className="min-h-[55vh]"
      />
    );
  }

  const items = itemsQuery.data?.reviewItems ?? [];
  if (items.length === 0) {
    return (
      <Shell>
        <AppEmptyState
          headingLevel={1}
          icon={<Layers className="h-5 w-5" />}
          title={copy.empty.title}
          description={copy.empty.description}
          action={
            <Link href="/study" className={appEmptyStateActionClass}>
              {copy.empty.action}
            </Link>
          }
        />
      </Shell>
    );
  }

  return (
    <Shell>
      <ContentTranslationAnnouncer translation={translation} />
      <ContentTranslationNotice translation={translation} />
      <FlashcardSession
        snapshot={snapshot}
        items={items}
        translating={translation.translating}
      />
    </Shell>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const { t } = useAppLocale();
  const copy = t.study.flashcards;
  return (
    <div className="mx-auto max-w-xl space-y-5 pb-6">
      <Link href="/study" className={backLinkClass}>
        <ArrowLeft aria-hidden="true" className="h-4 w-4" />
        {copy.back}
      </Link>
      {children}
    </div>
  );
}

function FlashcardSession({
  snapshot,
  items,
  translating,
}: {
  snapshot: ListFlashcardsResponse;
  items: NonNullable<ReturnType<typeof useReviewItems>["data"]>["reviewItems"];
  translating: boolean;
}) {
  const { t, locale } = useAppLocale();
  const copy = t.study.flashcards;
  // Text follows the (translated) items; the order and due cards do not.
  const deck = useMemo(
    () => buildDeck(snapshot.cards, items, copy.front, copy.argumentParts),
    [snapshot.cards, items, copy.front, copy.argumentParts],
  );
  const [state, dispatch] = useReducer(
    (
      current: ReturnType<typeof initialSession>,
      action: Parameters<typeof sessionReducer>[2],
    ) => sessionReducer(deck, current, action),
    undefined,
    initialSession,
  );
  const [answeredDue, setAnsweredDue] = useState<string[]>([]);
  const [startedAt] = useState(() => Date.now());
  const answerMutation = useAnswerFlashcard();
  const deckRef = useRef<FlashcardDeckHandle>(null);
  const summaryRef = useRef<HTMLHeadingElement>(null);
  const finished = deck.length > 0 && state.index >= deck.length;
  const card = deck[state.index];

  // Once per visit, with what the user found waiting.
  const openedRef = useRef(false);
  useEffect(() => {
    if (openedRef.current) return;
    openedRef.current = true;
    trackFlashcardsOpened(
      snapshot.dueCount,
      snapshot.totalCards,
      parseFlashcardsSource(
        new URLSearchParams(window.location.search).get("from"),
      ),
    );
  }, [snapshot]);

  const completedRef = useRef(false);
  useEffect(() => {
    if (!finished || completedRef.current) return;
    completedRef.current = true;
    trackFlashcardsSessionCompleted(state.answers, Date.now() - startedAt);
    summaryRef.current?.focus();
  }, [finished, state.answers, startedAt]);

  function flip() {
    if (!card || state.flipped) return;
    dispatch({ type: "flip" });
    // After the flip, focus the answer so it is read out.
    window.setTimeout(() => deckRef.current?.focusCard(), 0);
  }

  function answer(result: FlashcardResult) {
    if (!card || !state.flipped) return;
    dispatch({ type: "answer", result });
    answerMutation.mutate(
      { reviewItemId: card.reviewItemId, field: card.field, result },
      {
        onSuccess: ({ card: saved }: { card: FlashcardSchedule }) => {
          trackFlashcardAnswered(card.field, result, saved.intervalDays);
          if (saved.dueAt) setAnsweredDue((dates) => [...dates, saved.dueAt!]);
        },
        onError: (error) => {
          toast.error(copy.saveFailed, {
            description: getErrorMessage(error, copy.saveFailed, locale),
          });
        },
      },
    );
    window.setTimeout(() => deckRef.current?.focusCard(), 0);
  }

  // Desktop shortcuts: Space flips, 1 "didn't remember", 2 "remembered".
  const handlers = useRef({ flip, answer });
  useEffect(() => {
    handlers.current = { flip, answer };
  });
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      ) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target?.closest("input, textarea, select, [contenteditable='true']")
      ) {
        return;
      }
      if (event.key === " " || event.code === "Space") {
        // A focused button or link handles Space itself.
        if (target?.closest("button, a")) return;
        event.preventDefault();
        handlers.current.flip();
      } else if (event.key === "1") {
        handlers.current.answer("forgot");
      } else if (event.key === "2") {
        handlers.current.answer("remembered");
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  if (deck.length === 0) {
    return (
      <AllDone
        nextDueAt={snapshot.nextDueAt}
        showNudge={snapshot.noteCards === 0}
      />
    );
  }

  if (finished) {
    return (
      <SessionSummary
        ref={summaryRef}
        answers={state.answers}
        nextDueAt={earliestDue([...answeredDue, snapshot.nextDueAt])}
        showNudge={snapshot.noteCards === 0}
      />
    );
  }

  const done = state.index;
  const total = deck.length;
  const lastAnswer = state.answers.at(-1);

  return (
    <section aria-labelledby="flashcards-title" className="space-y-5">
      <header className="space-y-3">
        <div className="flex items-baseline justify-between gap-3">
          <h1
            id="flashcards-title"
            className="instrument-serif text-[1.75rem] leading-tight tracking-[-0.02em] text-ink-black sm:text-4xl"
          >
            {copy.title}
          </h1>
          <span
            className="manrope text-sm font-semibold tabular-nums text-ink-black"
            data-testid="flashcards-progress"
          >
            {copy.progress(Math.min(done + 1, total), total)}
          </span>
        </div>
        <ProgressBar
          done={done}
          total={total}
          label={copy.progressLabel(done, total)}
        />
      </header>

      <div className="relative pb-3">
        <FlashcardDeckView
          ref={deckRef}
          deck={deck}
          index={state.index}
          flipped={state.flipped}
          direction={state.direction}
          translating={translating}
          onFlip={flip}
          onAnswer={answer}
        />
        <RememberedBurst
          trigger={
            lastAnswer?.result === "remembered" ? state.answers.length : 0
          }
        />
      </div>

      {/* The answer, read out when the card flips. */}
      <p aria-live="polite" className="sr-only">
        {state.flipped && card ? card.back : ""}
      </p>

      <div className="space-y-3">
        {state.flipped ? (
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => answer("forgot")}
              className={cn(
                answerButtonClass,
                "border border-border-hairline bg-paper-white text-ink-black hover:bg-mist-gray",
              )}
            >
              <X aria-hidden="true" className="h-4 w-4" />
              {copy.forgot}
              <Kbd>1</Kbd>
            </button>
            <button
              type="button"
              onClick={() => answer("remembered")}
              className={cn(
                answerButtonClass,
                "bg-jade-deep text-paper-white hover:bg-ink-black",
              )}
            >
              <Check aria-hidden="true" className="h-4 w-4" />
              {copy.remembered}
              <Kbd inverted>2</Kbd>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={flip}
            className={cn(
              answerButtonClass,
              "w-full bg-jade-deep text-paper-white hover:bg-ink-black",
            )}
          >
            {copy.flip}
            <Kbd inverted>{locale === "pt" ? "Espaço" : "Space"}</Kbd>
          </button>
        )}
        <p className="manrope text-center text-xs text-text-base">
          <span className="sm:hidden">
            {state.flipped ? copy.swipeHint : copy.tapToFlip}
          </span>
          <span className="hidden sm:inline">{copy.keyboardHint}</span>
        </p>
      </div>
    </section>
  );
}

/** Keyboard hint, desktop only. */
function Kbd({
  children,
  inverted = false,
}: {
  children: ReactNode;
  inverted?: boolean;
}) {
  return (
    <kbd
      aria-hidden="true"
      className={cn(
        "manrope hidden rounded-md px-1.5 py-0.5 text-[0.7rem] font-semibold sm:inline",
        inverted
          ? "bg-paper-white/15 text-paper-white"
          : "bg-mist-gray text-text-base",
      )}
    >
      {children}
    </kbd>
  );
}

/** Animated with scaleX (transform only), not width. */
function ProgressBar({
  done,
  total,
  label,
}: {
  done: number;
  total: number;
  label: string;
}) {
  const reduced = useReducedMotion();
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
      className="h-2 w-full overflow-hidden rounded-full bg-mist-gray"
    >
      <motion.div
        className="h-full origin-left rounded-full bg-jade"
        initial={false}
        animate={{ scaleX: total === 0 ? 0 : done / total }}
        transition={
          reduced
            ? { duration: 0 }
            : { type: "spring", stiffness: 180, damping: 26 }
        }
      />
    </div>
  );
}

/** A short pop of a check mark after "Remembered". */
function RememberedBurst({ trigger }: { trigger: number }) {
  const { t } = useAppLocale();
  const reduced = useReducedMotion();
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
    >
      <AnimatePresence>
        {trigger > 0 && (
          <motion.div
            key={trigger}
            initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.4 }}
            animate={
              reduced
                ? { opacity: [0, 1, 0] }
                : { opacity: [0, 1, 1, 0], scale: [0.4, 1.12, 1, 0.9] }
            }
            transition={{
              duration: 0.75,
              ease: "easeOut",
              times: reduced ? undefined : [0, 0.35, 0.7, 1],
            }}
            className="manrope flex items-center gap-2 rounded-full bg-jade-deep px-4 py-2 text-sm font-semibold text-paper-white shadow-(--shadow-subtle)"
          >
            <Check className="h-4 w-4" />
            {t.study.flashcards.nice}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function NextReview({ nextDueAt }: { nextDueAt: string | null }) {
  const { t } = useAppLocale();
  const copy = t.study.flashcards;
  if (!nextDueAt) return null;
  return (
    <p
      className="manrope text-sm font-medium text-jade-deep"
      data-testid="flashcards-next-review"
    >
      {copy.summary.nextReview(
        formatNextReview(nextDueAt, new Date(), copy.when),
      )}
    </p>
  );
}

function NotesNudge() {
  const { t } = useAppLocale();
  const copy = t.study.flashcards.nudge;
  return (
    <div
      data-testid="flashcards-nudge"
      className="manrope flex items-start gap-3 rounded-2xl bg-mist-gray px-4 py-3 text-left text-sm text-ink-black"
    >
      <NotebookPen
        aria-hidden="true"
        className="mt-0.5 h-4 w-4 shrink-0 text-jade-deep"
      />
      <p className="min-w-0 flex-1 leading-relaxed">
        {copy.text}{" "}
        <Link
          href="/study"
          className="font-semibold text-jade-deep underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade-deep"
        >
          {copy.action}
        </Link>
      </p>
    </div>
  );
}

function AllDone({
  nextDueAt,
  showNudge,
}: {
  nextDueAt: string | null;
  showNudge: boolean;
}) {
  const { t } = useAppLocale();
  const copy = t.study.flashcards;
  return (
    <AppCard
      className="landing-jade-wash space-y-4 p-6 text-center sm:p-8"
      data-testid="flashcards-all-done"
    >
      <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-jade-mist text-jade-deep">
        <Check aria-hidden="true" className="h-5 w-5" />
      </div>
      <h1 className="instrument-serif text-[1.75rem] leading-tight text-ink-black sm:text-4xl">
        {copy.allDone.title}
      </h1>
      <p className="manrope text-sm text-text-base">
        {copy.allDone.description}
      </p>
      <NextReview nextDueAt={nextDueAt} />
      {showNudge && <NotesNudge />}
      <Link href="/study" className={appEmptyStateActionClass}>
        {copy.summary.backToStudy}
      </Link>
    </AppCard>
  );
}

function CountUp({ value }: { value: number }) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (reduced) {
      node.textContent = String(value);
      return;
    }
    const controls = animate(0, value, {
      duration: 0.9,
      ease: "easeOut",
      onUpdate: (latest) => {
        node.textContent = String(Math.round(latest));
      },
    });
    return () => controls.stop();
  }, [value, reduced]);
  return (
    <>
      <span ref={ref} aria-hidden="true">
        {reduced ? value : 0}
      </span>
      <span className="sr-only">{value}</span>
    </>
  );
}

const SessionSummary = function SessionSummary({
  ref,
  answers,
  nextDueAt,
  showNudge,
}: {
  ref: React.Ref<HTMLHeadingElement>;
  answers: SessionAnswer[];
  nextDueAt: string | null;
  showNudge: boolean;
}) {
  const { t } = useAppLocale();
  const copy = t.study.flashcards;
  const reduced = useReducedMotion();
  const counts = sessionCounts(answers);
  const stats = [
    {
      label: copy.summary.reviewed,
      value: counts.reviewed,
      tone: "text-ink-black",
    },
    {
      label: copy.summary.remembered,
      value: counts.remembered,
      tone: "text-jade-deep",
    },
    {
      label: copy.summary.forgot,
      value: counts.forgot,
      tone: "text-(--status-critical-foreground)",
    },
  ];
  return (
    <motion.div
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
    >
      <AppCard
        className="landing-jade-wash relative space-y-6 overflow-hidden p-6 text-center sm:p-8"
        data-testid="flashcards-summary"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-12 h-48 w-48 rounded-full bg-jade-mist/80 blur-2xl"
        />
        <div className="relative space-y-2">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-paper-white text-jade-deep shadow-(--shadow-subtle)">
            <Check aria-hidden="true" className="h-5 w-5" />
          </div>
          <h1
            ref={ref}
            tabIndex={-1}
            className="instrument-serif text-[1.75rem] leading-tight tracking-[-0.02em] text-ink-black focus:outline-none sm:text-4xl"
          >
            {copy.summary.title}
          </h1>
          <NextReview nextDueAt={nextDueAt} />
        </div>
        <dl className="relative grid grid-cols-3 gap-2">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="flex flex-col-reverse gap-2 rounded-2xl bg-paper-white px-2 py-4 shadow-(--shadow-subtle)"
            >
              <dt className="manrope text-xs font-medium text-text-base">
                {stat.label}
              </dt>
              <dd
                className={cn(
                  "instrument-serif text-4xl leading-none tabular-nums",
                  stat.tone,
                )}
              >
                <CountUp value={stat.value} />
              </dd>
            </div>
          ))}
        </dl>
        {showNudge && (
          <div className="relative">
            <NotesNudge />
          </div>
        )}
        <Link
          href="/study"
          className={cn(appEmptyStateActionClass, "relative")}
        >
          {copy.summary.backToStudy}
        </Link>
      </AppCard>
    </motion.div>
  );
};
