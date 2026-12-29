"use client";

import { useState, type MouseEvent } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import { Trash2, MessageSquare, Loader2, FileText } from "lucide-react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { useOfflineLock } from "@/lib/use-offline-lock";
import { AppShell } from "@/features/dashboard/app-shell";
import { useConfirmDialog } from "@/components/providers/confirm-dialog-provider";
import { useSessions } from "@/lib/query/hooks/use-sessions";
import { useDeleteSession } from "@/lib/query/hooks/use-delete-session";
import { useSessionMessages } from "@/lib/query/hooks/use-session-messages";
import { useInterviewSession } from "@/lib/query/hooks/use-interview-session";
import { useReviewItems } from "@/lib/query/hooks/use-review-items";
import { useContentTranslation } from "@/lib/query/hooks/use-content-translation";
import { ReviewItemsGrid } from "@/features/dashboard/review-items-grid";
import {
  CompletedBadge,
  EndedEarlyBadge,
  SkippedCountBadge,
} from "@/features/interview/ended-early-badge";
import { getInterviewActionsCopy } from "@/features/interview/interview-actions-copy";
import { markdownClassName } from "@/features/interview/interview-message-bubble";
import {
  buildSessionTitle,
  type SessionTitle,
} from "@/features/feedback/lib/session-title";
import { hasScore } from "@/features/feedback/lib/score";
import { ScoreRing } from "@/features/feedback/score-ring";
import { countSkippedQuestions } from "@/features/interview/lib/interview-actions";
import { cn } from "@/lib/utils";
import type { SessionEvaluation, SessionMessage } from "@/types/interview";
import { AppCard } from "@/components/app/app-card";
import {
  AppEmptyState,
  appEmptyStateActionClass,
} from "@/components/app/app-empty-state";
import {
  EmptyStatePreview,
  GhostRows,
} from "@/components/app/empty-state-preview";
import { findUnfinishedInterview } from "@/features/dashboard/lib/next-step";
import { AppPageHeader } from "@/components/app/app-page-header";
import { MobilePanelToggle } from "@/components/app/mobile-panel-toggle";
import { AppErrorState } from "@/components/app/app-error-state";

function getClosingFeedback(messages: SessionMessage[]): string | null {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    if (messages[i].role === "ai") {
      return messages[i].content;
    }
  }
  return null;
}

/** The résumé a report came from: small, secondary, truncated. */
function ResumeLine({
  label,
  className,
}: {
  label: string;
  className?: string;
}) {
  if (!label) return null;
  return (
    <span
      className={cn(
        "flex min-w-0 items-center gap-1 text-text-base",
        className,
      )}
      title={label}
    >
      <FileText className="size-3 shrink-0" aria-hidden />
      <span className="truncate">{label}</span>
    </span>
  );
}

