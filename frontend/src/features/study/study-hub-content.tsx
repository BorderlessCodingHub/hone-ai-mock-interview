"use client";

import { useMemo, useState, type Dispatch, type SetStateAction } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { AlertTriangle, BookOpen, Loader2 } from "lucide-react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { useOfflineLock } from "@/lib/use-offline-lock";
import { InterviewLocaleSelector } from "@/features/interview-locale/interview-locale-selector";
import { SessionQuotaNotice } from "@/features/session-quota/session-quota-notice";
import { FlashcardsEntry } from "@/features/study/flashcards/flashcards-entry";
import { StudyItemCard } from "@/features/study/study-item-card";
import { StudyResumeBanner } from "@/features/study/study-resume-banner";
import { StudySelectionBar } from "@/features/study/study-selection-bar";
import {
  getStudyPanelId,
  getStudyTabId,
  StudyTabs,
  type StudyTab,
} from "@/features/study/study-tabs";
import { useStartReviewSession } from "@/features/study/use-start-review-session";
import { WeakAnswerCard } from "@/features/study/weak-answer-card";
import { useDeleteReviewItem } from "@/lib/query/hooks/use-delete-review-item";
import { useDeleteWeakAnswer } from "@/lib/query/hooks/use-delete-weak-answer";
import { useOpenReviewSessions } from "@/lib/query/hooks/use-open-review-sessions";
import { useReviewItems } from "@/lib/query/hooks/use-review-items";
import { useSessionQuota } from "@/lib/query/hooks/use-session-quota";
import { useUpdateReviewItemStatus } from "@/lib/query/hooks/use-update-review-item-status";
import { useWeakAnswers } from "@/lib/query/hooks/use-weak-answers";
import {
  AppEmptyState,
  appEmptyStateActionClass,
} from "@/components/app/app-empty-state";
import {
  EmptyStatePreview,
  GhostCards,
} from "@/components/app/empty-state-preview";
import { AppPageHeader } from "@/components/app/app-page-header";
import { AppErrorState } from "@/components/app/app-error-state";
import {
  ContentTranslationAnnouncer,
  ContentTranslationNotice,
} from "@/features/study/content-translation-ui";
import { useContentTranslation } from "@/lib/query/hooks/use-content-translation";

const ALL_TABS: StudyTab[] = ["active", "learned", "insufficient"];

const MAX_SELECTION = 10;

const STUDY_QUOTA_NOTICE_ID = "study-quota-notice";

function removeFromSelection(
  setSelectedIds: Dispatch<SetStateAction<Set<string>>>,
  itemId: string,
) {
  setSelectedIds((prev) => {
    if (!prev.has(itemId)) return prev;
    const next = new Set(prev);
    next.delete(itemId);
    return next;
  });
}

