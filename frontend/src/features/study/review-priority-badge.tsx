"use client";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { cn } from "@/lib/utils";
import type { ReviewPriority } from "@/types/review-items";

const PRIORITY_STYLES: Record<ReviewPriority, string> = {
  high: "bg-red-100 text-red-700",
  medium: "bg-jade-pale text-jade-deep",
  low: "bg-mist-gray text-text-base",
};

type ReviewPriorityBadgeProps = {
  priority: ReviewPriority;
  className?: string;
};

export function ReviewPriorityBadge({
  priority,
  className,
}: ReviewPriorityBadgeProps) {
  const { t } = useAppLocale();

  return (
    <span
      className={cn(
        "inline-block rounded-full px-2.5 py-1 text-[11px] font-semibold",
        PRIORITY_STYLES[priority],
        className,
      )}
    >
      {t.study.priority[priority]}
    </span>
  );
}
