"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Pause, Play, X, type LucideIcon } from "lucide-react";

import { PhoneFrame } from "@/components/download/phone-mockup";
import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { cn } from "@/lib/utils";

import { screenVariants } from "./first-run-motion";
import { theme } from "./first-run-theme";
import { HoneLoader } from "./hone-loader";
import { StoryStickers } from "./story-stickers";
import type { Highlight } from "./lib/tour-stories";
import { TourHighlight } from "./tour-highlight";
import {
  classifyGesture,
  HOLD_MS,
  segmentFill,
  storyDuration,
  STORIES_BACKGROUND_VIDEO,
} from "./lib/stories";

/** Public assets are not rewritten by Next's basePath (see LandingVideo). */
const basePath = process.env.__NEXT_ROUTER_BASEPATH ?? "";

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2";

/** One story of a StoriesPlayer, with its copy already in the app language. */
export type PlayerStory = {
  id: string;
  /**
   * `hero`: a landscape clip of a person as a rounded card with the copy
   * over it. `phone`: a portrait recording of the app in the phone frame.
   * `finale`: the Hone mark, no clip (a closing story).
   */
  kind: "hero" | "phone" | "finale";
  /** Path stem in public/ (`.mp4` + `.webp` poster); not for `finale`. */
  video?: string;
  /** object-position for the hero crop. */
  focus?: string;
  title: string;
  body: string;
  videoLabel: string;
  /** Three icons floating around the phone. */
  stickers?: readonly LucideIcon[];
  /** Tour: the elements of the clip the story talks about, in clip order. */
  highlights?: readonly Highlight[];
};

/** Closing story: the Hone mark in a soft mint glow. */
function FinaleMark({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center">
      <span
        aria-hidden="true"
        className="absolute size-56 rounded-full bg-accent blur-2xl"
      />
      <motion.span
        className="relative inline-flex size-32 overflow-hidden rounded-full shadow-[0_24px_48px_-20px_rgba(7,99,81,0.6)]"
        initial={reducedMotion ? false : { scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 320, damping: 20 }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- app icon from /public */}
        <img
          src={`${basePath}/icons/icon-512.png`}
          alt=""
          width={128}
          height={128}
          className="size-full"
        />
      </motion.span>
    </div>
  );
}

/** Save-Data (Chrome, Android): skip the decorative background clip. */
function prefersSaveData(): boolean {
  if (typeof navigator === "undefined") return false;
  const connection = (
    navigator as Navigator & { connection?: { saveData?: boolean } }
  ).connection;
  return connection?.saveData === true;
}

/**
 * Full-bleed looping clip behind the stories, when the look uses one. With
 * reduced motion or Save-Data the surface's CSS gradient shows instead.
 */
function StoriesBackground({ reducedMotion }: { reducedMotion: boolean }) {
  const [saveData] = useState(prefersSaveData);
  if (!theme.stories.backgroundVideo || reducedMotion || saveData) return null;
  return (
    <video
      src={`${basePath}${STORIES_BACKGROUND_VIDEO}`}
      muted
      loop
      autoPlay
      playsInline
      preload="auto"
      aria-hidden="true"
      tabIndex={-1}
      className="pointer-events-none absolute inset-0 h-full w-full object-cover"
    />
  );
}

/**
 * A story's clip, covering its box. The Hone loader shows until the first
 * frame (or, with reduced motion or a clip that fails, the poster) is
 * there, then it fades in over the loader.
 */
