"use client";

import type { Ref } from "react";
import { Check, Loader2, Mic, Square, X } from "lucide-react";

import { InterviewListeningBars } from "@/features/interview/interview-listening-bars";
import type { VoiceAnswer } from "@/features/interview/use-voice-answer";
import { cn } from "@/lib/utils";

type InterviewMicControlProps = {
  voice: VoiceAnswer;
  isStartDisabled?: boolean;
  /** The idle mic button, to return focus to after a review. */
  ref?: Ref<HTMLButtonElement>;
};

function formatElapsedTime(elapsedMs: number) {
  const totalSeconds = Math.floor(elapsedMs / 1_000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

const buttonClassName =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-border-hairline bg-paper-white px-3 py-2.5 text-sm font-semibold text-ink-black transition-colors hover:bg-mist-gray disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2";

/**
 * The composer's mic: record, stop, then transcribe or discard. The
 * transcript is reviewed in `InterviewVoiceReview`; nothing reaches the
 * draft from here.
 */
export function InterviewMicControl({
  voice,
  isStartDisabled = false,
  ref,
}: InterviewMicControlProps) {
  const { copy, phase } = voice;

  if (phase === "transcribing") {
    return (
      <button
        type="button"
        onClick={voice.cancelTranscription}
        aria-label={`${copy.transcribing} ${copy.cancel}`}
        className={buttonClassName}
      >
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        {copy.cancel}
      </button>
    );
  }

  if (phase === "recording") {
    return (
      <button
        type="button"
        onClick={voice.stop}
        aria-label={copy.stop}
        className={cn(buttonClassName, "relative border-jade/60 bg-jade-pale")}
      >
        {/* Listening: a soft ring pulses around the control while the
            bars follow the microphone level. */}
        <span className="voice-listening-ring" aria-hidden="true" />
        <span className="relative flex h-3 w-3" aria-hidden="true">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-jade opacity-75 motion-reduce:animate-none" />
          <span className="relative inline-flex h-3 w-3 rounded-full bg-jade-deep" />
        </span>
        <InterviewListeningBars stream={voice.stream} />
        <span className="tabular-nums" aria-hidden="true">
          {formatElapsedTime(voice.elapsedMs)}
        </span>
        <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
      </button>
    );
  }

  if (phase === "recorded") {
    return (
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={voice.transcribe}
          className={buttonClassName}
        >
          <Check className="h-4 w-4" aria-hidden="true" />
          {copy.transcribe}
        </button>
        <button
          type="button"
          onClick={voice.discard}
          className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-full border border-border-hairline bg-paper-white text-ink-black transition-colors hover:bg-mist-gray focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2"
          aria-label={copy.discard}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    );
  }

  // Idle, or a transcript / error waiting in the review panel, which has its
  // own Re-record: one recording at a time.
  return (
    <button
      ref={ref}
      type="button"
      onClick={voice.start}
      disabled={isStartDisabled || phase !== "idle"}
      aria-label={copy.record}
      title={copy.record}
      className={buttonClassName}
    >
      <Mic className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}
