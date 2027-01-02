"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

import { AppCard } from "@/components/app/app-card";
import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import {
  TranslatingBadge,
  TranslatingText,
} from "@/features/study/content-translation-ui";
import { getTopicCardLabels } from "@/features/study/lib/format-topic-angle";
import { ReviewPriorityIndicator } from "@/features/study/review-priority-indicator";
import { cn } from "@/lib/utils";
import type { ReviewItem } from "@/types/review-items";

/** Filled jade pill: the card's main action ("Practice this topic"). */
export const topicCardPrimaryActionClass =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-jade-deep px-4 py-2 text-xs font-semibold text-paper-white transition-colors hover:bg-ink-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

/** Outlined pill for the secondary action ("Mark learned", "Reactivate"). */
export const topicCardSecondaryActionClass =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-border-hairline px-3.5 py-2 text-xs font-medium text-ink-black transition-colors hover:bg-mist-gray focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

/** Text-only action, the least prominent ("Mark learned" next to two pills). */
export const topicCardTertiaryActionClass =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2.5 py-2 text-xs font-medium text-text-base transition-colors hover:bg-mist-gray hover:text-ink-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

type HeadingLevel = 2 | 3 | 4;

type StudyTopicCardProps = {
  item: Pick<ReviewItem, "topic" | "angle" | "description" | "priority">;
  /** Heading level of the title, to fit the surrounding outline. */
  headingLevel?: HeadingLevel;
  /** Rendered at the start of the eyebrow row (e.g. a selection checkbox). */
  leading?: ReactNode;
  /** Extra content under the description (e.g. the roadmap notes). */
  details?: ReactNode;
  /** Small line under the description (date, learned on …). */
  meta?: ReactNode;
  /** Compact control at the end of the meta line (e.g. a delete icon). */
  metaAction?: ReactNode;
  /** Buttons pinned to the bottom of the card. */
  actions?: ReactNode;
  selected?: boolean;
  /**
   * The text is being re-fetched in the new UI language: show placeholder
   * lines over it (the card keeps its size). Actions are disabled by the
   * caller.
   */
  translating?: boolean;
  /** Position in the list, to stagger the translation shimmer. */
  index?: number;
  className?: string;
  /** data-testid of the card root. */
  testId?: string;
};

/**
 * Study topic ("review item") card shared by the dashboard study list, the
 * interview feedback and the study hub. Topic as eyebrow, angle as title,
 * a compact priority marker, a 3-line description that expands in place and
 * actions pinned to the bottom so cards in a grid row line up.
 */
export function StudyTopicCard({
  item,
  headingLevel = 3,
  leading,
  details,
  meta,
  metaAction,
  actions,
  selected = false,
  translating = false,
  index = 0,
  className,
  testId,
}: StudyTopicCardProps) {
  const { t } = useAppLocale();
  const { eyebrow, title } = getTopicCardLabels(item.topic, item.angle);
  const Heading = `h${headingLevel}` as const;
  const descriptionId = useId();
  const descriptionRef = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [clamped, setClamped] = useState(false);

  // Only offer "Show more" when the 3-line clamp actually hides text. The
  // observer also fires once on observe, which takes the first measurement.
  useEffect(() => {
    const el = descriptionRef.current;
    if (!el || expanded || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      setClamped(el.scrollHeight > el.clientHeight + 1);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [expanded, item.description]);

  return (
    <AppCard
      as="li"
      aria-busy={translating || undefined}
      data-testid={testId}
      className={cn(
        "flex h-full min-w-0 flex-col p-5",
        selected && "ring-2 ring-jade ring-offset-2",
        className,
      )}
    >
      <div className="flex min-h-5 min-w-0 items-center gap-3">
        {leading}
        {translating ? (
          <TranslatingBadge className="flex-1" />
        ) : eyebrow ? (
          <p className="min-w-0 flex-1 truncate text-xs font-medium text-text-base">
            {eyebrow}
          </p>
        ) : (
          <span aria-hidden="true" className="flex-1" />
        )}
        <ReviewPriorityIndicator priority={item.priority} />
      </div>
      <TranslatingText translating={translating} index={index}>
        <Heading className="mt-1.5 text-base leading-snug font-semibold wrap-break-word text-ink-black">
          {title}
        </Heading>

        {item.description && (
          <div className="mt-2">
            <p
              id={descriptionId}
              ref={descriptionRef}
              className={cn(
                "text-sm leading-relaxed whitespace-pre-line text-text-base",
                !expanded && "line-clamp-3",
              )}
            >
              {item.description}
            </p>
            {(clamped || expanded) && (
              <button
                type="button"
                aria-expanded={expanded}
                aria-controls={descriptionId}
                onClick={() => setExpanded((value) => !value)}
                className="-ml-1 mt-1 inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-full px-1 text-xs font-semibold text-jade-deep transition-colors hover:text-ink-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade"
              >
                {expanded ? t.study.item.showLess : t.study.item.showMore}
                <ChevronDown
                  aria-hidden="true"
                  className={cn(
                    "h-3.5 w-3.5 transition-transform",
                    expanded && "rotate-180",
                  )}
                />
              </button>
            )}
          </div>
        )}
      </TranslatingText>

      {details}

      {(meta || metaAction || actions) && (
        <div className="mt-auto pt-4">
          {(meta || metaAction) && (
            <div className="flex min-h-5 items-center justify-between gap-3">
              {meta && <p className="text-xs text-text-base">{meta}</p>}
              {metaAction}
            </div>
          )}
          {actions && (
            <div
              className={cn(
                "flex flex-wrap items-center gap-2",
                (meta || metaAction) &&
                  "mt-3 border-t border-border-hairline pt-3",
              )}
            >
              {actions}
            </div>
          )}
        </div>
      )}
    </AppCard>
  );
}
