"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import { AlertCircle, Check, Mic, Pencil, RotateCcw, X } from "lucide-react";

import type { VoiceAnswer } from "@/features/interview/use-voice-answer";
import { cn } from "@/lib/utils";

type InterviewVoiceReviewProps = {
  voice: VoiceAnswer;
  /** Adds the accepted transcript to the draft. */
  onUse: (text: string) => void;
  /** Called after the panel closes from inside, to put focus somewhere. */
  onClose: () => void;
  canRecord: boolean;
};

const actionClassName =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 md:min-h-8";
const secondaryClassName = cn(
  actionClassName,
  "border-border-hairline bg-paper-white text-ink-black hover:bg-mist-gray",
);
const primaryClassName = cn(
  actionClassName,
  "border-jade-deep bg-jade-deep text-white hover:bg-ink-black",
);

/**
 * The transcript of a voice answer, held apart from the draft until the
 * candidate uses it (as is or edited), records again or discards it. Also
 * shows a failed transcription, which never touches the draft. Escape
 * discards / dismisses; inside the edit box it only stops editing.
 */
export function InterviewVoiceReview({
  voice,
  onUse,
  onClose,
  canRecord,
}: InterviewVoiceReviewProps) {
  const { copy, phase, transcript, error } = voice;
  const titleId = useId();
  const editId = useId();
  const [isEditing, setIsEditing] = useState(false);
  const editRef = useRef<HTMLTextAreaElement>(null);
  const useButtonRef = useRef<HTMLButtonElement>(null);

  // Grow the edit box with the text, up to its CSS max-height.
  useLayoutEffect(() => {
    const el = editRef.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${el.scrollHeight}px`;
  }, [isEditing, transcript]);

  if (phase === "review" && transcript !== null) {
    const text = transcript.trim();

    const close = (action: () => void) => {
      setIsEditing(false);
      action();
      onClose();
    };
    const accept = () =>
      close(() => {
        onUse(text);
        voice.discard();
      });

    return (
      <section
        aria-labelledby={titleId}
        data-testid="voice-review"
        onKeyDown={(event) => {
          if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
          event.preventDefault();
          event.stopPropagation();
          if (event.target === editRef.current) {
            setIsEditing(false);
            requestAnimationFrame(() => useButtonRef.current?.focus());
            return;
          }
          close(voice.discard);
        }}
        className="shrink-0 rounded-2xl border border-jade/40 bg-jade-pale/60 p-3"
      >
        <div className="flex items-start gap-2">
          <Mic
            className="mt-0.5 size-4 shrink-0 text-jade-deep"
            aria-hidden
          />
          <div className="min-w-0 flex-1">
            <p id={titleId} className="text-sm font-semibold text-ink-black">
              {copy.reviewTitle}
            </p>
            <p className="text-xs text-text-base">{copy.reviewHint}</p>
          </div>
        </div>

        {isEditing ? (
          <>
            <label htmlFor={editId} className="sr-only">
              {copy.editLabel}
            </label>
            <textarea
              ref={editRef}
              id={editId}
              autoFocus
              rows={2}
              value={transcript}
              onChange={(event) => voice.setTranscript(event.target.value)}
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  (event.ctrlKey || event.metaKey) &&
                  text
                ) {
                  event.preventDefault();
                  accept();
                }
              }}
              className="mt-2 block max-h-[calc(var(--app-height,100dvh)*0.25)] w-full resize-none overflow-y-auto rounded-xl border border-border-hairline bg-paper-white px-3 py-2 text-base text-ink-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2 md:text-sm"
            />
          </>
        ) : (
          <p
            data-testid="voice-review-text"
            className="mt-2 max-h-[calc(var(--app-height,100dvh)*0.2)] overflow-y-auto whitespace-pre-wrap break-words rounded-xl bg-paper-white px-3 py-2 text-sm text-ink-black"
          >
            {transcript}
          </p>
        )}

        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <button
            ref={useButtonRef}
            type="button"
            onClick={() => accept()}
            disabled={!text}
            aria-label={copy.useLabel}
            className={primaryClassName}
          >
            <Check className="size-4" aria-hidden />
            {copy.use}
          </button>
          {!isEditing && (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              aria-label={copy.editLabel}
              className={secondaryClassName}
            >
              <Pencil className="size-4" aria-hidden />
              {copy.edit}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setIsEditing(false);
              voice.recordAgain();
            }}
            disabled={!canRecord}
            className={secondaryClassName}
          >
            <RotateCcw className="size-4" aria-hidden />
            {copy.reRecord}
          </button>
          <button
            type="button"
            onClick={() => close(voice.discard)}
            className={cn(secondaryClassName, "hover:text-red-700")}
          >
            <X className="size-4" aria-hidden />
            {copy.discard}
          </button>
        </div>
      </section>
    );
  }

  if (phase === "error" && error) {
    return (
      <section
        role="alert"
        data-testid="voice-review-error"
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          event.stopPropagation();
          voice.discard();
          onClose();
        }}
        className="shrink-0 rounded-2xl border border-border-hairline bg-jade-pale/60 p-3"
      >
        <div className="flex items-start gap-2">
          <AlertCircle
            className="mt-0.5 size-4 shrink-0 text-jade-deep"
            aria-hidden
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink-black">
              {copy.errorTitle}
            </p>
            <p className="text-sm text-text-base">{error.message}</p>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {error.canRetry ? (
            <button
              type="button"
              onClick={voice.transcribe}
              className={primaryClassName}
            >
              <RotateCcw className="size-4" aria-hidden />
              {copy.retry}
            </button>
          ) : (
            error.canRecordAgain && (
              <button
                type="button"
                onClick={voice.recordAgain}
                disabled={!canRecord}
                className={primaryClassName}
              >
                <Mic className="size-4" aria-hidden />
                {copy.reRecord}
              </button>
            )
          )}
          <button
            type="button"
            onClick={() => {
              voice.discard();
              onClose();
            }}
            className={secondaryClassName}
          >
            <X className="size-4" aria-hidden />
            {copy.dismiss}
          </button>
        </div>
      </section>
    );
  }

  return null;
}
