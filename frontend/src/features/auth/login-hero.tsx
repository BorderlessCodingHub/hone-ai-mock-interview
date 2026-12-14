"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Public assets are not rewritten by Next's `basePath`, so prefix them the
 * same way the landing does (Cloudflare builds serve under a subpath).
 */
const basePath = process.env.__NEXT_ROUTER_BASEPATH ?? "";

/**
 * Where the sign-in hero media lives. Each list is tried in order: drop the
 * final files at `public/login/hero.webp` (photo, also the video poster) and
 * `public/login/hero.mp4` and they replace the landing placeholders with no
 * code change.
 */
export const LOGIN_HERO_SOURCES = {
  photo: [
    `${basePath}/login/hero.webp`,
    `${basePath}/landing/images/dashboard-lifestyle.webp`,
  ],
  poster: [
    `${basePath}/login/hero.webp`,
    `${basePath}/landing/videos/candidate-story.webp`,
  ],
  video: [
    `${basePath}/login/hero.mp4`,
    `${basePath}/landing/videos/candidate-story.mp4`,
  ],
} as const;

type NetworkInformation = { saveData?: boolean };

/** Tries each candidate URL in turn until one loads. */
function useFallbackImage(candidates: readonly string[]) {
  const [index, setIndex] = useState(0);

  const onError = () =>
    setIndex((current) => Math.min(current + 1, candidates.length - 1));

  // An error that fired before hydration had no handler to catch it.
  const checkLoaded = (image: HTMLImageElement | null) => {
    if (image?.complete && image.naturalWidth === 0) onError();
  };

  return { checkLoaded, src: candidates[index], onError };
}

/** Whether the visitor asked for less motion or less data. */
function usePosterOnly() {
  const [posterOnly, setPosterOnly] = useState(true);

  useEffect(() => {
    const connection = (
      navigator as Navigator & { connection?: NetworkInformation }
    ).connection;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () =>
      setPosterOnly(query.matches || connection?.saveData === true);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return posterOnly;
}

type LoginHeroProps = {
  /** `photo` shows a still; `video` loops a muted clip over its poster. */
  kind: "photo" | "video";
  /** Classes for the media elements (object-fit / object-position). */
  mediaClassName?: string;
  className?: string;
};

/**
 * Decorative hero media for the sign-in screen. Fills its parent; the
 * caller adds the scrims that keep text over it readable.
 *
 * The video is muted, inline and looping. Visitors who prefer reduced motion
 * or turned on Save-Data get the poster only, and the clip is never fetched.
 */
export function LoginHero({ kind, mediaClassName, className }: LoginHeroProps) {
  const {
    checkLoaded,
    src: stillSrc,
    onError: onStillError,
  } = useFallbackImage(
    kind === "photo" ? LOGIN_HERO_SOURCES.photo : LOGIN_HERO_SOURCES.poster,
  );
  const posterOnly = usePosterOnly();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const showVideo = kind === "video" && !posterOnly;

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !showVideo) return;
    // iOS only autoplays inline media that is muted at the property level.
    video.muted = true;
    video.defaultMuted = true;
    const play = () => {
      if (document.visibilityState === "visible" && video.paused) {
        // Rejected in Low Power Mode; the poster stays.
        void video.play().catch(() => {});
      }
    };
    play();
    // iOS pauses media in the background and on back/forward navigation.
    document.addEventListener("visibilitychange", play);
    window.addEventListener("pageshow", play);
    return () => {
      document.removeEventListener("visibilitychange", play);
      window.removeEventListener("pageshow", play);
    };
  }, [showVideo]);

  const media = `absolute inset-0 size-full object-cover ${mediaClassName ?? ""}`;

  return (
    <div
      className={`pointer-events-none overflow-hidden ${className ?? ""}`}
      aria-hidden="true"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- static file from /public with a runtime fallback */}
      <img
        ref={checkLoaded}
        src={stillSrc}
        onError={onStillError}
        alt=""
        decoding="async"
        fetchPriority="high"
        className={media}
      />
      {showVideo ? (
        <video
          ref={videoRef}
          poster={stillSrc}
          muted
          loop
          playsInline
          autoPlay
          preload="auto"
          onPlaying={() => setPlaying(true)}
          tabIndex={-1}
          className={`${media} transition-opacity duration-700 ${playing ? "opacity-100" : "opacity-0"}`}
        >
          {/* The browser falls through to the next source on a 404. */}
          {LOGIN_HERO_SOURCES.video.map((src) => (
            <source key={src} src={src} type="video/mp4" />
          ))}
        </video>
      ) : null}
    </div>
  );
}
