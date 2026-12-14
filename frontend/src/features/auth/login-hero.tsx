"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Public assets are not rewritten by Next's `basePath`, so prefix them the
 * same way the landing does (Cloudflare builds serve under a subpath).
 */
const basePath = process.env.__NEXT_ROUTER_BASEPATH ?? "";

/**
 * The sign-in hero media, in `public/login/`. To change it, overwrite the
 * files (same names and formats); no code change is needed.
 *
 * - hero.webp / hero-sm.webp: the photo, 1012px and 720px wide.
 * - hero.mp4: the looping clip (H.264, no audio, faststart).
 * - hero-poster.webp: the clip's first frame, shown until it plays.
 */
export const LOGIN_HERO = {
  photo: {
    src: `${basePath}/login/hero.webp`,
    srcSet: `${basePath}/login/hero-sm.webp 720w, ${basePath}/login/hero.webp 1012w`,
  },
  poster: { src: `${basePath}/login/hero-poster.webp`, srcSet: undefined },
  video: `${basePath}/login/hero.mp4`,
} as const;

type NetworkInformation = { saveData?: boolean };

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
  /** The rendered width, for the photo's srcset. */
  sizes?: string;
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
export function LoginHero({
  kind,
  sizes = "100vw",
  mediaClassName,
  className,
}: LoginHeroProps) {
  const still = kind === "photo" ? LOGIN_HERO.photo : LOGIN_HERO.poster;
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
      {/* eslint-disable-next-line @next/next/no-img-element -- static file from /public, sized by CSS */}
      <img
        src={still.src}
        srcSet={still.srcSet}
        sizes={sizes}
        alt=""
        decoding="async"
        fetchPriority="high"
        className={media}
      />
      {showVideo ? (
        <video
          ref={videoRef}
          poster={LOGIN_HERO.poster.src}
          muted
          loop
          playsInline
          autoPlay
          preload="auto"
          onPlaying={() => setPlaying(true)}
          tabIndex={-1}
          className={`${media} transition-opacity duration-700 ${playing ? "opacity-100" : "opacity-0"}`}
        >
          <source src={LOGIN_HERO.video} type="video/mp4" />
        </video>
      ) : null}
    </div>
  );
}
