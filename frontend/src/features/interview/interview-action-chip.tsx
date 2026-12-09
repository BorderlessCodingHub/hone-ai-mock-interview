import { Flag, RotateCcw, SkipForward } from "lucide-react";

import type { InterviewAction } from "@/types/interview";

import type { InterviewActionsCopy } from "./interview-actions-copy";

const iconByAction = {
  repeat: RotateCcw,
  skip: SkipForward,
  end: Flag,
} as const;

/**
 * A candidate action (repeat / skip / end) in the transcript: a small,
 * centered system note instead of an answer bubble.
 */
export function InterviewActionChip({
  action,
  copy,
}: {
  action: InterviewAction;
  copy: InterviewActionsCopy;
}) {
  const Icon = iconByAction[action];
  const text =
    action === "repeat"
      ? copy.chipRepeat
      : action === "skip"
        ? copy.chipSkip
        : copy.chipEnd;

  return (
    <div className="flex justify-center px-2">
      <p
        className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-mist-gray px-3 py-1 text-xs font-medium text-text-base"
        data-testid="interview-action-chip"
        data-kind={action}
      >
        <Icon className="size-3.5 shrink-0" aria-hidden />
        <span className="min-w-0">{text}</span>
      </p>
    </div>
  );
}
