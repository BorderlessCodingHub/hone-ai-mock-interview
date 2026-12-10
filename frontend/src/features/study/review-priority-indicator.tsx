"use client";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { cn } from "@/lib/utils";
import type { ReviewPriority } from "@/types/review-items";

const DOT_STYLES: Record<ReviewPriority, string> = {
  high: "bg-(--status-critical-foreground)",
  medium: "bg-jade",
  low: "bg-(--status-neutral-foreground)/45",
};

const LABEL_STYLES: Record<ReviewPriority, string> = {
  high: "text-(--status-critical-foreground)",
  medium: "text-jade-deep",
  low: "text-text-base",
};

type ReviewPriorityIndicatorProps = {
  priority: ReviewPriority;
  className?: string;
};

/**
 * Compact priority marker (colored dot + "High"/"Alta") for card headers.
 * Screen readers get the full "High priority" wording.
 */
export function ReviewPriorityIndicator({
  priority,
  className,
}: ReviewPriorityIndicatorProps) {
  const { t } = useAppLocale();

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold",
        LABEL_STYLES[priority],
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn("h-2 w-2 rounded-full", DOT_STYLES[priority])}
      />
      <span aria-hidden="true">{t.study.priorityShort[priority]}</span>
      <span className="sr-only">{t.study.priority[priority]}</span>
    </span>
  );
}
