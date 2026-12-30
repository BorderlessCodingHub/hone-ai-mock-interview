"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { useOfflineLock } from "@/lib/use-offline-lock";
import { AppShell } from "@/features/dashboard/app-shell";
import { EvaluationGuideLink } from "@/features/guide/evaluation-guide-link";
import { LevelExpectationCard } from "@/features/guide/level-expectation";
import { useAuth } from "@/features/auth/session-provider";
import { getStoredResumeId } from "@/features/auth/session-storage";
import { useInterviewLocale } from "@/features/interview-locale/use-interview-locale";
import {
  getStoredInterviewLevel,
  getStoredInterviewTurns,
  setStoredInterviewLevel,
  setStoredInterviewTurns,
} from "@/features/interview/lib/interview-setup-storage";
import { OpenInterviewDialog } from "@/features/interview/open-interview-dialog";
import { JobDescriptionField } from "@/features/practice/job-description-field";
import { useConfirmNewInterview } from "@/features/interview/use-confirm-new-interview";
import { SessionQuotaNotice } from "@/features/session-quota/session-quota-notice";
import { interviewApi } from "@/lib/api/interview";
import { useResume } from "@/lib/query/hooks/use-resume";
import { useSessionQuota } from "@/lib/query/hooks/use-session-quota";
import { useSessionsInfinite } from "@/lib/query/hooks/use-sessions-infinite";
import { ApiError } from "@/lib/api/client";
import { trackEvent } from "@/lib/analytics";
import { queryKeys } from "@/lib/query/keys";
import { cn } from "@/lib/utils";
import type { CreateSessionInput, InterviewLevel } from "@/types/interview";
import {
  MAX_INTERVIEW_TURNS,
  MAX_JOB_DESCRIPTION_LENGTH,
  MIN_INTERVIEW_TURNS,
} from "@/types/interview";
import { AppCard } from "@/components/app/app-card";
import { AppLoading } from "@/components/app/app-loading";
import { AppEmptyState } from "@/components/app/app-empty-state";
import { AppPageHeader } from "@/components/app/app-page-header";
import {
  AppErrorState,
  getErrorMessage,
} from "@/components/app/app-error-state";

const LEVELS: InterviewLevel[] = ["entry", "mid", "senior"];

function turnOptions(): number[] {
  const options: number[] = [];
  for (let n = MIN_INTERVIEW_TURNS; n <= MAX_INTERVIEW_TURNS; n++) {
    options.push(n);
  }
  return options;
}

const NEW_SESSION_QUOTA_NOTICE_ID = "new-session-quota-notice";

function NewSessionContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const resumeId = searchParams.get("resumeId") ?? getStoredResumeId() ?? "";
  const { fetchWithAuth } = useAuth();
  // The interview language goes with the new session; labels follow the
  // app language (`t`).
  const { locale } = useInterviewLocale();
  const { t } = useAppLocale();
  const { offline, hint: offlineHint } = useOfflineLock();
  const copy = t.practice;
  const queryClient = useQueryClient();
  const [level, setLevel] = useState<InterviewLevel>(
    () => getStoredInterviewLevel() ?? "mid",
  );
  const [turns, setTurns] = useState<number>(
    () => getStoredInterviewTurns() ?? MAX_INTERVIEW_TURNS,
  );
  const [jobDescription, setJobDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const resumeQuery = useResume(resumeId || null);
  const {
    data: quota,
    isError: isQuotaError,
    isLoading: isQuotaLoading,
    isSuccess: isQuotaSuccess,
    dataUpdatedAt: quotaUpdatedAt,
  } = useSessionQuota();
  const quotaExhausted = isQuotaSuccess && quota?.practice.remaining === 0;
  // Same list as /practice (shared cache): resuming never uses a slot.
  const { sessions } = useSessionsInfinite();
  const unfinishedSession = sessions.find((s) => !s.isFinished);
  const { confirmNewInterview, dialogProps: openInterviewDialogProps } =
    useConfirmNewInterview({
      sessions,
      onContinue: (id) => router.push(`/practice?sessionId=${id}`),
    });

  function handleLevelChange(nextLevel: InterviewLevel) {
    setLevel(nextLevel);
    setStoredInterviewLevel(nextLevel);
  }

  function handleTurnsChange(nextTurns: number) {
    setTurns(nextTurns);
    setStoredInterviewTurns(nextTurns);
  }

  function handleStart() {
    if (!resumeId) {
      toast.error(copy.newSession.missingResume);
      router.push("/practice");
      return;
    }
    if (resumeQuery.data?.status !== "ready") {
      toast.error(copy.newSession.resumeNotReady);
      return;
    }

    const trimmedJobDescription = jobDescription.trim();
    if (trimmedJobDescription.length > MAX_JOB_DESCRIPTION_LENGTH) {
      toast.error(copy.jobDescriptionTooLong(MAX_JOB_DESCRIPTION_LENGTH));
      return;
    }

    const body: CreateSessionInput = {
      resumeId,
      level,
      interviewLocale: locale,
      turns,
    };
    if (trimmedJobDescription) {
      body.jobDescription = trimmedJobDescription;
    }

    // With an interview still open, ask first what to do with it.
    confirmNewInterview(() => createSession(body));
  }

  async function createSession(body: CreateSessionInput) {
    setIsSubmitting(true);
    try {
      const { id } = await fetchWithAuth((token) =>
        interviewApi.createSession(body, token),
      );
      trackEvent({
        name: "practice_session_started",
        properties: {
          level: body.level,
          turns: body.turns,
          has_job_description: Boolean(body.jobDescription),
          job_description_length: body.jobDescription?.length ?? 0,
        },
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.sessionQuota });
      router.push(`/interview/${id}`);
    } catch (err) {
      toast.error(getErrorMessage(err, copy.newSession.createFailed));
      if (err instanceof ApiError && err.status === 429) {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.sessionQuota,
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  if (!resumeId) {
    return (
      <AppEmptyState
        headingLevel={1}
        title={copy.newSession.noResumeTitle}
        description={copy.newSession.noResumeDescription}
        action={
          <a
            href="/practice"
            className="inline-flex min-h-11 items-center rounded-full bg-jade-deep px-4 py-2 text-sm font-semibold text-white hover:bg-ink-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2"
          >
            {copy.newSession.chooseResume}
          </a>
        }
      />
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <AppPageHeader
        title={copy.newSession.title}
        description={
          resumeQuery.data ? (
            <>
              {copy.newSession.resumeLabel(resumeQuery.data.name)}
              {resumeQuery.data.status !== "ready" &&
                ` (${copy.newSession.resumeStatus[resumeQuery.data.status]})`}
            </>
          ) : undefined
        }
      />

      {resumeQuery.error && (
        <AppErrorState
          variant="inline"
          title={copy.newSession.resumeLoadFailedTitle}
          error={resumeQuery.error}
          fallbackMessage={copy.newSession.resumeLoadFailedMessage}
          onRetry={() => void resumeQuery.refetch()}
          isRetrying={resumeQuery.isFetching}
        />
      )}

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-ink-black">
          {copy.newSession.difficulty}
        </legend>
        <AppCard variant="mist" className="space-y-2 p-5">
          {LEVELS.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => handleLevelChange(value)}
              aria-pressed={level === value}
              className={cn(
                "flex min-h-11 w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2",
                level === value
                  ? "border-jade bg-jade-pale"
                  : "border-border-hairline bg-paper-white hover:bg-fog-white",
              )}
            >
              <span className="font-medium text-ink-black">
                {copy.levels[value]}
              </span>
            </button>
          ))}
        </AppCard>
        <LevelExpectationCard level={level} className="mt-3" />
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-ink-black">
          {copy.numberOfTurns}
        </legend>
        <AppCard variant="mist" className="flex flex-wrap gap-2 p-5">
          {turnOptions().map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => handleTurnsChange(option)}
              aria-pressed={turns === option}
              className={cn(
                "min-h-11 min-w-11 cursor-pointer rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2",
                turns === option
                  ? "border-jade bg-jade-pale text-jade-deep"
                  : "border-border-hairline bg-paper-white text-ink-black hover:bg-fog-white",
              )}
            >
              {option}
            </button>
          ))}
        </AppCard>
      </fieldset>

      <JobDescriptionField
        id="job-description"
        variant="page"
        value={jobDescription}
        onChange={setJobDescription}
      />

      <SessionQuotaNotice
        id={NEW_SESSION_QUOTA_NOTICE_ID}
        kind="practice"
        bucket={quota?.practice}
        isError={isQuotaError}
        isLoading={isQuotaLoading}
        dataUpdatedAt={quotaUpdatedAt}
        continueAction={
          unfinishedSession
            ? { href: `/practice?sessionId=${unfinishedSession.id}` }
            : null
        }
      />
      <button
        type="button"
        onClick={handleStart}
        aria-describedby={
          quotaExhausted ? NEW_SESSION_QUOTA_NOTICE_ID : undefined
        }
        title={offlineHint}
        disabled={
          offline ||
          isSubmitting ||
          resumeQuery.isLoading ||
          Boolean(resumeQuery.error) ||
          resumeQuery.data?.status !== "ready" ||
          quotaExhausted
        }
        className="w-full rounded-full bg-jade-deep py-2.5 text-sm font-semibold text-white transition-colors hover:bg-ink-black disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2"
      >
        {isSubmitting ? copy.newSession.starting : copy.newSession.start}
      </button>
      <div className="flex justify-center">
        <EvaluationGuideLink />
      </div>
      <OpenInterviewDialog {...openInterviewDialogProps} />
    </div>
  );
}

export default function NewSessionPage() {
  const { t } = useAppLocale();
  return (
    <AppShell>
      <Suspense fallback={<AppLoading label={t.common.loading} />}>
        <NewSessionContent />
      </Suspense>
    </AppShell>
  );
}
