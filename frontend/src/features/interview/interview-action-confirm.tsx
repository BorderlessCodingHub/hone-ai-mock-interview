"use client";

import { useRef, useState } from "react";
import { AlertDialog } from "@base-ui/react/alert-dialog";

import { cn } from "@/lib/utils";

import type { InterviewActionsCopy } from "./interview-actions-copy";

export type ConfirmableAction = "skip" | "end";

type InterviewActionConfirmProps = {
  /** The action waiting for confirmation; null keeps the dialog closed. */
  action: ConfirmableAction | null;
  /** Whether an unsent draft would be dropped (adds a note when ending). */
  hasDraft: boolean;
  copy: InterviewActionsCopy;
  onConfirm: (action: ConfirmableAction) => void;
  onCancel: () => void;
};

const buttonClassName =
  "inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-full px-5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2 sm:w-auto";

/**
 * Asks before an action that cannot be undone: ending the interview, or
 * skipping a question with an unsent answer. A bottom sheet on phones, a
 * centered dialog from sm up. Focus is trapped, starts on the safe choice
 * (Cancel), and Esc cancels.
 */
export function InterviewActionConfirm({
  action,
  hasDraft,
  copy,
  onConfirm,
  onCancel,
}: InterviewActionConfirmProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  // Keep the last action's text while the dialog animates out.
  const [shown, setShown] = useState<ConfirmableAction>(action ?? "end");
  if (action && action !== shown) setShown(action);
  const isEnd = shown === "end";

  return (
    <AlertDialog.Root
      open={action !== null}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 isolate z-50 bg-ink-black/25 duration-200 supports-backdrop-filter:backdrop-blur-[2px] data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 motion-reduce:animate-none" />
        <AlertDialog.Popup
          initialFocus={cancelRef}
          data-testid="interview-action-confirm"
          data-action={shown}
          className={cn(
            "fixed z-50 flex flex-col gap-5 bg-paper-white text-ink-black shadow-(--shadow-elevated) outline-none",
            // Phones: a sheet from the bottom edge, clear of the home bar.
            "inset-x-0 bottom-0 rounded-t-3xl px-5 pt-3 pb-[calc(env(safe-area-inset-bottom,0px)+1.25rem)] duration-300 ease-out data-open:animate-in data-open:slide-in-from-bottom data-closed:animate-out data-closed:slide-out-to-bottom data-closed:duration-200",
            // sm and up: a centered dialog.
            "sm:inset-auto sm:top-1/2 sm:left-1/2 sm:w-[calc(100%-2rem)] sm:max-w-sm sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:p-6 sm:duration-150 sm:data-open:slide-in-from-bottom-0 sm:data-open:fade-in-0 sm:data-open:zoom-in-95 sm:data-closed:slide-out-to-bottom-0 sm:data-closed:fade-out-0 sm:data-closed:zoom-out-95",
            "motion-reduce:animate-none",
          )}
        >
          {/* Sheet grabber (decorative). */}
          <span
            aria-hidden
            className="mx-auto -mb-1 h-1 w-9 rounded-full bg-border-strong sm:hidden"
          />
          <div className="space-y-1.5">
            <AlertDialog.Title className="text-base font-semibold text-ink-black">
              {isEnd ? copy.endTitle : copy.skipTitle}
            </AlertDialog.Title>
            <AlertDialog.Description className="text-sm leading-relaxed text-text-base">
              {isEnd ? copy.endDescription : copy.skipDescription}
              {isEnd && hasDraft && ` ${copy.endDraftNote}`}
            </AlertDialog.Description>
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <AlertDialog.Close
              ref={cancelRef}
              className={cn(
                buttonClassName,
                "border border-border-hairline bg-paper-white text-ink-black hover:bg-mist-gray",
              )}
              data-testid="interview-action-confirm-cancel"
            >
              {isEnd ? copy.cancel : copy.keepAnswering}
            </AlertDialog.Close>
            <button
              type="button"
              onClick={() => onConfirm(shown)}
              className={cn(
                buttonClassName,
                isEnd
                  ? "bg-(--status-critical-foreground) text-white hover:bg-[#9a4035]"
                  : "bg-ink-black text-white hover:bg-ink-black/85",
              )}
              data-testid="interview-action-confirm-submit"
            >
              {isEnd ? copy.endConfirm : copy.skipConfirm}
            </button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
