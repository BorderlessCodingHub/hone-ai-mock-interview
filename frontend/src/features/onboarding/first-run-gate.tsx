"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { useAuth } from "@/features/auth/session-provider";
import { getStoredResumeId } from "@/features/auth/session-storage";
import { setStoredInterviewLevel } from "@/features/interview/lib/interview-setup-storage";
import { useInterviewLocale } from "@/features/interview-locale/use-interview-locale";

import { FirstRunDialog } from "./first-run-dialog";
import { FirstRunFlow, type FlowExit } from "./first-run-flow";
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

/** Dashboard links that open the flow or the tour (sidebar, Profile). */
export const HOW_TO_USE_HREF = "/dashboard?tour=1";
export const REDO_ANSWERS_HREF = "/dashboard?onboarding=1";
export const REPLAY_STORIES_HREF = "/dashboard?stories=1";

function readStoredRecord(userId: string | undefined) {
  if (!userId || typeof window === "undefined") return null;
  return readRecord(window.localStorage, userId);
}

/**
 * Runs the dashboard's first-run experience in order: the first-run flow
 * (stories, questions, plan) and then the tour stories, which
 * waits for the flow to close. The flow opens on its own for a new account
 * (tour not done yet, no saved answers), from `?onboarding=1` (redo the
 * answers) and from `?stories=1` (replay the stories). How to use
 * (`?tour=1`) opens only the tour, at its first step.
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
      : searchParams.get("stories") === "1"
        ? "stories"
        : null;
  const requested: FlowEntry | null =
    manualEntry ??
    (user && shouldAutoOpen(tutorial.shouldRun, record) ? "firstRun" : null);
  if (requested && !closed && !entry) setEntry(requested);
  // Closing hides the flow until the URL asks for it again.
  const open = Boolean(user) && entry !== null && !closed;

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
      router.push(getStoredResumeId() ? "/practice/new" : "/resumes");
    } else if (exit === "redo") {
      router.replace(REDO_ANSWERS_HREF, { scroll: false });
    } else if (entry === "redo" || entry === "stories") {
      router.replace("/dashboard", { scroll: false });
    }
  }

  return (
    <>
      {open && entry && (
        <FirstRunDialog
          label={
            entry === "stories"
              ? t.onboarding.stories.label
              : t.onboarding.quiz.label
          }
        >
          <FirstRunFlow
            key={`${entry}:${search}`}
            entry={entry}
            userName={user?.name}
            initialAnswers={record?.answers}
            onSave={handleSave}
            onExit={handleExit}
          />
        </FirstRunDialog>
      )}
      {dashboardReady && !open && (
        <OnboardingTour
          // A new URL (How to use clicked again) may replay it.
          key={search}
          shouldRun={tutorial.shouldRun}
          complete={tutorial.complete}
        />
      )}
    </>
  );
}
