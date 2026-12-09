"use client";

import { useEffect, useRef } from "react";

import { levelsFromFrequencyData } from "@/features/interview/lib/audio-levels";

// A waveform across the composer's free width; the levels are mirrored
// from the centre (low frequencies) outwards.
const BAR_COUNT = 31;
const HALF = Math.ceil(BAR_COUNT / 2);

/** Distance of each bar from the centre, i.e. its frequency band. */
const BAR_BAND = Array.from({ length: BAR_COUNT }, (_, index) =>
  Math.abs(index - (HALF - 1)),
);

type AudioContextConstructor = typeof AudioContext;

function getAudioContext(): AudioContextConstructor | undefined {
  if (typeof window === "undefined") return undefined;
  return (
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: AudioContextConstructor })
      .webkitAudioContext
  );
}

/**
 * The "listening" waveform shown while recording. Its bars follow the
 * microphone level (an AnalyserNode on the recording stream); when levels
 * are not available they fall back to a gentle idle animation in CSS, and
 * with reduced motion they stay still. Purely decorative: the composer's live
 * region announces "Recording…".
 */
export function InterviewListeningBars({
  stream,
}: {
  stream: MediaStream | null;
}) {
  const containerRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const AudioContextClass = getAudioContext();
    if (
      !container ||
      !stream ||
      !AudioContextClass ||
      typeof stream.getAudioTracks !== "function" ||
      stream.getAudioTracks().length === 0 ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    let context: AudioContext | null = null;
    let source: MediaStreamAudioSourceNode | null = null;
    let analyser: AnalyserNode;
    try {
      context = new AudioContextClass();
      source = context.createMediaStreamSource(stream);
      analyser = context.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.75;
      source.connect(analyser);
    } catch {
      source?.disconnect();
      void context?.close().catch(() => {});
      return;
    }
    void context.resume().catch(() => {});

    const bars = Array.from(container.children) as HTMLElement[];
    const data = new Uint8Array(analyser.frequencyBinCount);
    container.dataset.live = "true";
    let frame = requestAnimationFrame(function tick() {
      analyser.getByteFrequencyData(data);
      const levels = levelsFromFrequencyData(data, HALF);
      bars.forEach((bar, index) => {
        const level = levels[BAR_BAND[index] ?? 0] ?? 0;
        bar.style.setProperty("transform", `scaleY(${level})`);
      });
      frame = requestAnimationFrame(tick);
    });

    return () => {
      cancelAnimationFrame(frame);
      delete container.dataset.live;
      bars.forEach((bar) => bar.style.removeProperty("transform"));
      source?.disconnect();
      void context?.close().catch(() => {});
    };
  }, [stream]);

  return (
    <span
      ref={containerRef}
      aria-hidden="true"
      data-testid="voice-listening"
      className="voice-listening-bars"
    >
      {BAR_BAND.map((band, index) => (
        <span
          key={index}
          // The idle loop ripples out from the centre.
          style={{ animationDelay: `${(-band * 0.09).toFixed(2)}s` }}
        />
      ))}
    </span>
  );
}
