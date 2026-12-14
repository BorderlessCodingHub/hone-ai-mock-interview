"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, X } from "lucide-react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { getStoredResumeId } from "@/features/auth/session-storage";
import { cn } from "@/lib/utils";

import { EASE_OUT, screenVariants } from "./first-run-motion";
import { theme } from "./first-run-theme";
import { HowItWorksStories } from "./how-it-works-stories";
import {
  buildPlan,
  clearStep,
  flowScreens,
  isStepAnswered,
  QUESTION_STEPS,
  type FlowEntry,
  type QuestionnaireAnswers,
} from "./lib/questionnaire";
import { PlanScreen } from "./plan-screen";
import { FOCUS_RING, QuestionnaireStep } from "./questionnaire-step";

/** How the flow ended, for the dashboard to act on. */
export type FlowExit =
  /** Closed or done: back to the dashboard (and its tour). */
  | "dashboard"
  /** "Start my first practice", or Resumes when there is none yet. */
  | "practice"
  /** "Redo my answers" from the stories (How to use). */
  | "redo";

type FirstRunFlowProps = {
  entry: FlowEntry;
  userName?: string;
  initialAnswers?: QuestionnaireAnswers;
  /** Saves the answers when the questions end (finished or closed). */
  onSave: (
    answers: QuestionnaireAnswers,
    status: "completed" | "skipped",
  ) => void;
  onExit: (exit: FlowExit) => void;
};

const ICON_BUTTON =
  "inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors";
const PILL =
  "manrope inline-flex min-h-14 cursor-pointer items-center justify-center rounded-full px-6 text-base font-semibold transition-[background-color,color,transform] duration-100 active:scale-[0.98] disabled:cursor-not-allowed disabled:active:scale-100";

/**
 * The first-run flow, full screen over the dashboard: the "How it works"
 * stories, one question per screen and the plan. Which screens show
 * depends on `entry` (see flowScreens).
 */
