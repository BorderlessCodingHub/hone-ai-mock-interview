"use client";

import Link from "next/link";
import {
  BookOpen,
  Check,
  Loader2,
  Play,
  RotateCcw,
  Trash2,
} from "lucide-react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { formatDate } from "@/features/app-locale/lib/format";
import { useConfirmDialog } from "@/components/providers/confirm-dialog-provider";
import { getTopicCardLabels } from "@/features/study/lib/format-topic-angle";
import { RoadmapCardSummary } from "@/features/study/roadmap/roadmap-card-summary";
import { studyRoadmapHref } from "@/features/study/roadmap/roadmap-state";
import {
  StudyTopicCard,
  topicCardPrimaryActionClass,
  topicCardSecondaryActionClass,
  topicCardTertiaryActionClass,
} from "@/features/study/study-topic-card";
import type { ReviewItem } from "@/types/review-items";

type StudyItemCardProps = {
  item: ReviewItem;
  selectable?: boolean;
  selected?: boolean;
  onSelectToggle?: () => void;
  /** Starts a review session with just this topic. */
  onPractice?: () => void;
  isPracticing?: boolean;
  /** Id of the notice explaining why Practice is disabled (quota). */
  practiceDisabledReasonId?: string;
  onMarkLearned?: () => void;
  onReactivate?: () => void;
  onDelete?: () => void;
  /** The text is being translated: placeholder lines over it. */
  translating?: boolean;
  /** Position in the list, to stagger the translation shimmer. */
  index?: number;
};

export function StudyItemCard({
  item,
  selectable = false,
  selected = false,
  onSelectToggle,
  onPractice,
  isPracticing = false,
  practiceDisabledReasonId,
  onMarkLearned,
  onReactivate,
  onDelete,
  translating = false,
  index = 0,
}: StudyItemCardProps) {
  const { t, locale } = useAppLocale();
  const confirmDialog = useConfirmDialog();
  const isActive = item.status === "active";
  const { title } = getTopicCardLabels(item.topic, item.angle);

  async function handleDelete() {
    const confirmed = await confirmDialog({
      title: t.study.item.deleteTitle,
      description: t.study.item.deleteDescription(title),
    });
    if (confirmed) onDelete?.();
  }

  const meta =
    !isActive && item.learnedAt
      ? t.study.item.learnedOn(formatDate(locale, item.learnedAt))
      : t.study.item.addedOn(formatDate(locale, item.createdAt));

  return (
    <StudyTopicCard
      item={item}
      headingLevel={2}
      selected={selectable && selected}
      translating={translating}
      index={index}
      // Own height: opening the notes on one card must not stretch its row.
      className="h-auto"
      details={<RoadmapCardSummary roadmap={item.roadmap} />}
      meta={meta}
      metaAction={
        <button
          type="button"
          onClick={handleDelete}
          disabled={!onDelete}
          aria-label={t.study.item.deleteLabel(title)}
          title={t.common.delete}
          className="-my-3 -mr-3 inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-red-700 transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Trash2 aria-hidden="true" className="h-4 w-4" />
        </button>
      }
      leading={
        selectable && (
          // The label pads the 16-20px checkbox out to a 44px touch target
          // without moving it (negative margin cancels the padding).
          <label className="-m-3 flex shrink-0 cursor-pointer p-3 md:m-0 md:p-0">
            <input
              type="checkbox"
              checked={selected}
              onChange={onSelectToggle}
              className="h-5 w-5 cursor-pointer accent-jade focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2 md:h-4 md:w-4"
              aria-label={t.study.item.select(title)}
            />
          </label>
        )
      }
      actions={
        isActive ? (
          <>
            <Link
              href={studyRoadmapHref(item.id)}
              aria-label={t.study.roadmap.studyLabel(title)}
              className={topicCardPrimaryActionClass}
            >
              <BookOpen aria-hidden="true" className="h-3.5 w-3.5" />
              {t.study.roadmap.study}
            </Link>
            <button
              type="button"
              onClick={onPractice}
              disabled={!onPractice}
              aria-busy={isPracticing}
              aria-label={t.study.item.practiceLabel(title)}
              aria-describedby={
                !onPractice ? practiceDisabledReasonId : undefined
              }
              className={topicCardSecondaryActionClass}
            >
              {isPracticing ? (
                <Loader2
                  aria-hidden="true"
                  className="h-3.5 w-3.5 animate-spin"
                />
              ) : (
                <Play aria-hidden="true" className="h-3.5 w-3.5" />
              )}
              {isPracticing
                ? t.study.selection.starting
                : t.study.item.practice}
            </button>
            <button
              type="button"
              onClick={onMarkLearned}
              disabled={!onMarkLearned}
              aria-label={t.study.item.markLearnedLabel(title)}
              className={topicCardTertiaryActionClass}
            >
              <Check aria-hidden="true" className="h-3.5 w-3.5" />
              {t.study.item.markLearnedShort}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={onReactivate}
            disabled={!onReactivate}
            className={topicCardSecondaryActionClass}
          >
            <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
            {t.study.item.reactivate}
          </button>
        )
      }
    />
  );
}
