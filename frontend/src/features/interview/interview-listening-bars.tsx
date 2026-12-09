"use client";

import { useEffect, useRef } from "react";

import { levelsFromFrequencyData } from "@/features/interview/lib/audio-levels";

const BAR_COUNT = 5;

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
 * Small "listening" bars shown while recording. They follow the microphone
 * level (an AnalyserNode on the recording stream); when levels are not
 * available they fall back to a gentle idle animation in CSS, and with
 * reduced motion they stay still. Purely decorative: the composer's live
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
      levelsFromFrequencyData(data, bars.length).forEach((level, index) => {
        bars[index]?.style.setProperty("transform", `scaleY(${level})`);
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
      {Array.from({ length: BAR_COUNT }, (_, index) => (
        <span key={index} />
      ))}
    </span>
  );
}
