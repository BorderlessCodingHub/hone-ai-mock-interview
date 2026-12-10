"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import type { AppMessages } from "@/features/app-locale/messages";
import { useAudioRecorder } from "@/features/interview/use-audio-recorder";
import { ApiError } from "@/lib/api/client";
import { transcribeAudio } from "@/lib/api/transcribe";

/**
 * - idle: nothing pending.
 * - recording: the microphone is on.
 * - recorded: stopped; waiting for Transcribe or Discard.
 * - transcribing: the audio is being sent.
 * - review: a transcript waits for the candidate (Use, Edit, Re-record,
 *   Discard). It never reaches the draft on its own.
 * - error: recording or transcription failed; the draft is untouched.
 */
export type VoiceAnswerPhase =
  | "idle"
  | "recording"
  | "recorded"
  | "transcribing"
  | "review"
  | "error";

/** Voice-answer labels and messages, in the app language. */
export type VoiceAnswerCopy = AppMessages["interview"]["voice"];

type VoiceErrorKey =
  | "tooShort"
  | "permissionDenied"
  | "unsupported"
  | "genericError"
  | "rateLimited"
  | "timeout"
  | "noSpeechDetected";

/** A failure as stored: its message is looked up at render (language switch). */
type StoredVoiceError = Omit<VoiceAnswerError, "message"> & {
  messageKey: VoiceErrorKey;
};

export type VoiceAnswerError = {
  message: string;
  /** The recorded audio is still there, so the same clip can be resent. */
  canRetry: boolean;
  /** Recording again could help (not for a denied or missing microphone). */
  canRecordAgain: boolean;
};

export type VoiceAnswer = {
  phase: VoiceAnswerPhase;
  copy: VoiceAnswerCopy;
  elapsedMs: number;
  /** The microphone stream while recording, for the listening indicator. */
  stream: MediaStream | null;
  transcript: string | null;
  error: VoiceAnswerError | null;
  /**
   * Something the candidate has not decided on yet: audio being recorded or
   * transcribed, a transcript to review, or a failed clip that can be retried.
   */
  isPending: boolean;
  start: () => void;
  stop: () => void;
  transcribe: () => void;
  cancelTranscription: () => void;
  setTranscript: (text: string) => void;
  /** Drops the recording, transcript and error. The draft is never touched. */
  discard: () => void;
  recordAgain: () => void;
};

function isAbortError(error: unknown) {
  return error instanceof DOMException && error.name === "AbortError";
}

function transcriptionErrorKey(error: unknown): VoiceErrorKey {
  if (!(error instanceof ApiError)) return "genericError";
  switch (error.status) {
    case 429:
      return "rateLimited";
    case 504:
      return "timeout";
    case 400:
      return "noSpeechDetected";
    default:
      return "genericError";
  }
}

/**
 * Voice answers with a review step: record, transcribe, then hold the
 * transcript until the candidate uses or discards it. Its copy follows the
 * app language (UI), not the interview language.
 */
export function useVoiceAnswer({
  getAccessToken,
}: {
  getAccessToken?: () => Promise<string | null>;
}): VoiceAnswer {
  const copy = useAppLocale().t.interview.voice;
  const recorder = useAudioRecorder();
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcript, setTranscriptState] = useState<string | null>(null);
  const [transcribeError, setTranscribeError] =
    useState<StoredVoiceError | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      abortControllerRef.current?.abort();
    };
  }, []);

  const recorderError: VoiceAnswerError | null = recorder.error
    ? {
        message:
          recorder.error.kind === "permission"
            ? copy.permissionDenied
            : recorder.error.kind === "unsupported"
              ? copy.unsupported
              : copy.genericError,
        canRetry: false,
        canRecordAgain: recorder.error.kind === "unknown",
      }
    : null;
  const error: VoiceAnswerError | null = transcribeError
    ? {
        canRecordAgain: transcribeError.canRecordAgain,
        message: copy[transcribeError.messageKey],
        canRetry: transcribeError.canRetry && recorder.blob !== null,
      }
    : recorderError;

  const phase: VoiceAnswerPhase = isTranscribing
    ? "transcribing"
    : recorder.status === "recording"
      ? "recording"
      : transcript !== null
        ? "review"
        : error
          ? "error"
          : recorder.status === "pendingConfirm"
            ? "recorded"
            : "idle";

  const { discard: discardRecording, start: startRecording } = recorder;

  const discard = useCallback(() => {
    abortControllerRef.current?.abort();
    discardRecording();
    setTranscriptState(null);
    setTranscribeError(null);
  }, [discardRecording]);

  const start = useCallback(() => {
    setTranscriptState(null);
    setTranscribeError(null);
    // Starting discards any previous clip and recorder error.
    void startRecording();
  }, [startRecording]);

  async function transcribe() {
    const blob = recorder.blob;
    if (!blob || recorder.isTooShort) {
      discardRecording();
      setTranscribeError({
        messageKey: "tooShort",
        canRetry: false,
        canRecordAgain: true,
      });
      return;
    }

    const abortController = new AbortController();
    abortControllerRef.current = abortController;
    setTranscribeError(null);
    setIsTranscribing(true);

    try {
      const token = await getAccessToken?.();
      if (!token) throw new Error("Missing access token");

      const response = await transcribeAudio(blob, token, {
        signal: abortController.signal,
      });
      if (abortController.signal.aborted || !isMountedRef.current) return;

      const text = response.text?.trim() ?? "";
      if (!text) {
        // Keep the clip: the candidate may retry or record again.
        setTranscribeError({
          messageKey: "noSpeechDetected",
          canRetry: true,
          canRecordAgain: true,
        });
        return;
      }

      setTranscriptState(text);
      discardRecording();
    } catch (caughtError) {
      if (!isMountedRef.current) return;
      if (isAbortError(caughtError) || abortController.signal.aborted) {
        // Cancelled by the candidate: drop the clip, as before.
        discardRecording();
        return;
      }
      setTranscribeError({
        messageKey: transcriptionErrorKey(caughtError),
        canRetry: true,
        canRecordAgain: true,
      });
    } finally {
      if (abortControllerRef.current === abortController) {
        abortControllerRef.current = null;
        if (isMountedRef.current) setIsTranscribing(false);
      }
    }
  }

  return {
    phase,
    copy,
    elapsedMs: recorder.elapsedMs,
    stream: recorder.stream,
    transcript,
    error,
    isPending:
      phase === "recording" ||
      phase === "recorded" ||
      phase === "transcribing" ||
      phase === "review" ||
      (phase === "error" && Boolean(error?.canRetry)),
    start,
    stop: recorder.stop,
    transcribe: () => void transcribe(),
    cancelTranscription: () => abortControllerRef.current?.abort(),
    setTranscript: (text) => setTranscriptState(text),
    discard,
    recordAgain: start,
  };
}
