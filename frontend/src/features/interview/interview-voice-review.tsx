"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import { AlertCircle, Check, Mic, Pencil, RotateCcw, X } from "lucide-react";

import { ComposerButton } from "@/features/interview/composer-button";
import type { VoiceAnswer } from "@/features/interview/use-voice-answer";

type InterviewVoiceReviewProps = {
  voice: VoiceAnswer;
  /** Adds the accepted transcript to the draft. */
  onUse: (text: string) => void;
  /** Called after the panel closes from inside, to put focus somewhere. */
  onClose: () => void;
  canRecord: boolean;
};

// The panel is the top region of the composer card: a tinted strip above
// the answer field, one header line and one row of actions.
const panelClassName =
  "shrink-0 border-b border-jade/20 bg-jade-pale/70 px-3 pt-2.5 sm:px-4";
// Secondary actions are icons on phones, icon + label from `sm:` up.
const secondaryVisual = "max-sm:w-9 max-sm:px-0 font-medium";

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
        className={panelClassName}
      >
        <div className="flex min-w-0 items-center gap-1.5 text-xs">
          <Mic className="size-3.5 shrink-0 text-jade-deep" aria-hidden />
          <p id={titleId} className="shrink-0 font-semibold text-jade-deep">
            {copy.reviewTitle}
          </p>
          <p className="min-w-0 truncate text-text-base">
            <span aria-hidden>· </span>
            {copy.reviewHint}
          </p>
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
              className="mt-1.5 block max-h-30 w-full resize-none overflow-y-auto rounded-xl border border-jade/30 bg-paper-white px-3 py-2 text-base leading-6 text-ink-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade md:text-sm"
            />
          </>
        ) : (
          <p
            data-testid="voice-review-text"
            // About five lines, then it scrolls.
            className="mt-1 max-h-30 overflow-y-auto overscroll-contain whitespace-pre-wrap break-words text-sm leading-6 text-ink-black"
          >
            {transcript}
          </p>
        )}

        <div className="-mx-1.5 mt-0.5 flex items-center">
          <ComposerButton
            ref={useButtonRef}
            pill
            variant="primary"
            onClick={() => accept()}
            disabled={!text}
            aria-label={copy.useLabel}
          >
            <Check className="size-4" aria-hidden />
            {copy.use}
          </ComposerButton>
          <span className="flex-1" />
          {!isEditing && (
            <ComposerButton
              pill
              onClick={() => setIsEditing(true)}
              aria-label={copy.editLabel}
              title={copy.editLabel}
              visualClassName={secondaryVisual}
            >
              <Pencil className="size-4" aria-hidden />
              <span className="hidden sm:inline">{copy.edit}</span>
            </ComposerButton>
          )}
          <ComposerButton
            pill
            onClick={() => {
              setIsEditing(false);
              voice.recordAgain();
            }}
            disabled={!canRecord}
            aria-label={copy.reRecord}
            title={copy.reRecord}
            visualClassName={secondaryVisual}
          >
            <RotateCcw className="size-4" aria-hidden />
            <span className="hidden sm:inline">{copy.reRecord}</span>
          </ComposerButton>
          <ComposerButton
            pill
            onClick={() => close(voice.discard)}
            aria-label={copy.discard}
            title={copy.discard}
            visualClassName={`${secondaryVisual} group-hover:text-red-700`}
          >
            <X className="size-4.5" aria-hidden />
            <span className="hidden sm:inline">{copy.discard}</span>
          </ComposerButton>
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
        className={panelClassName}
      >
        <div className="flex min-w-0 items-start gap-1.5">
          <AlertCircle
            className="mt-0.5 size-3.5 shrink-0 text-jade-deep"
            aria-hidden
          />
          <p className="min-w-0 text-sm text-ink-black">
            <span className="font-semibold">{copy.errorTitle}</span>
            <span aria-hidden> · </span>
            <span className="text-text-base">{error.message}</span>
          </p>
        </div>
        <div className="-mx-1.5 mt-0.5 flex items-center">
          {error.canRetry ? (
            <ComposerButton pill variant="primary" onClick={voice.transcribe}>
              <RotateCcw className="size-4" aria-hidden />
              {copy.retry}
            </ComposerButton>
          ) : (
            error.canRecordAgain && (
              <ComposerButton
                pill
                variant="primary"
                onClick={voice.recordAgain}
                disabled={!canRecord}
              >
                <Mic className="size-4" aria-hidden />
                {copy.reRecord}
              </ComposerButton>
            )
          )}
          <span className="flex-1" />
          <ComposerButton
            pill
            onClick={() => {
              voice.discard();
              onClose();
            }}
            visualClassName="font-medium"
          >
            <X className="size-4" aria-hidden />
            {copy.dismiss}
          </ComposerButton>
        </div>
      </section>
    );
  }

  return null;
}