export function FirstRunFlow({
  entry,
  userName,
  initialAnswers,
  onSave,
  onExit,
}: FirstRunFlowProps) {
  const { t } = useAppLocale();
  const copy = t.onboarding.quiz;
  const reducedMotion = useReducedMotion() ?? false;
  const screens = useMemo(() => flowScreens(entry), [entry]);
  const [index, setIndex] = useState(0);
  // The plan's button opens Resumes until there is one to practice with.
  const [needsResume] = useState(() => getStoredResumeId() === null);
  const [direction, setDirection] = useState(1);
  const [answers, setAnswers] = useState<QuestionnaireAnswers>(
    initialAnswers ?? {},
  );
  const baseId = useId();
  const savedRef = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const screen = screens[index];
  const headingId = `${baseId}-heading-${index}`;
  const questionIndex =
    screen.kind === "question" ? QUESTION_STEPS.indexOf(screen.step) : -1;
  const progress =
    screen.kind === "plan" ? 1 : (questionIndex + 1) / QUESTION_STEPS.length;
  const firstQuestionIndex = screens.findIndex((s) => s.kind === "question");

  // Each new screen moves focus to its heading, so screen readers announce
  // it and Tab starts from the top.
  useEffect(() => {
    if (screen.kind === "stories") return;
    const frame = requestAnimationFrame(() => {
      document.getElementById(headingId)?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [headingId, screen.kind]);

  function go(next: number) {
    if (next < 0 || next >= screens.length) return;
    setDirection(next > index ? 1 : -1);
    setIndex(next);
    // Each screen starts at its top, not where the last one was scrolled.
    scrollRef.current?.scrollTo({ top: 0 });
  }

  function save(status: "completed" | "skipped", value = answers) {
    if (savedRef.current && status === "skipped") return;
    savedRef.current = true;
    onSave(value, status);
  }

  function advance(value = answers) {
    const next = screens[index + 1];
    if (next?.kind === "plan") save("completed", value);
    go(index + 1);
  }

  function skipStep() {
    if (screen.kind !== "question") return;
    const value = clearStep(answers, screen.step);
    setAnswers(value);
    advance(value);
  }

  function close() {
    if (screen.kind === "question") save("skipped");
    onExit("dashboard");
  }

  if (screen.kind === "stories") {
    const hasQuestions = screens.length > 1;
    return (
      <HowItWorksStories
        onDone={() => (hasQuestions ? go(index + 1) : onExit("dashboard"))}
        onClose={() => (hasQuestions ? go(index + 1) : onExit("dashboard"))}
        secondaryAction={
          entry === "stories"
            ? {
                label: t.onboarding.stories.redoProfile,
                onClick: () => onExit("redo"),
              }
            : undefined
        }
      />
    );
  }

  const canContinue =
    screen.kind === "question" && isStepAnswered(screen.step, answers);
  const showBack = index > firstQuestionIndex;

  return (
    <div
      className="relative flex h-full min-h-0 flex-col"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          close();
        }
      }}
    >
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 h-72",
          theme.glow,
        )}
      />

      <header
        className={cn(
          "relative mx-auto flex w-full max-w-xl shrink-0 items-center gap-2 px-2 pt-2",
          theme.header,
        )}
      >
        <button
          type="button"
          onClick={() => go(index - 1)}
          aria-label={copy.back}
          disabled={!showBack}
          className={cn(
            ICON_BUTTON,
            FOCUS_RING,
            theme.iconButton,
            !showBack && "invisible",
          )}
        >
          <ArrowLeft className="size-5" aria-hidden="true" />
        </button>
        <div
          role="progressbar"
          aria-label={copy.label}
          aria-valuemin={0}
          aria-valuemax={QUESTION_STEPS.length}
          aria-valuenow={Math.round(progress * QUESTION_STEPS.length)}
          aria-valuetext={
            screen.kind === "question"
              ? copy.progress(questionIndex + 1, QUESTION_STEPS.length)
              : t.onboarding.plan.eyebrow
          }
          className={cn(
            "h-2 flex-1 overflow-hidden rounded-full",
            theme.progressTrack,
          )}
        >
          <motion.span
            className={cn(
              "block h-full w-full origin-left rounded-full",
              theme.progressFill,
            )}
            initial={false}
            animate={{ scaleX: progress }}
            transition={
              reducedMotion
                ? { duration: 0 }
                : { duration: 0.3, ease: EASE_OUT }
            }
          />
        </div>
        <button
          type="button"
          onClick={close}
          aria-label={copy.close}
          className={cn(ICON_BUTTON, FOCUS_RING, theme.iconButton)}
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </header>

      <div
        ref={scrollRef}
        className="relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain"
      >
        <div className="relative mx-auto w-full max-w-xl px-5 pt-4 pb-6">
          {screen.kind === "question" && (
            <p
              className={cn(
                "manrope mb-3 text-[13px] font-semibold tracking-wide",
                theme.stepCount,
              )}
            >
              {copy.progress(questionIndex + 1, QUESTION_STEPS.length)}
            </p>
          )}
          <AnimatePresence mode="popLayout" initial={false} custom={direction}>
            <motion.div
              key={index}
              custom={direction}
              variants={screenVariants(reducedMotion)}
              initial="enter"
              animate="center"
              exit="exit"
            >
              {screen.kind === "question" ? (
                <QuestionnaireStep
                  step={screen.step}
                  answers={answers}
                  onChange={setAnswers}
                  headingId={headingId}
                />
              ) : (
                <PlanScreen
                  plan={buildPlan(answers)}
                  name={userName}
                  headingId={headingId}
                  needsResume={needsResume}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <footer
        className={cn(
          "relative shrink-0 pt-3 pb-[calc(0.75rem+var(--app-safe-bottom,env(safe-area-inset-bottom,0px)))]",
          theme.footer,
        )}
      >
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-x-0 -top-8 h-8 bg-linear-to-t to-transparent",
            theme.footerFade,
          )}
        />
        <div className="mx-auto w-full max-w-xl px-5">
          {screen.kind === "question" ? (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={skipStep}
                className={cn(PILL, "px-5", FOCUS_RING, theme.secondaryButton)}
              >
                {copy.skip}
              </button>
              <button
                type="button"
                onClick={() => advance()}
                disabled={!canContinue}
                className={cn(PILL, "flex-1", FOCUS_RING, theme.primaryButton)}
              >
                {copy.continue}
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              <button
                type="button"
                onClick={() => onExit("practice")}
                className={cn(PILL, "w-full", FOCUS_RING, theme.primaryButton)}
              >
                {needsResume
                  ? t.onboarding.plan.startWithUpload
                  : t.onboarding.plan.start}
              </button>
              <button
                type="button"
                onClick={() => onExit("dashboard")}
                className={cn(
                  PILL,
                  "min-h-12 w-full",
                  FOCUS_RING,
                  theme.secondaryButton,
                )}
              >
                {t.onboarding.plan.explore}
              </button>
            </div>
          )}
        </div>
      </footer>
    </div>
  );
}
