"use client";

import type { Ref } from "react";
import { Check, Loader2, Mic, Square, X } from "lucide-react";

import { ComposerButton } from "@/features/interview/composer-button";
import { InterviewListeningBars } from "@/features/interview/interview-listening-bars";
import type { VoiceAnswer } from "@/features/interview/use-voice-answer";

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

/** Whether the mic control takes over the composer's action row. */
export function isVoiceBarPhase(phase: VoiceAnswer["phase"]) {
  return (
    phase === "recording" || phase === "recorded" || phase === "transcribing"
  );
}

/**
 * The composer's mic: record, stop, then transcribe or discard. While a
 * clip is in progress it fills the composer's action row (see
 * `isVoiceBarPhase`). The transcript is reviewed in `InterviewVoiceReview`;
 * nothing reaches the draft from here.
 */
export function InterviewMicControl({
  voice,
  isStartDisabled = false,
  ref,
}: InterviewMicControlProps) {
  const { copy, phase } = voice;

  if (phase === "transcribing") {
    return (
      <div className="flex min-w-0 flex-1 items-center gap-2 pl-2">
        <Loader2
          className="size-4 shrink-0 animate-spin text-jade-deep motion-reduce:animate-none"
          aria-hidden="true"
        />
        <span
          className="min-w-0 flex-1 truncate text-sm text-text-base"
          aria-hidden="true"
        >
          {copy.transcribing}
        </span>
        <ComposerButton
          pill
          variant="soft"
          onClick={voice.cancelTranscription}
          aria-label={`${copy.transcribing} ${copy.cancel}`}
        >
          {copy.cancel}
        </ComposerButton>
      </div>
    );
  }

  if (phase === "recording") {
    return (
      <div
        className="flex min-w-0 flex-1 items-center gap-1 pl-1.5"
        data-testid="voice-recording-bar"
      >
        {/* Listening: a soft ring pulses around the dot while the
            waveform follows the microphone level. */}
        <span
          className="relative flex size-7 shrink-0 items-center justify-center rounded-full bg-jade-pale"
          aria-hidden="true"
        >
          <span className="voice-listening-ring" aria-hidden="true" />
          <span className="size-2.5 rounded-full bg-jade-deep" />
        </span>
        <InterviewListeningBars stream={voice.stream} />
        <span
          className="shrink-0 pl-1 text-sm font-medium text-ink-black tabular-nums"
          aria-hidden="true"
          data-testid="voice-timer"
        >
          {formatElapsedTime(voice.elapsedMs)}
        </span>
        <ComposerButton
          onClick={voice.discard}
          aria-label={copy.discard}
          title={copy.discard}
        >
          <X className="size-4.5" aria-hidden="true" />
        </ComposerButton>
        <ComposerButton
          variant="ink"
          onClick={voice.stop}
          aria-label={copy.stop}
          title={copy.stop}
        >
          <Square className="size-3.5 fill-current" aria-hidden="true" />
        </ComposerButton>
      </div>
    );
  }

  if (phase === "recorded") {
    return (
      <div className="flex min-w-0 flex-1 items-center gap-1 pl-2">
        <Mic className="size-4 shrink-0 text-jade-deep" aria-hidden="true" />
        <span
          className="min-w-0 flex-1 truncate text-sm text-text-base tabular-nums"
          aria-hidden="true"
        >
          {formatElapsedTime(voice.elapsedMs)}
        </span>
        <ComposerButton
          onClick={voice.discard}
          aria-label={copy.discard}
          title={copy.discard}
        >
          <X className="size-4.5" aria-hidden="true" />
        </ComposerButton>
        <ComposerButton pill variant="primary" onClick={voice.transcribe}>
          <Check className="size-4" aria-hidden="true" />
          {copy.transcribe}
        </ComposerButton>
      </div>
    );
  }

  // Idle, or a transcript / error waiting in the review panel, which has its
  // own Re-record: one recording at a time.
  return (
    <ComposerButton
      ref={ref}
      onClick={voice.start}
      disabled={isStartDisabled || phase !== "idle"}
      aria-label={copy.record}
      title={copy.record}
    >
      <Mic className="size-5" aria-hidden="true" />
    </ComposerButton>
  );
}
