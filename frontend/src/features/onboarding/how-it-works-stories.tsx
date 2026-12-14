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
import { Pause, Play, X } from "lucide-react";

import { PhoneFrame } from "@/components/download/phone-mockup";
import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { cn } from "@/lib/utils";

import { screenVariants } from "./first-run-motion";
import { theme } from "./first-run-theme";
import { StoryStickers } from "./story-stickers";
import {
  classifyGesture,
  HOLD_MS,
  segmentFill,
  storyDuration,
  STORIES,
  STORIES_BACKGROUND_VIDEO,
} from "./lib/stories";

/** Public assets are not rewritten by Next's basePath (see LandingVideo). */
const basePath = process.env.__NEXT_ROUTER_BASEPATH ?? "";

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2";

type Story = (typeof STORIES)[number];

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

function StoryMedia({
  story,
  label,
  reducedMotion,
  paused,
  onDuration,
}: {
  story: Story;
  label: string;
  reducedMotion: boolean;
  paused: boolean;
  onDuration: (seconds: number) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const src = `${basePath}/landing/videos/${story.video}.mp4`;
  const poster = `${basePath}/landing/videos/${story.video}.webp`;

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (paused) video.pause();
    else void video.play().catch(() => {});
  }, [paused]);

  const objectPosition = { objectPosition: story.focus };
  const media = reducedMotion ? (
    // eslint-disable-next-line @next/next/no-img-element -- static poster from /public
    <img
      src={poster}
      alt={label}
      className="h-full w-full object-cover"
      style={objectPosition}
    />
  ) : (
    <video
      ref={videoRef}
      src={src}
      poster={poster}
      muted
      loop
      autoPlay
      playsInline
      preload="auto"
      aria-label={label}
      onLoadedMetadata={(event) => onDuration(event.currentTarget.duration)}
      className="h-full w-full object-cover"
      style={objectPosition}
    />
  );

  if (story.fit === "fill") {
    return <div className="absolute inset-0">{media}</div>;
  }

  return (
    <div className="absolute inset-0 flex items-center justify-center">
      {/* eslint-disable-next-line @next/next/no-img-element -- blurred poster backdrop */}
      <img
        src={poster}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 h-full w-full scale-150 object-cover blur-2xl saturate-150"
      />
      <div
        className="relative w-[94%] overflow-hidden rounded-xl bg-paper-white shadow-[0_18px_40px_-14px_rgba(0,0,0,0.45)] ring-1 ring-black/5"
        style={{ aspectRatio: story.aspect }}
      >
        {media}
      </div>
    </div>
  );
}

type HowItWorksStoriesProps = {
  /** "Got it" on the last story. */
  onDone: () => void;
  /** The X, Escape or a swipe down. */
  onClose: () => void;
  /** Extra link under the last story's button (How to use: redo answers). */
  secondaryAction?: { label: string; onClick: () => void };
};

/**
 * "How it works", played like Instagram/WhatsApp stories: one product clip
 * per story in a phone frame, segmented bars that fill while it plays and
 * move on by themselves. Tap right / left to go on / back, hold to pause,
 * swipe down or the X to close. Reduced motion shows the posters and waits
 * for a tap.
 */
export function HowItWorksStories({
  onDone,
  onClose,
  secondaryAction,
}: HowItWorksStoriesProps) {
  const { t } = useAppLocale();
  const copy = t.onboarding.stories;
  const reducedMotion = useReducedMotion() ?? false;
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [paused, setPaused] = useState(false);
  const [durations, setDurations] = useState<Record<number, number>>({});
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

  const isLast = index === STORIES.length - 1;
  const story = STORIES[index];
  const storyCopy = copy[story.id];

  const goTo = useCallback(
    (next: number) => {
      if (next < 0 || next >= STORIES.length) return;
      setDirection(next > index ? 1 : -1);
      elapsedRef.current = 0;
      setIndex(next);
    },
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
        if (index < STORIES.length - 1) {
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
  }, [index, paused, durations, reducedMotion]);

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
      aria-label={copy.label}
      onKeyDown={handleKeyDown}
      className={cn(
        "relative flex h-full min-h-0 flex-col overflow-hidden",
        theme.stories.surface,
      )}
    >
      <StoriesBackground reducedMotion={reducedMotion} />
      {/* Segmented progress, one bar per story. */}
      <div className="relative flex shrink-0 items-center gap-1.5 px-4 pt-3">
        {STORIES.map((item, i) => {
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
            {copy.position(index + 1, STORIES.length)}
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
            <div className="relative min-h-0 flex-1">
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
                <span
                  aria-hidden="true"
                  className="absolute top-2 left-1/2 z-10 h-3.5 w-12 -translate-x-1/2 rounded-full bg-ink-black"
                />
                <StoryMedia
                  story={story}
                  label={storyCopy.videoLabel}
                  reducedMotion={reducedMotion}
                  paused={paused}
                  onDuration={(seconds) =>
                    setDurations((current) => ({
                      ...current,
                      [index]: seconds,
                    }))
                  }
                />
              </PhoneFrame>
              <StoryStickers storyId={story.id} />
            </div>

            {/* Room for a two-line title and a three-line body, so the
                phone keeps its size from story to story. */}
            <div className="mx-auto min-h-[9.5rem] w-full max-w-md shrink-0 px-6 pt-2 text-center">
              <h2 className={theme.stories.title}>{storyCopy.title}</h2>
              <p
                className={cn(
                  "manrope mt-2 text-[15px] leading-relaxed",
                  theme.stories.body,
                )}
              >
                {storyCopy.body}
              </p>
            </div>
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
          {isLast ? copy.gotIt : copy.next}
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