export function StudyHubContent() {
  const { t } = useAppLocale();
  const startReviewSession = useStartReviewSession();
  const { offline } = useOfflineLock();
  const updateStatus = useUpdateReviewItemStatus();
  const deleteReviewItem = useDeleteReviewItem();
  const deleteWeakAnswer = useDeleteWeakAnswer();

  const [activeTab, setActiveTab] = useState<StudyTab>("active");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());

  const reviewQuery = useReviewItems(
    activeTab === "learned" ? "learned" : "active",
  );
  const items = useMemo(
    () => reviewQuery.data?.reviewItems ?? [],
    [reviewQuery.data?.reviewItems],
  );

  const reviewTranslation = useContentTranslation(reviewQuery);
  // A failed translation keeps the original list on screen with a note.
  const reviewError = reviewTranslation.failed ? null : reviewQuery.error;

  const weakAnswersQuery = useWeakAnswers();
  const weakAnswersTranslation = useContentTranslation(weakAnswersQuery);
  const weakAnswersError = weakAnswersTranslation.failed
    ? null
    : weakAnswersQuery.error;
  const weakAnswers = useMemo(
    () => weakAnswersQuery.data?.weakAnswers ?? [],
    [weakAnswersQuery.data?.weakAnswers],
  );
  const quotaQuery = useSessionQuota();
  const quotaExhausted =
    quotaQuery.isSuccess && quotaQuery.data?.study.remaining === 0;
  // A review still in progress can be finished without using a slot.
  const openReviews = useOpenReviewSessions();
  const reviewInProgress = openReviews.data?.sessions.find(
    (session) => session.status === "in_progress",
  );

  const visibleItemIds = useMemo(
    () => new Set(items.map((item) => item.id)),
    [items],
  );

  const effectiveSelectedIds = useMemo(
    () => new Set([...selectedIds].filter((id) => visibleItemIds.has(id))),
    [selectedIds, visibleItemIds],
  );

  function handleTabChange(tab: StudyTab) {
    setActiveTab(tab);
    setSelectedIds(new Set());
  }

  function handleSelectToggle(itemId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) {
        next.delete(itemId);
        return next;
      }
      if (next.size >= MAX_SELECTION) {
        toast.error(t.study.hub.maxSelection(MAX_SELECTION));
        return prev;
      }
      next.add(itemId);
      return next;
    });
  }

  function handleMarkLearned(itemId: string) {
    removeFromSelection(setSelectedIds, itemId);
    updateStatus.mutate({ itemId, status: "learned" });
  }

  function handleReactivate(itemId: string) {
    updateStatus.mutate({ itemId, status: "active" });
  }

  function handleDelete(itemId: string) {
    removeFromSelection(setSelectedIds, itemId);
    deleteReviewItem.mutate(itemId);
  }

  function handleDeleteWeakAnswer(id: string) {
    deleteWeakAnswer.mutate(id);
  }

  async function handleStartSession() {
    await startReviewSession.start([...effectiveSelectedIds], {
      onNotFound: () => setSelectedIds(new Set()),
    });
  }

  const showSelection = activeTab === "active" && items.length > 0;
  const inactiveTabs = ALL_TABS.filter((tab) => tab !== activeTab);
  // While the list is being translated its text is a placeholder: hold the
  // actions until the translated version is on screen.
  const isItemPending = (itemId: string) =>
    reviewTranslation.translating ||
    (updateStatus.isPending && updateStatus.variables?.itemId === itemId) ||
    (deleteReviewItem.isPending && deleteReviewItem.variables === itemId);
  const isWeakAnswerPending = (id: string) =>
    weakAnswersTranslation.translating ||
    (deleteWeakAnswer.isPending && deleteWeakAnswer.variables === id);

  return (
    <div className="space-y-6 pb-20">
      <AppPageHeader
        title={t.study.title}
        description={t.study.description}
        actions={
          <div className="w-full sm:w-40">
            <InterviewLocaleSelector />
          </div>
        }
      />

      <StudyResumeBanner />

      <FlashcardsEntry />

      <StudyTabs activeTab={activeTab} onTabChange={handleTabChange} />

      <div
        id={getStudyPanelId(activeTab)}
        role="tabpanel"
        aria-labelledby={getStudyTabId(activeTab)}
        tabIndex={0}
        className="space-y-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2"
      >
        <ContentTranslationAnnouncer
          translation={
            activeTab === "insufficient"
              ? weakAnswersTranslation
              : reviewTranslation
          }
        />
        {activeTab !== "insufficient" && (
          <ContentTranslationNotice translation={reviewTranslation} />
        )}
        {activeTab === "insufficient" && (
          <ContentTranslationNotice translation={weakAnswersTranslation} />
        )}

        {activeTab !== "insufficient" && reviewQuery.isLoading && (
          <div
            className="flex items-center gap-2 py-12 text-sm text-text-base"
            role="status"
          >
            <Loader2 className="h-4 w-4 animate-spin" />
            {t.study.hub.loadingTopics}
          </div>
        )}

        {activeTab !== "insufficient" && reviewError && (
          <AppErrorState
            variant="inline"
            title={t.study.hub.topicsErrorTitle}
            error={reviewQuery.error}
            fallbackMessage={t.study.hub.topicsErrorFallback}
            onRetry={() => void reviewQuery.refetch()}
            isRetrying={reviewQuery.isFetching}
          />
        )}

        {activeTab !== "insufficient" &&
          !reviewQuery.isLoading &&
          !reviewError &&
          items.length === 0 &&
          activeTab === "active" && (
            <AppEmptyState
              icon={<BookOpen className="h-6 w-6" />}
              title={t.study.hub.emptyActiveTitle}
              description={t.study.hub.emptyActiveDescription}
              preview={
                <EmptyStatePreview label={t.common.emptyPreview}>
                  <GhostCards />
                </EmptyStatePreview>
              }
              action={
                <Link href="/practice" className={appEmptyStateActionClass}>
                  {t.study.hub.goToPractice}
                </Link>
              }
            />
          )}

        {activeTab !== "insufficient" &&
          !reviewQuery.isLoading &&
          !reviewError &&
          items.length === 0 &&
          activeTab === "learned" && (
            <AppEmptyState
              title={t.study.hub.emptyLearnedTitle}
              description={t.study.hub.emptyLearnedDescription}
            />
          )}

        {activeTab !== "insufficient" &&
          !reviewQuery.isLoading &&
          !reviewError &&
          items.length > 0 && (
            // Columns follow the hub's width (it shares the row with the
            // history sidebar), not the viewport.
            <div className="@container">
              <ul className="grid list-none items-start gap-4 @xl:grid-cols-2 @5xl:grid-cols-3">
                {items.map((item, index) => (
                  <StudyItemCard
                    key={item.id}
                    item={item}
                    index={index}
                    translating={reviewTranslation.translating}
                    selectable={showSelection}
                    selected={effectiveSelectedIds.has(item.id)}
                    onSelectToggle={
                      showSelection && !isItemPending(item.id)
                        ? () => handleSelectToggle(item.id)
                        : undefined
                    }
                    onPractice={
                      !offline &&
                      !quotaExhausted &&
                      !startReviewSession.isStarting &&
                      !isItemPending(item.id)
                        ? () =>
                            void startReviewSession.start([item.id], {
                              onNotFound: () =>
                                removeFromSelection(setSelectedIds, item.id),
                            })
                        : undefined
                    }
                    isPracticing={startReviewSession.isStartingItem(item.id)}
                    practiceDisabledReasonId={
                      quotaExhausted ? STUDY_QUOTA_NOTICE_ID : undefined
                    }
                    onMarkLearned={
                      !offline && !isItemPending(item.id)
                        ? () => void handleMarkLearned(item.id)
                        : undefined
                    }
                    onReactivate={
                      !offline && !isItemPending(item.id)
                        ? () => void handleReactivate(item.id)
                        : undefined
                    }
                    onDelete={
                      !offline && !isItemPending(item.id)
                        ? () => void handleDelete(item.id)
                        : undefined
                    }
                  />
                ))}
              </ul>
            </div>
          )}

        {showSelection && (
          <StudySelectionBar
            selectedCount={effectiveSelectedIds.size}
            onStart={() => void handleStartSession()}
            isStarting={startReviewSession.isStarting}
            quotaExhausted={quotaExhausted}
            quotaNoticeId={STUDY_QUOTA_NOTICE_ID}
            quotaHint={
              <SessionQuotaNotice
                id={STUDY_QUOTA_NOTICE_ID}
                kind="study"
                variant="bar"
                bucket={quotaQuery.data?.study}
                isError={quotaQuery.isError}
                isLoading={quotaQuery.isLoading}
                dataUpdatedAt={quotaQuery.dataUpdatedAt}
                continueAction={
                  reviewInProgress
                    ? { href: `/review-session/${reviewInProgress.id}` }
                    : null
                }
              />
            }
          />
        )}

        {activeTab === "insufficient" && weakAnswersQuery.isLoading && (
          <div
            className="flex items-center gap-2 py-12 text-sm text-text-base"
            role="status"
          >
            <Loader2 className="h-4 w-4 animate-spin" />
            {t.study.hub.loadingAnswers}
          </div>
        )}

        {activeTab === "insufficient" && weakAnswersError && (
          <AppErrorState
            variant="inline"
            title={t.study.hub.answersErrorTitle}
            error={weakAnswersQuery.error}
            fallbackMessage={t.study.hub.answersErrorFallback}
            onRetry={() => void weakAnswersQuery.refetch()}
            isRetrying={weakAnswersQuery.isFetching}
          />
        )}

        {activeTab === "insufficient" &&
          !weakAnswersQuery.isLoading &&
          !weakAnswersError &&
          weakAnswers.length === 0 && (
            <AppEmptyState
              icon={<AlertTriangle className="h-6 w-6" />}
              title={t.study.hub.emptyAnswersTitle}
              description={t.study.hub.emptyAnswersDescription}
            />
          )}

        {activeTab === "insufficient" &&
          !weakAnswersQuery.isLoading &&
          !weakAnswersError &&
          weakAnswers.length > 0 && (
            <ul className="list-none space-y-4">
              {weakAnswers.map((item, index) => (
                <WeakAnswerCard
                  key={item.id}
                  item={item}
                  index={index}
                  translating={weakAnswersTranslation.translating}
                  onDelete={
                    !offline && !isWeakAnswerPending(item.id)
                      ? () => handleDeleteWeakAnswer(item.id)
                      : undefined
                  }
                />
              ))}
            </ul>
          )}
      </div>

      {inactiveTabs.map((tab) => (
        <div
          key={tab}
          id={getStudyPanelId(tab)}
          role="tabpanel"
          aria-labelledby={getStudyTabId(tab)}
          hidden
        />
      ))}
    </div>
  );
}
