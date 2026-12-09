import { Flag, Loader2, RotateCcw, SkipForward } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/lib/utils";
import type { InterviewAction } from "@/types/interview";

import type { InterviewActionsCopy } from "./interview-actions-copy";

type ActionChipProps = Omit<ComponentProps<"button">, "children"> & {
  icon: ReactNode;
  label: string;
  isWorking: boolean;
  tone: "soft" | "quiet";
};

/**
 * A small action chip: a 44px tall hit area around a 32px pill, so the row
 * stays slim without small tap targets.
 */
function ActionChip({
  icon,
  label,
  isWorking,
  tone,
  className,
  ...props
}: ActionChipProps) {
  return (
    <button
      type="button"
      aria-busy={isWorking || undefined}
      className={cn(
        "group inline-flex h-11 shrink-0 cursor-pointer items-center focus-visible:outline-none disabled:cursor-default",
        className,
      )}
      {...props}
    >
      <span
        className={cn(
          "flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors group-focus-visible:ring-2 group-focus-visible:ring-jade group-focus-visible:ring-offset-1",
          tone === "soft"
            ? "border border-border-hairline bg-paper-white text-ink-black group-hover:bg-mist-gray"
            : "text-text-base group-hover:bg-mist-gray group-hover:text-ink-black",
          // The tapped action stays solid while it is on its way; the
          // others fade back.
          isWorking
            ? "bg-mist-gray"
            : "group-disabled:border-transparent group-disabled:bg-transparent group-disabled:text-smoke-gray group-disabled:group-hover:bg-transparent",
        )}
      >
        {isWorking ? (
          <Loader2 className="size-3.5 animate-spin" aria-hidden />
        ) : (
          icon
        )}
        {label}
      </span>
    </button>
  );
}

type InterviewActionsBarProps = {
  copy: InterviewActionsCopy;
  isEnabled: boolean;
  /** The action on its way, until the interviewer starts replying. */
  workingAction: InterviewAction | null;
  onAction: (action: InterviewAction) => void;
};

/**
 * Repeat / Skip on the left, End on the right: a slim row just above the
 * composer card, its pills lined up with the card's edges. It never leaves
 * during the interview (only disables), so the composer does not jump.
 */
export function InterviewActionsBar({
  copy,
  isEnabled,
  workingAction,
  onAction,
}: InterviewActionsBarProps) {
  const isDisabled = !isEnabled || workingAction !== null;

  return (
    <div
      role="group"
      aria-label={copy.groupLabel}
      data-testid="interview-actions"
      // The 44px hit areas overlap the gaps above and below; the visible
      // pills sit 6px from the composer card.
      className="-mt-1.5 -mb-0.5 flex shrink-0 items-center justify-between gap-2"
    >
      <div className="flex items-center gap-1.5">
        <ActionChip
          tone="soft"
          icon={<RotateCcw className="size-3.5" aria-hidden />}
          label={copy.repeat}
          aria-label={copy.repeatLabel}
          title={copy.repeatLabel}
          isWorking={workingAction === "repeat"}
          disabled={isDisabled}
          onClick={() => onAction("repeat")}
          data-testid="interview-action-repeat"
        />
        <ActionChip
          tone="soft"
          icon={<SkipForward className="size-3.5" aria-hidden />}
          label={copy.skip}
          aria-label={copy.skipLabel}
          title={copy.skipLabel}
          isWorking={workingAction === "skip"}
          disabled={isDisabled}
          onClick={() => onAction("skip")}
          data-testid="interview-action-skip"
        />
      </div>
      <ActionChip
        tone="quiet"
        icon={<Flag className="size-3.5" aria-hidden />}
        label={copy.end}
        aria-label={copy.endLabel}
        title={copy.endLabel}
        isWorking={workingAction === "end"}
        disabled={isDisabled}
        onClick={() => onAction("end")}
        data-testid="interview-action-end"
      />
    </div>
  );
}
