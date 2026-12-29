"use client";

import { Suspense, useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";
import { AppErrorState } from "@/components/app/app-error-state";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { useAuth } from "@/features/auth/session-provider";
import { AppShell } from "@/features/dashboard/app-shell";
import { DashboardExplainer } from "@/features/dashboard/dashboard-explainer";
import { DashboardProgress } from "@/features/dashboard/dashboard-progress";
import { DashboardProgressPreview } from "@/features/dashboard/dashboard-progress-preview";
import { GetStartedTips } from "@/features/dashboard/get-started-tips";
import { shouldShowGetStartedTips } from "@/features/dashboard/lib/get-started";
import {
  DashboardFeedbackSkeleton,
  DashboardOverviewSkeleton,
} from "@/features/dashboard/dashboard-skeleton";
import { defaultTimeZone } from "@/features/dashboard/lib/local-date";
import {
  deriveNextStep,
  findUnfinishedInterview,
} from "@/features/dashboard/lib/next-step";
import { derivePracticeRhythm } from "@/features/dashboard/lib/practice-rhythm";
import { deriveStudyProgress } from "@/features/dashboard/lib/study-progress";
import { NextStepCard } from "@/features/dashboard/next-step-card";
import { EvolutionSection } from "@/features/dashboard/evolution/evolution-section";
import { FirstRunGate } from "@/features/onboarding/first-run-gate";
import {
  ReviewItemsGrid,
  ReviewItemsSectionHeader,
} from "@/features/dashboard/review-items-grid";
import { SessionsTable } from "@/features/dashboard/sessions-table";
import { useDashboardEvolution } from "@/lib/query/hooks/use-dashboard-evolution";
import { useFlashcards } from "@/lib/query/hooks/use-flashcards";
import { useResumes } from "@/lib/query/hooks/use-resumes";
import { useReviewItems } from "@/lib/query/hooks/use-review-items";
import { useContentTranslation } from "@/lib/query/hooks/use-content-translation";
import { useSessions } from "@/lib/query/hooks/use-sessions";
import type { SessionSummary } from "@/types/interview";

const TABS = ["overview", "feedback"] as const;

type HeroCopy = ReturnType<typeof useAppLocale>["t"]["dashboard"]["hero"];

/** The most recently started finished interview, if any. */
function latestFinished(sessions: SessionSummary[]): SessionSummary | null {
  return (
    sessions
      .filter((session) => session.isFinished)
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )[0] ?? null
  );
}

/** "Welcome back" only once there is something to come back to. */
function greeting(
  copy: HeroCopy,
  name: string | undefined,
  hasSessions: boolean,
): string {
  if (hasSessions) return name ? copy.greeting(name) : copy.greetingNoName;
  return name ? copy.welcome(name) : copy.welcomeNoName;
}

