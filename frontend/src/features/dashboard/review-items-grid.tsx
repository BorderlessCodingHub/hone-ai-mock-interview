"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, Check, Loader2, Play } from "lucide-react";

import { formatDate } from "@/features/app-locale/lib/format";
import { getTopicCardLabels } from "@/features/study/lib/format-topic-angle";
import { studyRoadmapHref } from "@/features/study/roadmap/roadmap-state";
import {
  StudyTopicCard,
  topicCardPrimaryActionClass,
  topicCardSecondaryActionClass,
  topicCardTertiaryActionClass,
} from "@/features/study/study-topic-card";
import { useStartReviewSession } from "@/features/study/use-start-review-session";
import { useSessionQuota } from "@/lib/query/hooks/use-session-quota";
import { useUpdateReviewItemStatus } from "@/lib/query/hooks/use-update-review-item-status";
import type { ReviewItem } from "@/types/review-items";
import { AppCard } from "@/components/app/app-card";
import {
  AppEmptyState,
  appEmptyStateActionClass,
} from "@/components/app/app-empty-state";
import {
  EmptyStatePreview,
  GhostCards,
} from "@/components/app/empty-state-preview";
import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { useOfflineLock } from "@/lib/use-offline-lock";
import {
  ContentTranslationAnnouncer,
  ContentTranslationNotice,
} from "@/features/study/content-translation-ui";
import type { ContentTranslation } from "@/lib/query/hooks/use-content-translation";

export function ReviewItemsGrid({
  items,
  limit,
  headingLevel = 3,
  showDate = true,
  translation,
  isNewUser = false,
}: {
  items: ReviewItem[];
  limit?: number;
  /** Heading level of each card title, one below the section heading. */
  headingLevel?: 2 | 3 | 4;
  /** Show when each topic was added (off where the list is one interview's). */
  showDate?: boolean;
  /** Translation state of the list after a language switch. */
  translation?: ContentTranslation;
  /** No finished interview yet: the empty list says what will appear. */
  isNewUser?: boolean;
}) {
  const { t, locale } = useAppLocale();
  const { offline, hint: offlineHint } = useOfflineLock();
  const copy = t.dashboard.reviewItems;
  const visible = limit ? items.slice(0, limit) : items;
  const startReviewSession = useStartReviewSession();
  const updateStatus = useUpdateReviewItemStatus();
  const quotaQuery = useSessionQuota();
  const quotaExhausted =
    quotaQuery.isSuccess && quotaQuery.data?.study.remaining === 0;
  const translating = translation?.translating ?? false;

  if (visible.length === 0) {
    return (
      <AppCard>
        <AppEmptyState
          headingLevel={3}
          title={isNewUser ? copy.newTitle : copy.emptyTitle}
          description={isNewUser ? copy.newDescription : copy.emptyDescription}
          preview={
            isNewUser ? (
              <EmptyStatePreview label={t.common.emptyPreview}>
                <GhostCards />
              </EmptyStatePreview>
            ) : undefined
          }
          action={
            <Link href="/practice" className={appEmptyStateActionClass}>
              {copy.startPractice}
            </Link>
          }
        />
      </AppCard>
    );
  }

  // Columns follow the space the grid gets (the feedback page puts it beside
  // a report list), not the viewport: 1 → 2 → 3 as the container widens.
  return (
    <div className="@container space-y-4">
      {translation && (
        <>
          <ContentTranslationAnnouncer translation={translation} />
          <ContentTranslationNotice translation={translation} />
        </>
      )}
      <ul className="grid list-none gap-4 @xl:grid-cols-2 @4xl:grid-cols-3">
        {visible.map((item, index) => {
          const { title } = getTopicCardLabels(item.topic, item.angle);
          const isStarting = startReviewSession.isStartingItem(item.id);
          const isUpdating =
            updateStatus.isPending &&
            updateStatus.variables?.itemId === item.id;

          return (
            <StudyTopicCard
              key={item.id}
              item={item}
              index={index}
              translating={translating}
              headingLevel={headingLevel}
              meta={
                showDate
                  ? t.study.item.addedOn(formatDate(locale, item.createdAt))
                  : undefined
              }
              actions={
                <>
                  <Link
                    href={studyRoadmapHref(item.id)}
                    aria-label={t.study.roadmap.studyLabel(title)}
                    className={topicCardPrimaryActionClass}
                  >
                    <BookOpen aria-hidden="true" className="h-3.5 w-3.5" />
                    {t.study.roadmap.study}
                  </Link>
                  {quotaExhausted ? (
                    // No study sessions left: send them to Study, which says
                    // when the next one opens, instead of a dead button.
                    <Link
                      href="/study"
                      title={t.study.item.practiceQuotaExhausted}
                      className={topicCardSecondaryActionClass}
                    >
                      <Play aria-hidden="true" className="h-3.5 w-3.5" />
                      {t.study.item.practice}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void startReviewSession.start([item.id])}
                      disabled={
                        startReviewSession.isStarting || offline || translating
                      }
                      title={offlineHint}
                      aria-busy={isStarting}
                      aria-label={t.study.item.practiceLabel(title)}
                      className={topicCardSecondaryActionClass}
                    >
                      {isStarting ? (
                        <Loader2
                          aria-hidden="true"
                          className="h-3.5 w-3.5 animate-spin"
                        />
                      ) : (
                        <Play aria-hidden="true" className="h-3.5 w-3.5" />
                      )}
                      {isStarting
                        ? t.study.selection.starting
                        : t.study.item.practice}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      updateStatus.mutate({
                        itemId: item.id,
                        status: "learned",
                      })
                    }
                    disabled={
                      isUpdating || isStarting || offline || translating
                    }
                    title={offlineHint}
                    aria-label={t.study.item.markLearnedLabel(title)}
                    className={topicCardTertiaryActionClass}
                  >
                    <Check aria-hidden="true" className="h-3.5 w-3.5" />
                    {t.study.item.markLearnedShort}
                  </button>
                </>
              }
            />
          );
        })}
      </ul>
    </div>
  );
}

export function ReviewItemsSectionHeader() {
  const { t } = useAppLocale();
  const copy = t.dashboard.reviewItems;
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="landing-tag mb-1 text-text-base!">{copy.eyebrow}</p>
        <h2 className="instrument-serif text-2xl leading-tight text-ink-black">
          {copy.title}
        </h2>
        <p className="manrope mt-1 text-xs text-text-base">
          {copy.description}
        </p>
      </div>
      <Link
        href="/feedback"
        className="manrope flex min-h-11 items-center gap-1.5 text-sm font-medium text-jade-deep underline-offset-4 transition-colors hover:text-ink-black hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade-deep"
      >
        {t.common.viewAll}
        <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
      </Link>
    </div>
  );
}
