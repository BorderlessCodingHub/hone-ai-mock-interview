"use client";

import { useRef, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { Loader2, X } from "lucide-react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { formatRelativeTime } from "@/features/app-locale/lib/format";
import { cn } from "@/lib/utils";

import { toDisplayTurns } from "./lib/display-turns";
import type { OpenInterview, OpenInterviewChoice } from "./lib/open-interview";

export type OpenInterviewDialogProps = {
  /** The unfinished interview to ask about; null keeps the dialog closed. */
  openInterview: OpenInterview | null;
  /** The open interview is being finished (before the new one starts). */
  isFinishing: boolean;
  /** Why finishing failed, shown in the dialog; null when there is none. */
  error: string | null;
  onChoose: (choice: OpenInterviewChoice) => void;
  onClose: () => void;
};

const buttonClassName =
  "inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2";

const FINISH_NOTE_ID = "open-interview-finish-note";

/**
 * Asked before a new interview starts while another one is unfinished:
 * continue it (primary), finish it and start the new one, or start anyway.
 * A bottom sheet on phones, a centered dialog from sm up. Focus is trapped
 * and starts on "Continue"; Esc, the backdrop and the X close it unless the
 * open interview is being finished.
 */
export function OpenInterviewDialog({
  openInterview,
  isFinishing,
  error,
  onChoose,
  onClose,
}: OpenInterviewDialogProps) {
  const { t, locale } = useAppLocale();
  const copy = t.practice.openInterview;
  const continueRef = useRef<HTMLButtonElement>(null);
  // Keep the last interview's text while the dialog animates out.
  const [shown, setShown] = useState<OpenInterview | null>(openInterview);
  if (openInterview && openInterview !== shown) setShown(openInterview);

  const session = shown?.session;
  const display = session
    ? toDisplayTurns(session.turnCount, session.maxTurns)
    : null;

  return (
    <Dialog.Root
      open={openInterview !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 isolate z-50 bg-ink-black/25 duration-200 supports-backdrop-filter:backdrop-blur-[2px] data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 motion-reduce:animate-none" />
        <Dialog.Popup
          initialFocus={continueRef}
          data-testid="open-interview-dialog"
          aria-busy={isFinishing || undefined}
          className={cn(
            "fixed z-50 flex max-h-[calc(100dvh-1rem)] flex-col gap-5 overflow-y-auto bg-paper-white text-ink-black shadow-(--shadow-elevated) outline-none",
            // Phones: a sheet from the bottom edge, clear of the home bar.
            "inset-x-0 bottom-0 rounded-t-3xl px-5 pt-3 pb-[calc(env(safe-area-inset-bottom,0px)+1.25rem)] duration-300 ease-out data-open:animate-in data-open:slide-in-from-bottom data-closed:animate-out data-closed:slide-out-to-bottom data-closed:duration-200",
            // sm and up: a centered dialog.
            "sm:inset-auto sm:top-1/2 sm:left-1/2 sm:w-[calc(100%-2rem)] sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:p-7 sm:duration-150 sm:data-open:slide-in-from-bottom-0 sm:data-open:fade-in-0 sm:data-open:zoom-in-95 sm:data-closed:slide-out-to-bottom-0 sm:data-closed:fade-out-0 sm:data-closed:zoom-out-95",
            "motion-reduce:animate-none",
          )}
        >
          {/* Sheet grabber (decorative). */}
          <span
            aria-hidden
            className="mx-auto -mb-1 h-1 w-9 shrink-0 rounded-full bg-border-strong sm:hidden"
          />

          <div className="flex items-start gap-3">
            <Dialog.Title className="instrument-serif min-w-0 flex-1 pt-1 text-[1.625rem] leading-tight tracking-[-0.01em] text-ink-black text-balance">
              {copy.title}
            </Dialog.Title>
            <Dialog.Close
              aria-label={t.common.close}
              disabled={isFinishing}
              className="-mt-1 -mr-2 inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-text-base transition-colors hover:bg-mist-gray hover:text-ink-black disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade"
            >
              <X className="h-4 w-4" aria-hidden />
            </Dialog.Close>
          </div>

          {session && display && (
            <Dialog.Description
              render={<div />}
              className="space-y-3 text-sm leading-relaxed text-text-base"
            >
              <span className="block rounded-2xl border border-border-hairline bg-fog-white px-4 py-3">
                <span className="block truncate font-semibold text-ink-black">
                  {session.resumeName}
                </span>
                <span className="block text-xs">
                  {t.practice.history.sessionMeta(
                    t.practice.levels[session.level],
                    display.turnCount,
                    display.maxTurns,
                  )}
                </span>
                <span className="mt-1 block">
                  {copy.startedAt(formatRelativeTime(locale, session.createdAt))}
                </span>
              </span>
              {shown.moreCount > 0 && (
                <span className="block">{copy.moreOpen(shown.moreCount)}</span>
              )}
            </Dialog.Description>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-2xl bg-(--status-critical-surface) px-4 py-3 text-sm text-(--status-critical-foreground)"
            >
              {error}
            </p>
          )}

          <div className="flex flex-col gap-2">
            <button
              ref={continueRef}
              type="button"
              disabled={isFinishing}
              onClick={() => onChoose("continue")}
              className={cn(
                buttonClassName,
                "bg-jade-deep text-white hover:bg-ink-black",
              )}
              data-testid="open-interview-continue"
            >
              {copy.continue}
            </button>
            <button
              type="button"
              disabled={isFinishing}
              aria-describedby={FINISH_NOTE_ID}
              onClick={() => onChoose("finish")}
              className={cn(
                buttonClassName,
                "border border-border-hairline bg-paper-white text-ink-black hover:bg-mist-gray",
                // Stays legible while it shows the spinner.
                isFinishing && "disabled:opacity-100",
              )}
              data-testid="open-interview-finish"
            >
              {isFinishing && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              )}
              {isFinishing ? copy.finishing : copy.finishAndStart}
            </button>
            <p
              id={FINISH_NOTE_ID}
              className="px-2 text-center text-xs leading-relaxed text-text-base"
            >
              {copy.finishNote}
            </p>
            <button
              type="button"
              disabled={isFinishing}
              onClick={() => onChoose("startAnyway")}
              className={cn(
                buttonClassName,
                "font-medium text-text-base underline-offset-4 hover:text-ink-black hover:underline",
              )}
              data-testid="open-interview-start-anyway"
            >
              {copy.startAnyway}
            </button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