function StoryClip({
  story,
  label,
  loadingLabel,
  reducedMotion,
  paused,
  onDuration,
  onTime,
}: {
  story: PlayerStory;
  label: string;
  loadingLabel: string;
  reducedMotion: boolean;
  paused: boolean;
  onDuration: (seconds: number) => void;
  /** Playback position, for a highlight shown part of the clip. */
  onTime?: (seconds: number) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  // A clip that cannot load or play here falls back to its poster.
  const [failed, setFailed] = useState(false);
  const src = `${basePath}${story.video}.mp4`;
  const poster = `${basePath}${story.video}.webp`;

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (paused) video.pause();
    else void video.play().catch(() => {});
  }, [paused]);

  const mediaClassName = cn(
    "absolute inset-0 h-full w-full object-cover transition-opacity duration-300",
    ready ? "opacity-100" : "opacity-0",
  );
  const style = story.focus ? { objectPosition: story.focus } : undefined;

  return (
    <>
      <AnimatePresence initial={false}>
        {!ready && (
          <motion.div
            key="loader"
            className="absolute inset-0 flex items-center justify-center"
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <HoneLoader label={loadingLabel} />
          </motion.div>
        )}
      </AnimatePresence>
      {reducedMotion || failed ? (
        // eslint-disable-next-line @next/next/no-img-element -- static poster from /public
        <img
          src={poster}
          alt={label}
          onLoad={() => setReady(true)}
          className={mediaClassName}
          style={style}
        />
      ) : (
        <video
          ref={videoRef}
          src={src}
          muted
          loop
          autoPlay
          playsInline
          preload="auto"
          aria-label={label}
          onLoadedMetadata={(event) => onDuration(event.currentTarget.duration)}
          onLoadedData={() => setReady(true)}
          onTimeUpdate={
            onTime
              ? (event) => onTime(event.currentTarget.currentTime)
              : undefined
          }
          onError={() => setFailed(true)}
          className={mediaClassName}
          style={style}
        />
      )}
    </>
  );
}

type StoriesPlayerProps = {
  stories: readonly PlayerStory[];
  /** Accessible name of the stories region. */
  label: string;
  /** The button on the last story. */
  doneLabel: string;
  /** The button on the last story. */
  onDone: () => void;
  /** The X, Escape or a swipe down. */
  onClose: () => void;
  /** Extra link under the last story's button (How to use: redo answers). */
  secondaryAction?: { label: string; onClick: () => void };
};

/**
 * Stories played like Instagram/WhatsApp: one clip per story (a hero card or
 * the app in a phone frame), segmented bars that fill while it plays and
 * move on by themselves. Tap right / left to go on / back, hold to pause,
 * swipe down or the X to close. Reduced motion shows the posters and waits
 * for a tap.
 */
