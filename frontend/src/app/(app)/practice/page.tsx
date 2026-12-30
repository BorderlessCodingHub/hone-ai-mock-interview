"use client";

import { Suspense, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import {
  Clock,
  Plus,
  Loader2,
  AlertCircle,
  Dumbbell,
  ChevronUp,
  ChevronDown,
  MessageSquare,
  Trash2,
  PanelLeftClose,
} from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { AppLoading } from "@/components/app/app-loading";
import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { useOfflineLock } from "@/lib/use-offline-lock";
import { formatDate } from "@/features/app-locale/lib/format";
import { AppShell } from "@/features/dashboard/app-shell";
import { useAuth } from "@/features/auth/session-provider";
import { InterviewLocaleSelector } from "@/features/interview-locale/interview-locale-selector";
import { useInterviewLocale } from "@/features/interview-locale/use-interview-locale";
import { useResumes } from "@/lib/query/hooks/use-resumes";
import { useSessionsInfinite } from "@/lib/query/hooks/use-sessions-infinite";
import { useSessionQuota } from "@/lib/query/hooks/use-session-quota";
import { useDeleteSession } from "@/lib/query/hooks/use-delete-session";
import { interviewApi } from "@/lib/api/interview";
import { ApiError } from "@/lib/api/client";
import { trackEvent } from "@/lib/analytics";
import { EndedEarlyBadge } from "@/features/interview/ended-early-badge";
import { InterviewChat } from "@/features/interview/interview-chat";
import { OpenInterviewDialog } from "@/features/interview/open-interview-dialog";
import { JobDescriptionField } from "@/features/practice/job-description-field";
import { EvaluationGuideLink } from "@/features/guide/evaluation-guide-link";
import { LevelExpectationCard } from "@/features/guide/level-expectation";
import { PracticePanelRail } from "@/features/practice/practice-panel-rail";
import {
  getStoredPracticePanelCollapsed,
  setStoredPracticePanelCollapsed,
} from "@/features/practice/practice-panel-storage";
import { Tooltip } from "@/components/ui/tooltip";
import { useConfirmNewInterview } from "@/features/interview/use-confirm-new-interview";
import { SessionQuotaNotice } from "@/features/session-quota/session-quota-notice";
import { toDisplayTurns } from "@/features/interview/lib/display-turns";
import { queryKeys } from "@/lib/query/keys";
import { cn } from "@/lib/utils";
import type { CreateSessionInput, InterviewLevel } from "@/types/interview";
import {
  MAX_INTERVIEW_TURNS,
  MAX_JOB_DESCRIPTION_LENGTH,
  MIN_INTERVIEW_TURNS,
} from "@/types/interview";
import {
  getStoredResumeId,
  setStoredResumeId,
} from "@/features/auth/session-storage";
import {
  getStoredInterviewLevel,
  getStoredInterviewTurns,
  setStoredInterviewLevel,
  setStoredInterviewTurns,
} from "@/features/interview/lib/interview-setup-storage";
import { AppEmptyState } from "@/components/app/app-empty-state";
import { MobilePanelToggle } from "@/components/app/mobile-panel-toggle";
import { getErrorMessage } from "@/components/app/app-error-state";

const LEVELS: InterviewLevel[] = ["entry", "mid", "senior"];

const PRACTICE_QUOTA_NOTICE_ID = "practice-quota-notice";

function PracticeContent() {
  const { getAccessToken } = useAuth();
  // The interview language (sent with the new session); the labels below
  // follow the app language (`t`).
  const { locale } = useInterviewLocale();
  const { t, locale: appLocale } = useAppLocale();
  const { offline, hint: offlineHint } = useOfflineLock();
  const copy = t.practice;
  const queryClient = useQueryClient();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [activeResumeId, setActiveResumeId] = useState<string | null>(() =>
    getStoredResumeId(),
  );
  const [level, setLevel] = useState<InterviewLevel>(
    () => getStoredInterviewLevel() ?? "mid",
  );
  const [turns, setTurns] = useState<number>(
    () => getStoredInterviewTurns() ?? 10,
  );

  function handleLevelChange(nextLevel: InterviewLevel) {
    setLevel(nextLevel);
    setStoredInterviewLevel(nextLevel);
  }

  function handleTurnsChange(nextTurns: number) {
    setTurns(nextTurns);
    setStoredInterviewTurns(nextTurns);
  }

  function handleIncreaseTurns() {
    handleTurnsChange(Math.min(MAX_INTERVIEW_TURNS, turns + 1));
  }

  function handleDecreaseTurns() {
    handleTurnsChange(Math.max(MIN_INTERVIEW_TURNS, turns - 1));
  }
  const [jobDescription, setJobDescription] = useState("");
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [isCreatingSession, setIsCreatingSession] = useState(false);
  const [sessionPendingDelete, setSessionPendingDelete] = useState<
    string | null
  >(null);
  const deleteSession = useDeleteSession();

  const {
    data: resumesData,
    isPending: isLoadingResumes,
    error: resumesError,
  } = useResumes();
  const resumes = resumesData?.resumes ?? [];
  const readyResumes = resumes.filter((r) => r.status === "ready");

  const {
    sessions,
    isLoading: isLoadingSessions,
    error: sessionsError,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useSessionsInfinite();

  const {
    data: quota,
    isError: isQuotaError,
    isLoading: isQuotaLoading,
    isSuccess: isQuotaSuccess,
    dataUpdatedAt: quotaUpdatedAt,
  } = useSessionQuota();
  const quotaExhausted = isQuotaSuccess && quota?.practice.remaining === 0;
  // Newest interview still in progress: resuming it never uses a slot.
  const unfinishedSession = sessions.find((s) => !s.isFinished);
  const { confirmNewInterview, dialogProps: openInterviewDialogProps } =
    useConfirmNewInterview({
      sessions,
      onContinue: (id) => handleSelectSession(id),
    });

  const querySessionId = searchParams.get("sessionId");

  const resolvedResumeId = useMemo(() => {
    if (readyResumes.length === 0) {
      return activeResumeId;
    }

    if (activeResumeId && readyResumes.some((r) => r.id === activeResumeId)) {
      return activeResumeId;
    }

    const stored = getStoredResumeId();
    if (stored && readyResumes.some((r) => r.id === stored)) {
      return stored;
    }

    return readyResumes[0]?.id ?? null;
  }, [activeResumeId, readyResumes]);

  const resolvedSessionId = useMemo(() => {
    if (querySessionId) {
      return querySessionId;
    }

    if (activeSessionId) {
      return activeSessionId;
    }

    return sessions[0]?.id ?? null;
  }, [activeSessionId, querySessionId, sessions]);

  // Phones stack this panel above the chat. It starts collapsed whenever a
  // conversation is on screen so the transcript and composer get the height.
  const [mobilePanelOpen, setMobilePanelOpen] = useState<boolean | null>(null);
  const isMobilePanelOpen = mobilePanelOpen ?? !resolvedSessionId;

  // From lg up the panel is a column beside the chat that folds into a slim
  // rail. This page renders on the client only (useSearchParams under
  // Suspense), so the stored choice applies on the first paint, no flash.
  const [panelCollapsed, setPanelCollapsed] = useState(() =>
    getStoredPracticePanelCollapsed(),
  );
  // Collapsing only makes sense with a conversation on screen: the empty
  // state needs the setup, so it forces the panel open. While the sessions
  // load, keep the stored choice instead of opening and closing it again.
  const canCollapsePanel =
    !sessionsError && (Boolean(resolvedSessionId) || isLoadingSessions);
  const isPanelCollapsed = panelCollapsed && canCollapsePanel;
  const panelScrollRef = useRef<HTMLDivElement>(null);
  const collapseButtonRef = useRef<HTMLButtonElement>(null);
  const railExpandButtonRef = useRef<HTMLButtonElement>(null);
  const panelHeadingRef = useRef<HTMLHeadingElement>(null);
  const startButtonRef = useRef<HTMLButtonElement>(null);
  const historyHeadingRef = useRef<HTMLDivElement>(null);

  function updatePanelCollapsed(collapsed: boolean) {
    // Commit now so focus can move to an element of the new layout.
    flushSync(() => setPanelCollapsed(collapsed));
    setStoredPracticePanelCollapsed(collapsed);
  }

  function handleCollapsePanel() {
    updatePanelCollapsed(true);
    railExpandButtonRef.current?.focus();
  }

  /**
   * Opens the panel from the rail and moves focus to the part asked for:
   * the setup ("Start new practice", so starting is one key away after a
   * look at the settings), the history, or back to the collapse button.
   */
  function handleExpandPanel(target?: "setup" | "history") {
    updatePanelCollapsed(false);
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const behavior: ScrollBehavior = reduceMotion ? "auto" : "smooth";

    if (target === "history") {
      const heading = historyHeadingRef.current;
      heading?.focus({ preventScroll: true });
      heading?.scrollIntoView({ block: "start", behavior });
      return;
    }

    if (target === "setup") {
      const start = startButtonRef.current;
      if (start && !start.disabled) {
        start.focus({ preventScroll: true });
        start.scrollIntoView({ block: "nearest", behavior });
      } else {
        // Can't start right now (offline, no CV, no sessions left): show
        // the setup from the top, where the reason is.
        panelScrollRef.current?.scrollTo({ top: 0, behavior });
        panelHeadingRef.current?.focus({ preventScroll: true });
      }
      return;
    }

    collapseButtonRef.current?.focus();
  }

  // Collapsed row on phones. With a conversation on screen it describes that
  // session (otherwise "10 turns" sat next to "Turn 4 / 6"); with none, the
  // setup the next practice will use.
  const openSession = sessions.find((s) => s.id === resolvedSessionId);
  const shortLevel = (value: InterviewLevel) => copy.levels[value];
  const activeResumeName = openSession
    ? openSession.resumeName
    : readyResumes.find((r) => r.id === resolvedResumeId)?.name;
  const setupSummary = (
    openSession
      ? [
          shortLevel(openSession.level),
          copy.turnsCount(
            toDisplayTurns(openSession.turnCount, openSession.maxTurns)
              .maxTurns,
          ),
        ]
      : [locale.toUpperCase(), shortLevel(level), copy.turnsCount(turns)]
  )
    .filter(Boolean)
    .join(" · ");

  function handleStartNewInterview() {
    if (!resolvedResumeId) {
      toast.error(copy.panel.selectResumeFirst);
      return;
    }

    const trimmedJobDescription = jobDescription.trim();
    if (trimmedJobDescription.length > MAX_JOB_DESCRIPTION_LENGTH) {
      toast.error(copy.jobDescriptionTooLong(MAX_JOB_DESCRIPTION_LENGTH));
      return;
    }

    const body: CreateSessionInput = {
      resumeId: resolvedResumeId,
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
    const token = await getAccessToken();
    if (!token) {
      toast.error(copy.notAuthenticated);
      return;
    }

    setIsCreatingSession(true);
    try {
      const { id } = await interviewApi.createSession(body, token);

      trackEvent({
        name: "practice_session_started",
        properties: {
          level: body.level,
          turns: body.turns,
          has_job_description: Boolean(body.jobDescription),
          job_description_length: body.jobDescription?.length ?? 0,
        },
      });
      toast.success(copy.panel.sessionCreated);

      // Invalidate query to refresh list
      void queryClient.invalidateQueries({ queryKey: queryKeys.sessions });
      void queryClient.invalidateQueries({ queryKey: queryKeys.sessionQuota });

      // Select the new session
      setActiveSessionId(id);
      setMobilePanelOpen(false);
      router.push(`/practice?sessionId=${id}`);
    } catch (err) {
      toast.error(getErrorMessage(err, copy.panel.createFailed));
      if (err instanceof ApiError && err.status === 429) {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.sessionQuota,
        });
      }
      console.error(err);
    } finally {
      setIsCreatingSession(false);
    }
  }

  function handleSelectSession(id: string) {
    setActiveSessionId(id);
    setMobilePanelOpen(false);
    router.push(`/practice?sessionId=${id}`);
  }

  async function handleLoadMore() {
    const result = await fetchNextPage();
    if (result.isError) {
      toast.error(getErrorMessage(result.error, copy.panel.loadMoreFailed));
    }
  }

  function handleConfirmDelete() {
    if (!sessionPendingDelete) return;
    const id = sessionPendingDelete;
    setSessionPendingDelete(null);

    deleteSession.mutate(id, {
      onSuccess: () => {
        if (resolvedSessionId === id) {
          setActiveSessionId(null);
          router.push("/practice");
        }
      },
    });
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden lg:flex-row doc-scroll:h-auto doc-scroll:overflow-visible">
      {/* Lateral Panel */}
      {/* Phones and portrait tablets stack this panel above the chat. Open,
          it takes the whole pane (the chat steps aside) instead of squeezing
          the transcript and composer into a sliver; collapsed, it is a
          single summary row that opens it on tap. */}
      <aside
        id="practice-panel"
        // Collapsed, it folds away while typing with the phone keyboard up
        // (index.css), like the top bar.
        data-practice-summary={isMobilePanelOpen ? undefined : ""}
        data-panel-collapsed={isPanelCollapsed ? "" : undefined}
        // From lg up the width animates between the column and the rail; the
        // inner scroller keeps its full width and is clipped meanwhile, so
        // the panel's content never reflows mid-transition.
        className={cn(
          "flex min-h-0 w-full shrink-0 flex-col overflow-y-auto overscroll-contain border-b border-border-hairline bg-fog-white lg:h-full lg:w-80 lg:flex-row lg:overflow-hidden lg:border-r lg:border-b-0 lg:motion-safe:transition-[width] lg:motion-safe:duration-200 lg:motion-safe:ease-out doc-scroll:overflow-visible",
          isMobilePanelOpen && "max-lg:flex-1 max-lg:border-b-0",
          isPanelCollapsed && "lg:w-14",
        )}
      >
        {isPanelCollapsed && (
          <PracticePanelRail
            title={copy.panel.title}
            label={copy.panel.railLabel}
            expandLabel={copy.panel.expand}
            newPracticeLabel={copy.panel.startNew}
            historyLabel={copy.history.title}
            controls="practice-panel"
            onExpand={() => handleExpandPanel()}
            onNewPractice={() => handleExpandPanel("setup")}
            onHistory={() => handleExpandPanel("history")}
            expandButtonRef={railExpandButtonRef}
          />
        )}
        {/* Phones: `contents`, so the aside itself stays the scroller as
            before. From lg: the panel's own scroller at the column width. */}
        <div
          ref={panelScrollRef}
          className={cn(
            "max-lg:contents lg:flex lg:h-full lg:w-[calc(20rem-1px)] lg:shrink-0 lg:flex-col lg:overflow-y-auto lg:overscroll-contain",
            isPanelCollapsed && "lg:hidden",
          )}
        >
          <div
            className={cn(
              "shrink-0 space-y-4 border-b border-border-hairline p-4",
              !isMobilePanelOpen && "max-lg:space-y-0 max-lg:py-0.5",
            )}
          >
            <div className="relative flex min-h-11 items-center gap-2 text-ink-black lg:min-h-0">
              <Dumbbell className="h-5 w-5 shrink-0" aria-hidden="true" />
              <h1
                ref={panelHeadingRef}
                tabIndex={-1}
                className={cn(
                  "text-sm font-semibold focus:outline-none",
                  !isMobilePanelOpen && "max-lg:sr-only",
                )}
              >
                {copy.panel.title}
              </h1>
              {canCollapsePanel && (
                <Tooltip label={copy.panel.collapse} side="bottom">
                  <button
                    ref={collapseButtonRef}
                    type="button"
                    aria-label={copy.panel.collapse}
                    aria-expanded={true}
                    aria-controls="practice-panel"
                    onClick={handleCollapsePanel}
                    className="-my-1.5 -mr-1.5 ml-auto hidden size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-text-base transition-colors hover:bg-mist-gray hover:text-ink-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2 lg:inline-flex"
                  >
                    <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
                  </button>
                </Tooltip>
              )}
              {!isMobilePanelOpen && (
                <p className="flex min-w-0 flex-1 items-baseline text-xs text-text-base lg:hidden">
                  {activeResumeName && (
                    <span className="min-w-0 truncate font-semibold text-ink-black">
                      {activeResumeName}
                    </span>
                  )}
                  <span className="shrink-0 whitespace-pre">
                    {activeResumeName ? ` · ${setupSummary}` : setupSummary}
                  </span>
                </p>
              )}
              <MobilePanelToggle
                open={isMobilePanelOpen}
                onToggle={() => setMobilePanelOpen(!isMobilePanelOpen)}
                controls="practice-panel-body"
                label={copy.panel.toggleLabel}
                hideText={resolvedSessionId ? copy.panel.backToChat : undefined}
                // Collapsed, the whole summary row is the tap target.
                className={cn(
                  !isMobilePanelOpen && "after:absolute after:inset-0",
                )}
              />
            </div>

            <div
              id="practice-panel-body"
              className={cn("space-y-4", !isMobilePanelOpen && "max-lg:hidden")}
            >
              {/* Active CV Selector */}
              <div className="space-y-1.5">
                <label
                  htmlFor="practice-resume"
                  className="text-xs font-semibold text-text-base"
                >
                  {copy.panel.activeResume}
                </label>
                {isLoadingResumes ? (
                  <div className="flex items-center gap-2 py-2 text-xs text-text-base">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    {copy.panel.loadingResumes}
                  </div>
                ) : resumesError ? (
                  <p
                    className="rounded-2xl bg-(--status-critical-surface) p-3 text-xs text-text-base"
                    role="alert"
                  >
                    {getErrorMessage(
                      resumesError,
                      copy.panel.resumesLoadFailed,
                    )}
                  </p>
                ) : readyResumes.length === 0 ? (
                  <div className="flex items-start gap-2 rounded-2xl bg-jade-pale p-3">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-jade-deep" />
                    <div className="text-[11px] font-medium text-jade-deep">
                      {copy.panel.noResumeBefore}{" "}
                      <Link
                        href="/resumes"
                        className="cursor-pointer rounded-sm py-3 font-bold underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2"
                      >
                        {copy.panel.noResumeLink}
                      </Link>{" "}
                      {copy.panel.noResumeAfter}
                    </div>
                  </div>
                ) : (
                  <div className="relative">
                    <select
                      id="practice-resume"
                      value={resolvedResumeId ?? ""}
                      onChange={(e) => {
                        setStoredResumeId(e.target.value);
                        setActiveResumeId(e.target.value);
                      }}
                      className="min-h-11 w-full cursor-pointer appearance-none truncate rounded-2xl border border-border-hairline bg-paper-white py-2 pl-3 pr-10 text-base font-medium text-ink-black md:min-h-0 md:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2"
                    >
                      {readyResumes.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      aria-hidden
                      className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-base"
                    />
                  </div>
                )}
              </div>

              <InterviewLocaleSelector />

              {/* Choose level */}
              <fieldset className="space-y-1.5">
                <legend className="text-xs font-semibold text-text-base">
                  {copy.panel.difficulty}
                </legend>
                <div className="grid grid-cols-3 gap-1">
                  {LEVELS.map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => handleLevelChange(value)}
                      aria-pressed={level === value}
                      className={cn(
                        "flex min-h-11 cursor-pointer flex-col items-center justify-center rounded-2xl border px-1 py-2 text-center transition-colors md:min-h-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2",
                        level === value
                          ? "border-jade bg-jade-pale font-semibold text-jade-deep"
                          : "border-border-hairline bg-paper-white text-ink-black hover:bg-mist-gray",
                      )}
                    >
                      <span className="text-xs">{copy.levels[value]}</span>
                    </button>
                  ))}
                </div>
                <LevelExpectationCard level={level} className="mt-2" />
              </fieldset>

              {/* Choose turns */}
              <div className="space-y-1.5">
                <span
                  id="practice-turns-label"
                  className="text-xs font-semibold text-text-base"
                >
                  {copy.numberOfTurns}
                </span>
                <div
                  role="group"
                  aria-labelledby="practice-turns-label"
                  className="flex items-center justify-between rounded-2xl border border-border-hairline bg-paper-white py-0.5 pr-1 pl-3 md:px-3 md:py-1.5"
                >
                  <span className="text-sm font-medium text-ink-black">
                    {copy.turnsCount(turns)}
                  </span>
                  {/* Row of 44px targets on touch screens, compact stack from md. */}
                  <div className="flex flex-row-reverse md:flex-col">
                    <button
                      type="button"
                      aria-label={copy.increaseTurns}
                      disabled={turns >= MAX_INTERVIEW_TURNS}
                      onClick={handleIncreaseTurns}
                      className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-text-base md:size-auto md:rounded-none transition-colors hover:text-jade-deep disabled:pointer-events-none disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade"
                    >
                      <ChevronUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={copy.decreaseTurns}
                      disabled={turns <= MIN_INTERVIEW_TURNS}
                      onClick={handleDecreaseTurns}
                      className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-text-base md:size-auto md:rounded-none transition-colors hover:text-jade-deep disabled:pointer-events-none disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade"
                    >
                      <ChevronDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Optional target job: always open so people see it. */}
              <JobDescriptionField
                id="practice-job-description"
                value={jobDescription}
                onChange={setJobDescription}
              />

              {/* Start New Session CTA */}
              <SessionQuotaNotice
                id={PRACTICE_QUOTA_NOTICE_ID}
                kind="practice"
                bucket={quota?.practice}
                isError={isQuotaError}
                isLoading={isQuotaLoading}
                dataUpdatedAt={quotaUpdatedAt}
                continueAction={
                  unfinishedSession
                    ? {
                        onClick: () =>
                          handleSelectSession(unfinishedSession.id),
                      }
                    : null
                }
              />
              {/* From lg up the panel scrolls on its own: the start button
                  sticks to its bottom edge so it is reachable without
                  scrolling on short laptop screens. */}
              <div className="space-y-2 lg:sticky lg:bottom-0 lg:z-10 lg:-mx-4 lg:-mb-4 lg:border-t lg:border-border-hairline lg:bg-fog-white lg:px-4 lg:py-3">
                <button
                  ref={startButtonRef}
                  type="button"
                  aria-describedby={
                    quotaExhausted ? PRACTICE_QUOTA_NOTICE_ID : undefined
                  }
                  title={offlineHint}
                  disabled={
                    offline ||
                    isCreatingSession ||
                    Boolean(resumesError) ||
                    readyResumes.length === 0 ||
                    quotaExhausted
                  }
                  onClick={handleStartNewInterview}
                  className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-jade-deep px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-ink-black disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2"
                >
                  {isCreatingSession ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  {copy.panel.startNew}
                </button>
                <EvaluationGuideLink className="w-full justify-center" />
              </div>
            </div>
          </div>

          {/* Sessions History */}
          <div
            className={cn(
              "flex flex-none flex-col",
              !isMobilePanelOpen && "max-lg:hidden",
            )}
          >
            <div
              ref={historyHeadingRef}
              tabIndex={-1}
              className="flex items-center gap-2 border-b border-border-hairline bg-mist-gray p-3 focus:outline-none"
            >
              <Clock className="h-3.5 w-3.5 text-text-base" />
              <span className="text-xs font-semibold text-text-base">
                {copy.history.title}
              </span>
            </div>

            <div className="divide-y divide-border-hairline">
              {isLoadingSessions ? (
                <AppLoading size="section" label={copy.history.loading} />
              ) : sessionsError ? (
                <p
                  className="px-4 py-8 text-center text-xs text-(--status-critical-foreground)"
                  role="alert"
                >
                  {getErrorMessage(sessionsError, copy.history.loadFailed)}
                </p>
              ) : sessions.length === 0 ? (
                <AppEmptyState
                  compact
                  headingLevel={2}
                  title={copy.history.emptyTitle}
                  description={copy.history.emptyDescription}
                />
              ) : (
                sessions.map((sess) => {
                  const isActive = resolvedSessionId === sess.id;
                  const resumeName = sess.resumeName;
                  const display = toDisplayTurns(sess.turnCount, sess.maxTurns);

                  return (
                    <div
                      key={sess.id}
                      className={cn(
                        "group flex items-stretch transition-colors hover:bg-mist-gray",
                        isActive && "bg-jade-pale",
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectSession(sess.id)}
                        className="flex min-w-0 flex-1 cursor-pointer flex-col gap-1 p-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-jade"
                      >
                        <div className="flex justify-between items-start gap-2 min-w-0">
                          <span className="flex-1 truncate text-xs font-semibold text-ink-black">
                            {resumeName}
                          </span>
                          {sess.isFinished && sess.endedEarly ? (
                            <EndedEarlyBadge />
                          ) : (
                            <span
                              className={cn(
                                "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                                sess.isFinished
                                  ? "bg-(--status-neutral-surface) text-(--status-neutral-foreground)"
                                  : "bg-jade-pale text-jade-deep",
                              )}
                            >
                              {sess.isFinished
                                ? copy.history.finished
                                : copy.history.active}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-between text-[10px] text-text-base">
                          <span className="font-medium">
                            {copy.history.sessionMeta(
                              copy.levels[sess.level],
                              display.turnCount,
                              display.maxTurns,
                            )}
                          </span>
                          <span>
                            {formatDate(appLocale, sess.createdAt, {
                              dateStyle: "short",
                            })}
                          </span>
                        </div>
                      </button>
                      <button
                        type="button"
                        aria-label={copy.history.deleteLabel}
                        onClick={() => setSessionPendingDelete(sess.id)}
                        disabled={offline}
                        title={offlineHint}
                        className="flex w-11 shrink-0 cursor-pointer items-center justify-center text-text-base transition-colors hover:text-red-700 md:w-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-jade"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            {hasNextPage &&
            !isLoadingSessions &&
            !sessionsError &&
            sessions.length > 0 ? (
              <div className="p-3">
                <button
                  type="button"
                  disabled={isFetchingNextPage}
                  onClick={() => void handleLoadMore()}
                  className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-border-hairline bg-paper-white px-4 py-2 text-xs font-semibold text-ink-black md:min-h-0 transition-colors hover:bg-mist-gray disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2"
                >
                  {isFetchingNextPage ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      {t.common.loading}
                    </>
                  ) : (
                    copy.history.loadMore
                  )}
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </aside>

      <AlertDialog
        open={sessionPendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setSessionPendingDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{copy.history.deleteTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {copy.history.deleteDescription}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.common.cancel}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={handleConfirmDelete}
            >
              {t.common.delete}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <OpenInterviewDialog {...openInterviewDialogProps} />

      {/* Expanded Chat Pane */}
      <section
        className={cn(
          "relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-paper-white doc-scroll:overflow-visible",
          isMobilePanelOpen && "max-lg:hidden",
        )}
      >
        {sessionsError ? (
          <div className="flex flex-1 items-center justify-center bg-paper-white p-8">
            <p
              className="max-w-md text-center text-sm text-(--status-critical-foreground)"
              role="alert"
            >
              {copy.pane.sessionsUnavailable}
            </p>
          </div>
        ) : resolvedSessionId ? (
          <div className="flex h-full flex-1 flex-col overflow-hidden px-3 pt-2 pb-2 sm:p-4 lg:mx-auto lg:w-full lg:max-w-5xl doc-scroll:h-auto doc-scroll:overflow-visible doc-scroll:pb-0">
            <InterviewChat
              key={resolvedSessionId}
              sessionId={resolvedSessionId}
            />
          </div>
        ) : isLoadingSessions || isLoadingResumes ? (
          // Not the "upload a resume first" empty state before the data is in.
          <AppLoading label={t.practice.panel.loading} />
        ) : resumesError ? (
          <div className="flex flex-1 items-center justify-center bg-paper-white p-8">
            <p
              className="max-w-md text-center text-sm text-(--status-critical-foreground)"
              role="alert"
            >
              {copy.pane.resumesUnavailable}
            </p>
          </div>
        ) : (
          <div className="flex flex-1 items-center justify-center overflow-y-auto bg-paper-white p-6 sm:p-8 doc-scroll:overflow-visible">
            <AppEmptyState
              icon={<MessageSquare className="h-6 w-6" />}
              title={copy.pane.emptyTitle}
              description={copy.pane.emptyDescription}
              action={
                <div className="flex flex-col items-center gap-3">
                  <p className="max-w-md text-xs leading-5 text-text-base">
                    {readyResumes.length === 0
                      ? copy.pane.uploadFirst
                      : copy.pane.selectOrStart}
                  </p>
                  {readyResumes.length === 0 && (
                    <Link
                      href="/resumes"
                      className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full bg-jade-deep px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-ink-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2"
                    >
                      {copy.pane.goToResumes}
                    </Link>
                  )}
                </div>
              }
            />
          </div>
        )}
      </section>
    </div>
  );
}

export default function PracticePage() {
  const { t } = useAppLocale();
  return (
    <AppShell noPadding={true}>
      <Suspense fallback={<AppLoading label={t.practice.panel.loading} />}>
        <PracticeContent />
      </Suspense>
    </AppShell>
  );
}
