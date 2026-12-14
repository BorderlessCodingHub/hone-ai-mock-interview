"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter, useSearchParams } from "next/navigation";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { useAuth } from "@/features/auth/session-provider";
import { getStoredResumeId } from "@/features/auth/session-storage";
import { setStoredInterviewLevel } from "@/features/interview/lib/interview-setup-storage";
import { useInterviewLocale } from "@/features/interview-locale/use-interview-locale";
import { cn } from "@/lib/utils";

import { FirstRunFlow, type FlowExit } from "./first-run-flow";
import { theme } from "./first-run-theme";
import {
  levelForSeniority,
  readRecord,
  shouldAutoOpen,
  writeRecord,
  type FlowEntry,
  type QuestionnaireAnswers,
  type QuestionnaireRecord,
} from "./lib/questionnaire";
import { OnboardingTour } from "./onboarding-tour";
import { useOnboardingTutorial } from "./use-onboarding-tutorial";

/** Dashboard links that open the flow (sidebar "How to use", Profile). */
export const HOW_TO_USE_HREF = "/dashboard?tour=1";
export const REDO_ANSWERS_HREF = "/dashboard?onboarding=1";

function readStoredRecord(userId: string | undefined) {
  if (!userId || typeof window === "undefined") return null;
  return readRecord(window.localStorage, userId);
}

/**
 * Runs the dashboard's first-run experience in order: the first-run flow
 * (stories, questions, plan) and then the existing guided tour, which
 * waits for the flow to close. The flow opens on its own for a new account
 * (tour not done yet, no saved answers), from `?tour=1` (How to use: the
 * stories, then the tour) and from `?onboarding=1` (redo the answers).
 */
export function FirstRunGate({ dashboardReady }: { dashboardReady: boolean }) {
  const { user } = useAuth();
  const { t } = useAppLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const tutorial = useOnboardingTutorial();
  const { locale: interviewLocale, setLocale: setInterviewLocale } =
    useInterviewLocale();
  const [record, setRecord] = useState<QuestionnaireRecord | null>(() =>
    readStoredRecord(user?.id),
  );
  const [recordUserId, setRecordUserId] = useState(user?.id);
  const search = searchParams.toString();
  // The open flow, kept until it closes (saving the answers would
  // otherwise end the first run before its plan screen).
  const [entry, setEntry] = useState<FlowEntry | null>(null);
  const [closed, setClosed] = useState(false);
  const [closedSearch, setClosedSearch] = useState(search);

  // A new URL (How to use clicked again, ?onboarding=1) may reopen it.
  if (closedSearch !== search) {
    setClosedSearch(search);
    setClosed(false);
  }

  // Re-read the saved answers when the signed-in user changes.
  if (recordUserId !== user?.id) {
    setRecordUserId(user?.id);
    setRecord(readStoredRecord(user?.id));
  }

  const manualEntry: FlowEntry | null =
    searchParams.get("onboarding") === "1"
      ? "redo"
      : searchParams.get("tour") === "1"
        ? "howTo"
        : null;
  const requested: FlowEntry | null =
    manualEntry ??
    (user && shouldAutoOpen(tutorial.shouldRun, record) ? "firstRun" : null);
  if (requested && !closed && !entry) setEntry(requested);
  // Closing hides the flow until the URL asks for it again.
  const open = Boolean(user) && entry !== null && !closed;

  useEffect(() => {
    if (!open) return;
    const shell = document.querySelector<HTMLElement>(".app-shell");
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    shell?.setAttribute("inert", "");
    shell?.setAttribute("aria-hidden", "true");
    root.style.overflow = "hidden";
    return () => {
      shell?.removeAttribute("inert");
      shell?.removeAttribute("aria-hidden");
      root.style.overflow = previousOverflow;
    };
  }, [open]);

  function handleSave(
    answers: QuestionnaireAnswers,
    status: "completed" | "skipped",
  ) {
    if (!user) return;
    // Closing a redo keeps the answers saved before.
    if (status === "skipped" && record) return;
    const next: QuestionnaireRecord = {
      status,
      answers,
      updatedAt: new Date().toISOString(),
    };
    writeRecord(window.localStorage, user.id, next);
    setRecord(next);
    if (status !== "completed") return;
    // Prefill the new-session screen with what the answers tell us.
    if (answers.seniority) {
      setStoredInterviewLevel(levelForSeniority(answers.seniority));
    }
    if (answers.language && answers.language !== interviewLocale) {
      void setInterviewLocale(answers.language).catch(() => {});
    }
  }

  function handleExit(exit: FlowExit) {
    setClosed(true);
    setEntry(null);
    if (exit === "practice") {
      router.push(getStoredResumeId() ? "/practice/new" : "/practice");
    } else if (exit === "redo") {
      router.replace(REDO_ANSWERS_HREF, { scroll: false });
    } else if (entry === "redo") {
      router.replace("/dashboard", { scroll: false });
    }
    // "howTo" keeps ?tour=1, so the tour starts right after the stories.
  }

  return (
    <>
      {open &&
        entry &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={
              entry === "howTo"
                ? t.onboarding.stories.label
                : t.onboarding.quiz.label
            }
            className={cn(
              "manrope fixed inset-x-0 top-0 z-[70] flex h-[var(--app-height,100dvh)] flex-col overflow-hidden pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]",
              theme.surface,
            )}
          >
            <FirstRunFlow
              key={`${entry}:${search}`}
              entry={entry}
              userName={user?.name}
              initialAnswers={record?.answers}
              onSave={handleSave}
              onExit={handleExit}
            />
          </div>,
          document.body,
        )}
      {dashboardReady && !open && (
        <OnboardingTour
          shouldRun={tutorial.shouldRun}
          complete={tutorial.complete}
        />
      )}
    </>
  );
}