export function StoriesPlayer({
  stories,
  label,
  doneLabel,
  onDone,
  onClose,
  secondaryAction,
}: StoriesPlayerProps) {
  const { t } = useAppLocale();
  const copy = t.onboarding.stories;
  const reducedMotion = useReducedMotion() ?? false;
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [paused, setPaused] = useState(false);
  const [durations, setDurations] = useState<Record<number, number>>({});
  // Clip time of the story on screen (an old story may still report while
  // it slides out, so it is tagged with its id).
  const [clipTime, setClipTime] = useState({ id: "", seconds: 0 });
  const fillRef = useRef<HTMLSpanElement>(null);
  const elapsedRef = useRef(0);
  const pressRef = useRef<{
    x: number;
    y: number;
    at: number;
    width: number;
    left: number;
    holdTimer: number;
  } | null>(null);

  const isLast = index === stories.length - 1;
  const story = stories[index];

  const goTo = useCallback(
    (next: number) => {
      if (next < 0 || next >= stories.length) return;
      setDirection(next > index ? 1 : -1);
      elapsedRef.current = 0;
      setIndex(next);
    },
    [index, stories.length],
  );

  const onDuration = useCallback(
    (seconds: number) =>
      setDurations((current) => ({ ...current, [index]: seconds })),
    [index],
  );

  const goNext = useCallback(() => {
    if (isLast) onDone();
    else goTo(index + 1);
  }, [goTo, index, isLast, onDone]);

  // The current segment fills with time; on the last story it stops full
  // and waits for "Got it". Drawn straight on the element, not via state.
  useEffect(() => {
    if (reducedMotion) return;
    const total = storyDuration(durations[index]) * 1000;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const delta = now - last;
      last = now;
      if (!paused && !document.hidden) {
        elapsedRef.current = Math.min(total, elapsedRef.current + delta);
      }
      const progress = elapsedRef.current / total;
      if (fillRef.current) {
        fillRef.current.style.transform = `scaleX(${progress})`;
      }
      if (progress >= 1) {
        if (index < stories.length - 1) {
          setDirection(1);
          elapsedRef.current = 0;
          setIndex(index + 1);
        }
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [index, paused, durations, reducedMotion, stories.length]);

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const holdTimer = window.setTimeout(() => setPaused(true), HOLD_MS);
    pressRef.current = {
      x: event.clientX,
      y: event.clientY,
      at: performance.now(),
      width: rect.width,
      left: rect.left,
      holdTimer,
    };
  }

  function endPress(event: PointerEvent<HTMLDivElement>, cancelled: boolean) {
    const press = pressRef.current;
    pressRef.current = null;
    if (!press) return;
    window.clearTimeout(press.holdTimer);
    setPaused(false);
    if (cancelled) return;
    const gesture = classifyGesture({
      dx: event.clientX - press.x,
      dy: event.clientY - press.y,
      durationMs: performance.now() - press.at,
      x: press.x - press.left,
      width: press.width,
    });
    if (gesture === "next") goNext();
    else if (gesture === "previous") goTo(index - 1);
    else if (gesture === "close") onClose();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      goNext();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      goTo(index - 1);
    } else if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    }
  }

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      onKeyDown={handleKeyDown}
      className={cn(
        "relative flex h-full min-h-0 flex-col overflow-hidden",
        theme.stories.surface,
      )}
    >
      <StoriesBackground reducedMotion={reducedMotion} />
      {/* Segmented progress, one bar per story. */}
      <div className="relative flex shrink-0 items-center gap-1.5 px-4 pt-3">
        {stories.map((item, i) => {
          const fill = reducedMotion
            ? i <= index
              ? 1
              : 0
            : segmentFill(i, index, 0);
          return (
            <span
              key={item.id}
              aria-hidden="true"
              className={cn(
                "h-[3px] flex-1 overflow-hidden rounded-full",
                theme.stories.segmentTrack,
              )}
            >
              <span
                ref={i === index && !reducedMotion ? fillRef : undefined}
                className={cn(
                  "block h-full w-full origin-left rounded-full",
                  theme.stories.segmentFill,
                )}
                style={{ transform: `scaleX(${fill})` }}
              />
            </span>
          );
        })}
      </div>

      <div className="relative flex shrink-0 items-center justify-between gap-2 px-2 pt-1">
        <p className="manrope px-2 text-xs font-medium" aria-live="polite">
          <span className={theme.stories.hint}>
            {copy.position(index + 1, stories.length)}
          </span>
        </p>
        <div className="flex items-center">
          {!reducedMotion && (
            <button
              type="button"
              onClick={() => setPaused((value) => !value)}
              aria-label={paused ? copy.play : copy.pause}
              className={cn(
                "inline-flex size-11 cursor-pointer items-center justify-center rounded-full transition-colors",
                FOCUS_RING,
                theme.stories.iconButton,
              )}
            >
              {paused ? (
                <Play className="size-5" aria-hidden="true" />
              ) : (
                <Pause className="size-5" aria-hidden="true" />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.close}
            className={cn(
              "inline-flex size-11 cursor-pointer items-center justify-center rounded-full transition-colors",
              FOCUS_RING,
              theme.stories.iconButton,
            )}
          >
            <X className="size-6" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Tap / hold / swipe surface: the phone and the copy. */}
      <div
        className="relative flex min-h-0 flex-1 touch-none flex-col select-none"
        onPointerDown={handlePointerDown}
        onPointerUp={(event) => endPress(event, false)}
        onPointerCancel={(event) => endPress(event, true)}
        onContextMenu={(event) => event.preventDefault()}
      >
        <AnimatePresence mode="popLayout" initial={false} custom={direction}>
          <motion.div
            key={story.id}
            custom={direction}
            variants={screenVariants(reducedMotion)}
            initial="enter"
            animate="center"
            exit="exit"
            className="flex min-h-0 flex-1 flex-col"
          >
            {story.kind === "hero" ? (
              // The person clip stays out of the phone: a rounded card with
              // the copy over a soft fade.
              <div
                className={cn(
                  "relative mx-auto mt-3 min-h-0 w-[calc(100%-2rem)] max-w-md flex-1 overflow-hidden rounded-[28px]",
                  theme.stories.heroCard,
                )}
              >
                <StoryClip
                  story={story}
                  label={story.videoLabel}
                  loadingLabel={copy.loading}
                  reducedMotion={reducedMotion}
                  paused={paused}
                  onDuration={onDuration}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-ink-black/85 via-ink-black/40 to-transparent"
                />
                <div className="absolute inset-x-0 bottom-0 px-6 pb-7 text-center">
                  <h2 className={cn(theme.stories.title, "text-paper-white")}>
                    {story.title}
                  </h2>
                  <p className="manrope mt-2 text-[15px] leading-relaxed text-paper-white/85">
                    {story.body}
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div className="relative min-h-0 flex-1">
                  {story.kind === "finale" ? (
                    <FinaleMark reducedMotion={reducedMotion} />
                  ) : (
                    /* Straight, front-facing phone showing the app. */
                    <PhoneFrame
                      className={cn(
                        "absolute inset-x-0 inset-y-3 m-auto aspect-[9.4/19.6] h-[calc(100%-1.5rem)] max-h-[34rem] w-auto",
                        theme.stories.phone,
                      )}
                      bezelClassName={cn(
                        "h-full rounded-[34px] p-[7px]",
                        theme.stories.phoneBezel,
                      )}
                      screenClassName={cn(
                        "aspect-auto h-full rounded-[27px]",
                        theme.stories.screenBackdrop,
                      )}
                    >
                      {/* The app between a status bar strip and a home
                        indicator strip, so the rounded corners and the
                        island never cover its header or tab bar. */}
                      <div className="absolute inset-x-0 top-[5.5%] bottom-[4%] overflow-hidden">
                        {/* The whole recording at its own aspect (fit by height,
                          centered), so nothing is cut and a highlight lands on
                          the same pixels. */}
                        <div className="absolute inset-y-0 left-1/2 aspect-[390/844] h-full -translate-x-1/2">
                          <StoryClip
                            story={story}
                            label={story.videoLabel}
                            loadingLabel={copy.loading}
                            reducedMotion={reducedMotion}
                            paused={paused}
                            onDuration={onDuration}
                            onTime={(seconds) =>
                              setClipTime({ id: story.id, seconds })
                            }
                          />
                          {story.highlights && story.highlights.length > 0 && (
                            <TourHighlight
                              highlights={story.highlights}
                              time={
                                clipTime.id === story.id ? clipTime.seconds : 0
                              }
                              reducedMotion={reducedMotion}
                            />
                          )}
                        </div>
                      </div>
                      <span
                        aria-hidden="true"
                        className="absolute top-[1.4%] left-1/2 z-10 h-[2.6%] w-[34%] -translate-x-1/2 rounded-full bg-ink-black"
                      />
                      <span
                        aria-hidden="true"
                        className="absolute bottom-[1.3%] left-1/2 z-10 h-[0.6%] w-[36%] -translate-x-1/2 rounded-full bg-ink-black/80"
                      />
                    </PhoneFrame>
                  )}
                  {story.stickers && (
                    <StoryStickers storyId={story.id} icons={story.stickers} />
                  )}
                </div>

                {/* Room for a two-line title and a three-line body, so the
                    phone keeps its size from story to story. */}
                <div className="mx-auto min-h-[9.5rem] w-full max-w-md shrink-0 px-6 pt-2 text-center">
                  <h2 className={theme.stories.title}>{story.title}</h2>
                  <p
                    className={cn(
                      "manrope mt-2 text-[15px] leading-relaxed",
                      theme.stories.body,
                    )}
                  >
                    {story.body}
                  </p>
                </div>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="relative mx-auto w-full max-w-md shrink-0 px-6 pt-5 pb-[calc(1rem+var(--app-safe-bottom,env(safe-area-inset-bottom,0px)))]">
        <button
          type="button"
          onClick={goNext}
          className={cn(
            "manrope inline-flex min-h-14 w-full cursor-pointer items-center justify-center rounded-full px-6 text-base font-semibold transition-colors",
            FOCUS_RING,
            theme.stories.cta,
          )}
        >
          {isLast ? doneLabel : copy.next}
        </button>
        {isLast && secondaryAction ? (
          <button
            type="button"
            onClick={secondaryAction.onClick}
            className={cn(
              "manrope mt-2 inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-full text-sm font-medium",
              FOCUS_RING,
              theme.stories.ctaSecondary,
            )}
          >
            {secondaryAction.label}
          </button>
        ) : (
          <p
            className={cn(
              "manrope mt-2 flex min-h-11 items-center justify-center text-xs",
              theme.stories.hint,
            )}
          >
            {copy.hint}
          </p>
        )}
      </div>
    </div>
  );
}
