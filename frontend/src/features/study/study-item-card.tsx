"use client";

import Link from "next/link";
import { BookOpen, RotateCcw, Trash2 } from "lucide-react";

import { AppCard } from "@/components/app/app-card";
import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { formatDate } from "@/features/app-locale/lib/format";
import { useConfirmDialog } from "@/components/providers/confirm-dialog-provider";
import {
  TranslatingBadge,
  TranslatingText,
} from "@/features/study/content-translation-ui";
import {
  getTopicLoopLabels,
  getVisibleThemeLabel,
} from "@/features/study/lib/format-topic-angle";
import { ReviewPriorityIndicator } from "@/features/study/review-priority-indicator";
import { RoadmapCardSummary } from "@/features/study/roadmap/roadmap-card-summary";
import { studyRoadmapHref } from "@/features/study/roadmap/roadmap-state";
import {
  topicCardPrimaryActionClass,
  topicCardSecondaryActionClass,
} from "@/features/study/study-topic-card";
import { cn } from "@/lib/utils";
import type { ReviewItem } from "@/types/review-items";

type StudyItemCardProps = {
  item: ReviewItem;
  selectable?: boolean;
  selected?: boolean;
  onSelectToggle?: () => void;
  onReactivate?: () => void;
  onDelete?: () => void;
  /** The text is being translated: placeholder lines over it. */
  translating?: boolean;
  /** Position in the list, to stagger the translation shimmer. */
  index?: number;
};

/**
 * A lean study topic on /study: "{theme} · {priority}", the topic as the
 * heading, "Reinforce: {angle}" (the facet that exposed the gap),
 * the interviewer's real question (when the topic is linked to it) and one
 * action, "Study". Practice and "Mark learned" live on the topic page.
 * The card keeps its own height, so opening the notes never stretches the
 * neighbor in its row.
 */
export function StudyItemCard({
  item,
  selectable = false,
  selected = false,
  onSelectToggle,
  onReactivate,
  onDelete,
  translating = false,
  index = 0,
}: StudyItemCardProps) {
  const { t, locale } = useAppLocale();
  const confirmDialog = useConfirmDialog();
  const isActive = item.status === "active";
  const { title, reinforce } = getTopicLoopLabels(item.topic, item.angle);
  // No theme line when it only repeats the title ("Modelagem de domínio").
  const theme = getVisibleThemeLabel(
    item.theme ? t.study.themes[item.theme] : undefined,
    title,
  );
  const question = item.weakAnswer?.question.trim();
  const copy = t.study.roadmap;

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
    <AppCard
      as="li"
      aria-busy={translating || undefined}
      data-testid="study-item-card"
      className={cn(
        "flex h-auto min-w-0 flex-col p-5",
        selectable && selected && "ring-2 ring-jade ring-offset-2",
      )}
    >
      <div className="flex min-h-5 min-w-0 items-center gap-3">
        {selectable && (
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
        )}
        {translating ? (
          <TranslatingBadge className="flex-1" />
        ) : (
          <p className="flex min-w-0 flex-1 items-center gap-1.5 text-xs font-medium text-text-base">
            {theme && (
              <>
                <span data-testid="study-item-theme" className="min-w-0 truncate">
                  {theme}
                </span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <ReviewPriorityIndicator priority={item.priority} />
          </p>
        )}
      </div>

      <TranslatingText translating={translating} index={index}>
        <h2 className="mt-1.5 text-base leading-snug font-semibold wrap-break-word text-ink-black">
          {title}
        </h2>
        {reinforce && (
          <p
            data-testid="study-item-reinforce"
            className="mt-1 text-sm leading-snug font-medium wrap-break-word text-jade-deep"
          >
            {copy.loop.reinforceLine(reinforce)}
          </p>
        )}
        {question && (
          <p
            data-testid="study-item-question"
            className="mt-2 line-clamp-3 text-sm leading-relaxed wrap-break-word text-text-base italic"
          >
            <span className="sr-only">{copy.loop.questionLabel}: </span>“
            {question}”
          </p>
        )}
      </TranslatingText>

      <RoadmapCardSummary roadmap={item.roadmap} />

      <div className="mt-auto pt-4">
        <div className="flex min-h-5 items-center justify-between gap-3">
          <p className="text-xs text-text-base">{meta}</p>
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
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border-hairline pt-3">
          {isActive ? (
            <Link
              href={studyRoadmapHref(item.id)}
              aria-label={copy.studyLabel(title)}
              className={topicCardPrimaryActionClass}
            >
              <BookOpen aria-hidden="true" className="h-3.5 w-3.5" />
              {copy.study}
            </Link>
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
          )}
        </div>
      </div>
    </AppCard>
  );
}