export default function DashboardPage() {
  const { user, isAuthenticated } = useAuth();
  const { t } = useAppLocale();
  const [activeTab, setActiveTab] = useState<(typeof TABS)[number]>("overview");
  const sessionsQuery = useSessions();
  const reviewQuery = useReviewItems();
  const reviewTranslation = useContentTranslation(reviewQuery);
  // Learned topics too, only counted for the progress card.
  const allReviewQuery = useReviewItems("all");
  const resumesQuery = useResumes();
  // Secondary: a failure hides their parts instead of blocking the page.
  const evolutionQuery = useDashboardEvolution();
  const flashcardsQuery = useFlashcards();
  const dueFlashcards = flashcardsQuery.data?.dueCount ?? null;

  const sessions = sessionsQuery.data?.sessions ?? [];
  const reviewItems = reviewQuery.data?.reviewItems ?? [];
  const hasSessions = sessions.length > 0;
  const hasFinished = sessions.some((session) => session.isFinished);
  const latestFinishedLevel = latestFinished(sessions)?.level ?? null;
  // A failed résumé list skips that rule instead of blocking the page.
  const resumes = resumesQuery.data?.resumes ?? null;
  const nextStep = deriveNextStep({
    resumes,
    sessions,
    reviewItems,
    dueFlashcards,
  });
  const unfinished = findUnfinishedInterview(sessions);
  const clock = { now: new Date(), timeZone: defaultTimeZone() };
  // Without the full list the learned count is unknown: no study card.
  const studyProgress = allReviewQuery.data
    ? deriveStudyProgress(allReviewQuery.data.reviewItems, clock)
    : null;
  const practiceRhythm = derivePracticeRhythm(sessions, clock);

  // The secondary lists hold the page only until their first attempt fails;
  // their retries then run without blocking it.
  const waitsFor = (query: { isPending: boolean; failureCount: number }) =>
    query.isPending && query.failureCount === 0;
  const isLoading =
    sessionsQuery.isLoading ||
    reviewQuery.isLoading ||
    (isAuthenticated && (waitsFor(allReviewQuery) || waitsFor(resumesQuery)));
  // A failed translation keeps the original list on screen with a note.
  const error =
    sessionsQuery.error ??
    (reviewTranslation.failed ? null : reviewQuery.error);
  const isRetrying = sessionsQuery.isFetching || reviewQuery.isFetching;

  function retryFailedQueries() {
    if (sessionsQuery.isError) void sessionsQuery.refetch();
    if (reviewQuery.isError) void reviewQuery.refetch();
  }

  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    currentIndex: number,
  ) {
    let nextIndex: number | null = null;

    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % TABS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = TABS.length - 1;
    }

    if (nextIndex === null) return;

    event.preventDefault();
    const nextTab = TABS[nextIndex];
    setActiveTab(nextTab);
    document.getElementById(`dashboard-tab-${nextTab}`)?.focus();
  }

  const header = (
    <header className="flex shrink-0 items-center justify-between border-b border-border-hairline bg-paper-white px-4 py-1 sm:px-6 md:py-3">
      <div
        role="tablist"
        aria-label={t.dashboard.sectionsLabel}
        className="manrope flex items-center gap-6"
      >
        {TABS.map((tab, index) => (
          <button
            key={tab}
            id={`dashboard-tab-${tab}`}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            aria-controls={`dashboard-panel-${tab}`}
            tabIndex={activeTab === tab ? 0 : -1}
            onClick={() => setActiveTab(tab)}
            onKeyDown={(event) => handleTabKeyDown(event, index)}
            className={cn(
              "inline-flex min-h-11 cursor-pointer items-center border-b-2 px-0.5 pt-1 text-sm transition-colors focus-visible:rounded-sm md:min-h-0 md:pt-0 md:pb-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-jade-deep",
              activeTab === tab
                ? "border-jade font-medium text-jade-deep"
                : "border-transparent text-text-base hover:text-ink-black",
            )}
          >
            {t.dashboard.tabs[tab]}
          </button>
        ))}
      </div>
    </header>
  );

  return (
    <AppShell header={header}>
      <div
        id="dashboard-panel-overview"
        role="tabpanel"
        aria-labelledby="dashboard-tab-overview"
        tabIndex={activeTab === "overview" ? 0 : -1}
        hidden={activeTab !== "overview"}
        className="space-y-6 sm:space-y-7 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-jade-deep"
      >
        {isLoading && <DashboardOverviewSkeleton />}
        {error && !isLoading && (
          <AppErrorState
            title={t.dashboard.loadError}
            error={error}
            onRetry={retryFailedQueries}
            isRetrying={isRetrying}
            headingLevel={1}
            className="min-h-[55vh]"
          />
        )}

        {!isLoading && !error && (
          <>
            <NextStepCard
              step={nextStep}
              unfinished={unfinished}
              hasSessions={hasSessions}
              expectationLevel={latestFinishedLevel}
              greeting={greeting(t.dashboard.hero, user?.name, hasSessions)}
            />

            {shouldShowGetStartedTips(sessions) && <GetStartedTips />}

            {!hasSessions ? (
              // First visit: how it works, then a sketch of what will fill
              // the page. The next step card holds the one main action.
              <>
                <DashboardExplainer />
                <DashboardProgressPreview />
              </>
            ) : (
              <>
                <div data-tour="tour-stats">
                  <DashboardProgress
                    study={studyProgress}
                    rhythm={practiceRhythm}
                    hasFinished={hasFinished}
                    inProgressTopics={
                      evolutionQuery.data?.topics.inProgress ?? null
                    }
                  />
                </div>

                {evolutionQuery.data && (
                  <EvolutionSection
                    evolution={evolutionQuery.data}
                    rhythm={practiceRhythm}
                    dueFlashcards={dueFlashcards}
                  />
                )}

                <div data-tour="tour-review-items" className="space-y-4">
                  <ReviewItemsSectionHeader />
                  <ReviewItemsGrid
                    items={reviewItems}
                    limit={3}
                    translation={reviewTranslation}
                    isNewUser={!hasFinished}
                  />
                </div>

                <div data-tour="tour-sessions" className="space-y-4">
                  <div>
                    <p className="landing-tag mb-1 text-text-base!">
                      {t.dashboard.sessions.eyebrow}
                    </p>
                    <h2 className="instrument-serif text-2xl leading-tight text-ink-black">
                      {t.dashboard.sessions.title}
                    </h2>
                  </div>
                  <SessionsTable sessions={sessions} />
                </div>
              </>
            )}
          </>
        )}
      </div>

      {/* The first-run flow (stories, questions, plan), then the tour. */}
      <Suspense fallback={null}>
        <FirstRunGate dashboardReady={!isLoading && !error} />
      </Suspense>

      <div
        id="dashboard-panel-feedback"
        role="tabpanel"
        aria-labelledby="dashboard-tab-feedback"
        tabIndex={activeTab === "feedback" ? 0 : -1}
        hidden={activeTab !== "feedback"}
        className="space-y-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-jade-deep"
      >
        {isLoading && <DashboardFeedbackSkeleton />}
        {error && !isLoading && (
          <AppErrorState
            title={t.dashboard.loadError}
            error={error}
            onRetry={retryFailedQueries}
            isRetrying={isRetrying}
            headingLevel={2}
            className="min-h-[55vh]"
          />
        )}

        {!isLoading && !error && (
          <>
            <ReviewItemsSectionHeader />
            <ReviewItemsGrid
              items={reviewItems}
              translation={reviewTranslation}
              isNewUser={!hasFinished}
            />
          </>
        )}
      </div>
    </AppShell>
  );
}
