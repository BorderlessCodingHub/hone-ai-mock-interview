import { RotateCw, WifiOff } from "lucide-react";

import type { ComposerStatusCopy } from "./composer-status-copy";

type InterviewConnectionLostProps = {
  copy: ComposerStatusCopy;
  onResume: () => void;
  /** Offline: Resume waits for the connection (the banner says why). */
  canResume: boolean;
};

/**
 * Shown in the chat, after the last message, when a reply could not be
 * recovered automatically: instead of an endless "typing…", say so and
 * offer Resume (the same turn again, so it is never answered twice).
 */
export function InterviewConnectionLost({
  copy,
  onResume,
  canResume,
}: InterviewConnectionLostProps) {
  return (
    <div
      className="mx-auto flex w-fit max-w-full flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-2xl border border-border-hairline bg-paper-white px-4 py-2 text-center text-xs text-text-base shadow-(--shadow-subtle-3)"
      data-testid="connection-lost"
    >
      <p role="status" className="inline-flex items-center gap-1.5">
        <WifiOff className="size-3.5 shrink-0 text-text-soft" aria-hidden />
        <span>
          <span className="font-semibold text-ink-black">
            {copy.connectionLost}
          </span>
          {" · "}
          {copy.connectionLostDetail}
        </span>
      </p>
      <button
        type="button"
        onClick={onResume}
        disabled={!canResume}
        aria-label={copy.resumeLabel}
        data-testid="connection-lost-resume"
        className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full px-3 font-semibold text-jade-deep transition-colors hover:bg-jade-pale disabled:cursor-not-allowed disabled:opacity-50 md:min-h-8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2"
      >
        <RotateCw className="size-3.5" aria-hidden />
        {copy.resume}
      </button>
    </div>
  );
}