function SessionFeedbackDetail({
  sessionId,
  info,
  endedEarly,
  evaluation,
}: {
  sessionId: string;
  info: SessionTitle | null;
  endedEarly: boolean;
  /** Missing on interviews finished before evaluations existed. */
  evaluation?: SessionEvaluation | null;
}) {
  const { t, locale } = useAppLocale();
  const messagesQuery = useSessionMessages(sessionId);
  // Polls while the study topics are generated and refreshes them when ready.
  const sessionQuery = useInterviewSession(sessionId);
  const isGeneratingTopics =
    sessionQuery.data?.reviewGenerationStatus === "pending";
  const reviewQuery = useReviewItems();
  const reviewTranslation = useContentTranslation(reviewQuery);
  // A failed translation keeps the original list on screen with a note.
  const reviewError = reviewTranslation.failed ? null : reviewQuery.error;

  const messages = messagesQuery.data
    ? [...messagesQuery.data.pages].reverse().flatMap((page) => page.messages)
    : [];
  const closingFeedback = getClosingFeedback(messages);
  const skippedCount = countSkippedQuestions(messages);
  const hasScoreRing = hasScore(evaluation);

  const sessionItems =
    reviewQuery.data?.reviewItems.filter(
      (item) => item.sessionId === sessionId,
    ) ?? [];

  if (messagesQuery.isLoading) {
    return (
      <div
        className="flex h-full items-center justify-center gap-2 py-12 text-sm text-text-base doc-scroll:h-auto"
        role="status"
      >
        <Loader2 className="h-5 w-5 animate-spin text-jade-deep" />
        {t.feedback.detail.loading}
      </div>
    );
  }

  if (messagesQuery.error) {
    return (
      <div className="h-full space-y-4 overflow-y-auto overscroll-contain p-4 sm:space-y-6 sm:p-6 doc-scroll:h-auto doc-scroll:overflow-visible">
        <AppPageHeader
          headingLevel={2}
          eyebrow={t.feedback.detail.title}
          title={info?.title ?? t.feedback.detail.title}
          description={
            info && (
              <>
                <span className="block">
                  {[info.fullDate, info.questions].filter(Boolean).join(" · ")}
                </span>
                <ResumeLine label={info.resumeLine} className="mt-1 text-xs" />
              </>
            )
          }
        />
        <AppErrorState
          title={t.feedback.detail.errorTitle}
          error={messagesQuery.error}
          fallbackMessage={t.feedback.detail.errorFallback}
          onRetry={() => void messagesQuery.refetch()}
          isRetrying={messagesQuery.isFetching}
        />
      </div>
    );
  }

  return (
    <div className="h-full space-y-4 overflow-y-auto overscroll-contain p-4 sm:space-y-6 sm:p-6 doc-scroll:h-auto doc-scroll:overflow-visible">
      <AppPageHeader
        headingLevel={2}
        eyebrow={t.feedback.detail.title}
        title={info?.title ?? t.feedback.detail.title}
        description={
          info && (
            <>
              <span className="block">
                {[info.fullDate, info.questions].filter(Boolean).join(" · ")}
              </span>
              <ResumeLine label={info.resumeLine} className="mt-1 text-xs" />
            </>
          )
        }
      />

      <div className="-mt-1 flex flex-wrap items-center gap-1.5 sm:-mt-3">
        {endedEarly ? (
          <EndedEarlyBadge />
        ) : (
          <CompletedBadge label={t.feedback.session.completed} />
        )}
        {skippedCount > 0 && (
          <SkippedCountBadge
            label={getInterviewActionsCopy(locale).skippedCount(skippedCount)}
          />
        )}
      </div>

      <ScoreRing evaluation={evaluation} />

      {closingFeedback ? (
        <div className="space-y-2 border-t border-border-hairline pt-4">
          <h3 className="text-sm font-semibold text-ink-black">
            {t.feedback.detail.generalFeedback}
          </h3>
          <AppCard
            variant="mist"
            className={cn(
              "prose prose-sm max-w-none space-y-2.5 px-4 py-4 text-sm leading-relaxed sm:px-5 text-text-base [&_li]:my-0.5 [&_ol]:list-decimal [&_ol]:pl-4 [&_p]:leading-relaxed [&_ul]:list-disc [&_ul]:pl-4 [&_:is(h1,h2,h3,h4)]:text-sm [&_:is(h1,h2,h3,h4)]:font-semibold [&_:is(h1,h2,h3,h4)]:text-ink-black",
              markdownClassName.codeOnMist,
            )}
          >
            <ReactMarkdown>{closingFeedback}</ReactMarkdown>
          </AppCard>
        </div>
      ) : (
        // Under a score ring the empty note reads as broken: the ring is
        // the feedback. It stays when there is neither.
        !hasScoreRing && (
          <AppEmptyState
            compact
            headingLevel={3}
            title={t.feedback.detail.noGeneralFeedback}
          />
        )
      )}

      <div className="space-y-3 border-t border-border-hairline pt-4">
        <h3 className="text-sm font-semibold text-ink-black">
          {t.feedback.detail.studyTopics}
        </h3>
        {reviewQuery.isLoading && (
          <p className="text-xs text-text-base" role="status">
            {t.feedback.detail.loadingTopics}
          </p>
        )}
        {!reviewQuery.isLoading && reviewError && (
          <AppErrorState
            variant="inline"
            title={t.feedback.detail.topicsErrorTitle}
            error={reviewQuery.error}
            fallbackMessage={t.feedback.detail.topicsErrorFallback}
            onRetry={() => void reviewQuery.refetch()}
            isRetrying={reviewQuery.isFetching}
          />
        )}
        {!reviewQuery.isLoading &&
          !reviewError &&
          sessionItems.length === 0 &&
          (isGeneratingTopics ? (
            <p className="text-xs text-text-base" role="status">
              {t.feedback.detail.generatingTopics}
            </p>
          ) : (
            <AppEmptyState
              compact
              headingLevel={3}
              title={t.feedback.detail.noStudyTopics}
            />
          ))}
        {!reviewQuery.isLoading && !reviewError && sessionItems.length > 0 && (
          <ReviewItemsGrid
            items={sessionItems}
            headingLevel={4}
            showDate={false}
            translation={reviewTranslation}
          />
        )}
      </div>
    </div>
  );
}

