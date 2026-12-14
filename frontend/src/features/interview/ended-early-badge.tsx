"use client";

import { Check, Flag, SkipForward, type LucideIcon } from "lucide-react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { cn } from "@/lib/utils";

function SessionNoteBadge({
  icon: Icon,
  label,
  className,
  testId,
}: {
  icon: LucideIcon;
  label: string;
  className?: string;
  testId: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full bg-(--status-neutral-surface) px-2 py-0.5 text-[10px] font-semibold text-(--status-neutral-foreground)",
        className,
      )}
      data-testid={testId}
    >
      <Icon className="size-2.5" aria-hidden />
      {label}
    </span>
  );
}

/**
 * Marks a session the candidate ended before its last question. Same pill
 * as the session status badges ("Finished" / "Active"), with a flag.
 */
export function EndedEarlyBadge({
  label,
  className,
}: {
  label?: string;
  className?: string;
}) {
  const { t } = useAppLocale();
  return (
    <SessionNoteBadge
      icon={Flag}
      label={label ?? t.interview.actions.endedEarly}
      className={className}
      testId="ended-early-badge"
    />
  );
}

/** How many questions the candidate skipped, e.g. "2 questions skipped". */
export function SkippedCountBadge({ label }: { label: string }) {
  return (
    <SessionNoteBadge icon={SkipForward} label={label} testId="skipped-count" />
  );
}

/** A finished interview that ran to its last question. Same pill, in jade. */
export function CompletedBadge({ label }: { label: string }) {
  return (
    <SessionNoteBadge
      icon={Check}
      label={label}
      className="bg-jade-pale text-jade-deep"
      testId="completed-badge"
    />
  );
}
