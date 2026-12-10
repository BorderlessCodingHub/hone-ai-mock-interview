"use client";

import { useMemo, useState, type Dispatch, type SetStateAction } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, BookOpen, Loader2 } from "lucide-react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { useAuth } from "@/features/auth/session-provider";
import { InterviewLocaleSelector } from "@/features/interview-locale/interview-locale-selector";
import { useInterviewLocale } from "@/features/interview-locale/use-interview-locale";
import { SessionQuotaNotice } from "@/features/session-quota/session-quota-notice";
import { StudyItemCard } from "@/features/study/study-item-card";
import { StudyResumeBanner } from "@/features/study/study-resume-banner";
import { StudySelectionBar } from "@/features/study/study-selection-bar";
import {
  getStudyPanelId,
  getStudyTabId,
  StudyTabs,
  type StudyTab,
} from "@/features/study/study-tabs";
import { WeakAnswerCard } from "@/features/study/weak-answer-card";
import { setLastReviewSessionId } from "@/features/study/lib/review-session-storage";
import { trackEvent } from "@/lib/analytics";
import { ApiError } from "@/lib/api/client";
import { reviewSessionsApi } from "@/lib/api/review-sessions";
import { useDeleteReviewItem } from "@/lib/query/hooks/use-delete-review-item";
import { useDeleteWeakAnswer } from "@/lib/query/hooks/use-delete-weak-answer";
import { useOpenReviewSessions } from "@/lib/query/hooks/use-open-review-sessions";
import { useReviewItems } from "@/lib/query/hooks/use-review-items";
import { useSessionQuota } from "@/lib/query/hooks/use-session-quota";
import { useUpdateReviewItemStatus } from "@/lib/query/hooks/use-update-review-item-status";
import { useWeakAnswers } from "@/lib/query/hooks/use-weak-answers";
import { queryKeys } from "@/lib/query/keys";
import { AppEmptyState } from "@/components/app/app-empty-state";
import { AppPageHeader } from "@/components/app/app-page-header";
import { AppErrorState, getErrorMessage } from "@/components/app/app-error-state";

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
  const router = useRouter();
  const queryClient = useQueryClient();
  const { getAccessToken } = useAuth();
  const { locale } = useInterviewLocale();
  const { t } = useAppLocale();
  const updateStatus = useUpdateReviewItemStatus();
  const deleteReviewItem = useDeleteReviewItem();
  const deleteWeakAnswer = useDeleteWeakAnswer();

  const [activeTab, setActiveTab] = useState<StudyTab>("active");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [isStarting, setIsStarting] = useState(false);

  const reviewQuery = useReviewItems(
    activeTab === "learned" ? "learned" : "active",
  );
  const items = useMemo(
    () => reviewQuery.data?.reviewItems ?? [],
    [reviewQuery.data?.reviewItems],
  );

  const weakAnswersQuery = useWeakAnswers();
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
    if (effectiveSelectedIds.size === 0 || isStarting) {
      return;
    }

    const token = await getAccessToken();
    if (!token) {
      toast.error(t.study.notAuthenticated);
      return;
    }

    setIsStarting(true);
    try {
      const response = await reviewSessionsApi.create(token, {
        reviewItemIds: [...effectiveSelectedIds],
        interviewLocale: locale,
      });
      trackEvent({
        name: "review_session_started",
        properties: { items: effectiveSelectedIds.size },
      });
      setLastReviewSessionId(response.id);
      void queryClient.invalidateQueries({ queryKey: queryKeys.sessionQuota });
      router.push(`/review-session/${response.id}`);
    } catch (err) {
      toast.error(
        getErrorMessage(err, t.study.hub.startFailed),
      );
      if (err instanceof ApiError && err.status === 404) {
        setSelectedIds(new Set());
        void queryClient.invalidateQueries({ queryKey: ["review-items"] });
      }
      if (err instanceof ApiError && err.status === 429) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.sessionQuota });
      }
    } finally {
      setIsStarting(false);
    }
  }

  const showSelection = activeTab === "active" && items.length > 0;
  const inactiveTabs = ALL_TABS.filter((tab) => tab !== activeTab);
  const isItemPending = (itemId: string) =>
    (updateStatus.isPending && updateStatus.variables?.itemId === itemId) ||
    (deleteReviewItem.isPending && deleteReviewItem.variables === itemId);
  const isWeakAnswerPending = (id: string) =>
    deleteWeakAnswer.isPending && deleteWeakAnswer.variables === id;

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

      <StudyTabs activeTab={activeTab} onTabChange={handleTabChange} />

      <div
        id={getStudyPanelId(activeTab)}
        role="tabpanel"
        aria-labelledby={getStudyTabId(activeTab)}
        tabIndex={0}
        className="space-y-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2"
      >
        {activeTab !== "insufficient" && reviewQuery.isLoading && (
          <div
            className="flex items-center gap-2 py-12 text-sm text-text-base"
            role="status"
          >
            <Loader2 className="h-4 w-4 animate-spin" />
            {t.study.hub.loadingTopics}
          </div>
        )}

        {activeTab !== "insufficient" && reviewQuery.error && (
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
          !reviewQuery.error &&
          items.length === 0 &&
          activeTab === "active" && (
            <AppEmptyState
              icon={<BookOpen className="h-6 w-6" />}
              title={t.study.hub.emptyActiveTitle}
              description={t.study.hub.emptyActiveDescription}
              action={
                <Link
                  href="/practice"
                  className="inline-flex min-h-11 cursor-pointer items-center rounded-full bg-jade-deep px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-ink-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2"
                >
                  {t.study.hub.goToPractice}
                </Link>
              }
            />
          )}

        {activeTab !== "insufficient" &&
          !reviewQuery.isLoading &&
          !reviewQuery.error &&
          items.length === 0 &&
          activeTab === "learned" && (
            <AppEmptyState title={t.study.hub.emptyLearnedTitle} />
          )}

        {activeTab !== "insufficient" &&
          !reviewQuery.isLoading &&
          !reviewQuery.error &&
          items.length > 0 && (
            <ul className="list-none space-y-4">
              {items.map((item) => (
                <StudyItemCard
                  key={item.id}
                  item={item}
                  selectable={showSelection}
                  selected={effectiveSelectedIds.has(item.id)}
                  onSelectToggle={
                    showSelection && !isItemPending(item.id)
                      ? () => handleSelectToggle(item.id)
                      : undefined
                  }
                  onMarkLearned={
                    !isItemPending(item.id)
                      ? () => void handleMarkLearned(item.id)
                      : undefined
                  }
                  onReactivate={
                    !isItemPending(item.id)
                      ? () => void handleReactivate(item.id)
                      : undefined
                  }
                  onDelete={
                    !isItemPending(item.id)
                      ? () => void handleDelete(item.id)
                      : undefined
                  }
                />
              ))}
            </ul>
          )}

        {showSelection && (
          <StudySelectionBar
            selectedCount={effectiveSelectedIds.size}
            onStart={() => void handleStartSession()}
            isStarting={isStarting}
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

        {activeTab === "insufficient" && weakAnswersQuery.error && (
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
          !weakAnswersQuery.error &&
          weakAnswers.length === 0 && (
            <AppEmptyState
              icon={<AlertTriangle className="h-6 w-6" />}
              title={t.study.hub.emptyAnswersTitle}
              description={t.study.hub.emptyAnswersDescription}
            />
          )}

        {activeTab === "insufficient" &&
          !weakAnswersQuery.isLoading &&
          !weakAnswersQuery.error &&
          weakAnswers.length > 0 && (
            <ul className="list-none space-y-4">
              {weakAnswers.map((item) => (
                <WeakAnswerCard
                  key={item.id}
                  item={item}
                  onDelete={
                    !isWeakAnswerPending(item.id)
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