/**
 * No finished interview yet: one page-wide empty state instead of an empty
 * list beside a "select a report" pane. An interview in progress is the
 * action, since finishing it is what brings the first report.
 */
function FeedbackEmptyState({ unfinishedId }: { unfinishedId: string | null }) {
  const { t } = useAppLocale();
  const copy = t.feedback.list;

  return (
    <div
      data-testid="feedback-empty"
      className="flex h-full min-h-0 flex-col overflow-y-auto bg-paper-white doc-scroll:h-auto doc-scroll:overflow-visible"
    >
      <div className="flex min-h-11 items-center gap-2 border-b border-border-hairline bg-fog-white p-4 text-ink-black">
        <MessageSquare className="h-5 w-5 shrink-0" aria-hidden />
        <h1 className="text-sm font-semibold">{t.feedback.title}</h1>
      </div>
      <div className="flex flex-1 items-center justify-center p-4 sm:p-8">
        <AppEmptyState
          headingLevel={2}
          icon={<FileText className="h-6 w-6" />}
          title={copy.emptyTitle}
          description={
            unfinishedId ? copy.unfinishedDescription : copy.emptyDescription
          }
          preview={
            <EmptyStatePreview label={t.common.emptyPreview}>
              <GhostRows />
            </EmptyStatePreview>
          }
          action={
            <Link
              href={unfinishedId ? `/interview/${unfinishedId}` : "/practice"}
              className={appEmptyStateActionClass}
            >
              {unfinishedId ? copy.continueInterview : copy.goPractice}
            </Link>
          }
          className="px-2 sm:px-6"
        />
      </div>
    </div>
  );
}

function FeedbackContent() {
  const deleteSession = useDeleteSession();
  const confirmDialog = useConfirmDialog();
  const { t, locale } = useAppLocale();
  const { offline, hint: offlineHint } = useOfflineLock();

  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(
    null,
  );

  const {
    data: sessionsData,
    isLoading: isLoadingSessions,
    error: sessionsError,
    refetch: refetchSessions,
    isFetching: isFetchingSessions,
  } = useSessions();
  const sessions = sessionsData?.sessions ?? [];
  const finishedSessions = sessions.filter((s) => s.isFinished);
  const resolvedSessionId =
    selectedSessionId ?? finishedSessions[0]?.id ?? null;

  // Phones stack the report list above the details; collapse it once a
  // report is showing so the details get the screen.
  const [mobileListOpen, setMobileListOpen] = useState<boolean | null>(null);
  const isMobileListOpen = mobileListOpen ?? !resolvedSessionId;

  const deletingId = deleteSession.isPending
    ? (deleteSession.variables ?? null)
    : null;

  async function handleDeleteSession(id: string, e: MouseEvent) {
    e.stopPropagation(); // Stop click from selecting
    if (deleteSession.isPending) return;
    const confirmed = await confirmDialog({
      title: t.feedback.deleteDialog.title,
      description: t.feedback.deleteDialog.description,
    });
    if (!confirmed) return;

    const previousSelectedId = selectedSessionId;
    if (resolvedSessionId === id) {
      setSelectedSessionId(null);
    }

    deleteSession.mutate(id, {
      onError: () => {
        if (resolvedSessionId === id) {
          setSelectedSessionId(previousSelectedId);
        }
      },
    });
  }

  const selectedSession = finishedSessions.find(
    (s) => s.id === resolvedSessionId,
  );
  const selectedInfo = selectedSession
    ? buildSessionTitle(selectedSession, t.feedback, locale)
    : null;

  if (!isLoadingSessions && !sessionsError && finishedSessions.length === 0) {
    return (
      <FeedbackEmptyState
        unfinishedId={findUnfinishedInterview(sessions)?.id ?? null}
      />
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden lg:flex-row doc-scroll:h-auto doc-scroll:overflow-visible">
      {/* Sidebar List */}
      {/* On phones the open list takes the whole pane (details step aside);
          collapsed, it is one row naming the report on screen. */}
      <aside
        className={cn(
          "flex min-h-0 w-full shrink-0 flex-col overflow-hidden border-b border-border-hairline bg-fog-white lg:h-full lg:w-80 lg:border-r lg:border-b-0 doc-scroll:overflow-visible",
          isMobileListOpen && "max-lg:flex-1 max-lg:border-b-0",
        )}
      >
        <div
          className={cn(
            "relative flex min-h-11 items-center gap-2 border-b border-border-hairline p-4 text-ink-black",
            !isMobileListOpen && "max-lg:py-0.5",
          )}
        >
          <MessageSquare className="h-5 w-5 shrink-0" aria-hidden />
          <h1
            className={cn(
              "text-sm font-semibold",
              !isMobileListOpen && selectedSession && "max-lg:sr-only",
            )}
          >
            {t.feedback.title}
          </h1>
          {!isMobileListOpen && selectedSession && (
            <p className="flex min-w-0 flex-1 items-baseline text-xs text-text-base lg:hidden">
              <span className="shrink-0 font-semibold text-ink-black">
                {selectedInfo?.title}
              </span>
              <span className="min-w-0 truncate whitespace-pre">
                {` · ${selectedInfo?.date}`}
              </span>
            </p>
          )}
          <MobilePanelToggle
            open={isMobileListOpen}
            onToggle={() => setMobileListOpen(!isMobileListOpen)}
            controls="feedback-report-list"
            label={t.feedback.list.toggleLabel}
            hideText={
              resolvedSessionId ? t.feedback.list.backToReport : undefined
            }
            // Collapsed, the whole row is the tap target.
            className={cn(!isMobileListOpen && "after:absolute after:inset-0")}
          />
        </div>

        <div
          id="feedback-report-list"
          className={cn(
            "flex-1 divide-y divide-border-hairline overflow-y-auto overscroll-contain doc-scroll:overflow-visible",
            !isMobileListOpen && "max-lg:hidden",
          )}
        >
          {isLoadingSessions ? (
            <div
              className="flex items-center justify-center gap-2 py-12 text-xs text-text-base"
              role="status"
            >
              <Loader2 className="h-4 w-4 animate-spin" />
              {t.feedback.list.loading}
            </div>
          ) : sessionsError ? (
            <AppErrorState
              variant="inline"
              title={t.feedback.list.errorTitle}
              error={sessionsError}
              fallbackMessage={t.feedback.list.errorFallback}
              onRetry={() => void refetchSessions()}
              isRetrying={isFetchingSessions}
              className="m-3"
            />
          ) : (
            finishedSessions.map((sess) => {
              const isActive = resolvedSessionId === sess.id;
              const info = buildSessionTitle(sess, t.feedback, locale);

              return (
                <div
                  key={sess.id}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 p-2 transition-colors hover:bg-mist-gray",
                    isActive && "bg-jade-pale",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSessionId(sess.id);
                      setMobileListOpen(false);
                    }}
                    className="flex min-h-11 min-w-0 flex-1 cursor-pointer flex-col gap-1 rounded-xl p-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2"
                  >
                    <span className="truncate text-xs font-semibold text-ink-black">
                      {info.title}
                    </span>
                    <span className="text-[10px] text-text-base">
                      {info.subtitle}
                    </span>
                    <ResumeLine
                      label={info.resumeLine}
                      className="text-[10px]"
                    />
                    <span className="flex">
                      {sess.endedEarly ? (
                        <EndedEarlyBadge />
                      ) : (
                        <CompletedBadge label={t.feedback.session.completed} />
                      )}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={deletingId === sess.id || offline}
                    onClick={(e) => handleDeleteSession(sess.id, e)}
                    className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border-hairline text-red-700 transition-colors hover:bg-red-50 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
                    aria-label={t.feedback.list.deleteAriaLabel(
                      `${info.title}, ${info.subtitle}`,
                    )}
                    title={offlineHint ?? t.feedback.list.deleteTitle}
                  >
                    {deletingId === sess.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* Detail Pane */}
      <section
        className={cn(
          "relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-paper-white doc-scroll:overflow-visible",
          isMobileListOpen && "max-lg:hidden",
        )}
      >
        {sessionsError ? (
          <div className="flex flex-1 items-center justify-center p-8">
            <p className="text-sm text-(--status-critical-foreground)">
              {t.feedback.detailsUnavailable}
            </p>
          </div>
        ) : resolvedSessionId ? (
          <SessionFeedbackDetail
            sessionId={resolvedSessionId}
            info={selectedInfo}
            endedEarly={selectedSession?.endedEarly ?? false}
            evaluation={selectedSession?.evaluation}
          />
        ) : (
          <div className="flex flex-1 items-center justify-center bg-paper-white p-8">
            <AppEmptyState
              icon={<MessageSquare className="h-6 w-6" />}
              title={t.feedback.selectTitle}
              description={t.feedback.selectDescription}
            />
          </div>
        )}
      </section>
    </div>
  );
}

export default function FeedbackPage() {
  return (
    <AppShell noPadding={true}>
      <FeedbackContent />
    </AppShell>
  );
}
