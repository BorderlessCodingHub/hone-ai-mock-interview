"use client";

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

import { AppErrorState } from "@/components/app/app-error-state";
import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { HoneLoader } from "@/features/onboarding/hone-loader";
import type { ContentTranslation } from "@/lib/query/hooks/use-content-translation";
import { cn } from "@/lib/utils";

/** Crossfade between the skeleton and the translated text. */
const FADE_SECONDS = 0.2;

/** Mint shimmer of the skeleton lines, one sweep per beat. */
const SHIMMER_SECONDS = 1.4;

/** Delay between cards' shimmers, so a list ripples instead of pulsing. */
const STAGGER_SECONDS = 0.12;
const MAX_STAGGER_INDEX = 8;

const SHIMMER_GRADIENT =
  "linear-gradient(90deg, #dce9e3 0%, #dce9e3 30%, var(--surface-elevated) 50%, #dce9e3 70%, #dce9e3 100%)";

/**
 * Placeholder lines: title, then two description lines. Few enough to fit
 * the shortest card (a one-line title and two-line description), so none is
 * cut in half.
 */
const LINE_CLASSES = ["h-4 w-4/5", "mt-1 h-3 w-full", "h-3 w-2/3"] as const;

function SkeletonLine({
  className,
  delay,
  reducedMotion,
}: {
  className: string;
  delay: number;
  reducedMotion: boolean;
}) {
  return (
    <motion.span
      aria-hidden="true"
      data-translation-skeleton-line=""
      className={cn("block shrink-0 rounded-full", className)}
      style={{
        backgroundImage: SHIMMER_GRADIENT,
        backgroundSize: "250% 100%",
        backgroundPositionX: "100%",
      }}
      animate={
        reducedMotion ? undefined : { backgroundPositionX: ["100%", "-150%"] }
      }
      transition={{
        duration: SHIMMER_SECONDS,
        ease: "easeInOut",
        repeat: Infinity,
        delay,
      }}
    />
  );
}

/**
 * Wraps a card's AI-generated text. While it is being translated the text
 * stays in place but invisible (so the card keeps its size) under shimmering
 * placeholder lines; when the translation lands the new text fades in.
 */
export function TranslatingText({
  translating,
  index = 0,
  children,
  className,
}: {
  translating: boolean;
  /** Position in the list, to stagger the shimmer. */
  index?: number;
  children: ReactNode;
  /** Classes of the element holding the text (e.g. spacing). */
  className?: string;
}) {
  const reducedMotion = useReducedMotion() ?? false;
  const transition = { duration: reducedMotion ? 0 : FADE_SECONDS };
  const delay = Math.min(index, MAX_STAGGER_INDEX) * STAGGER_SECONDS;

  return (
    <div className="relative">
      <motion.div
        className={className}
        initial={false}
        animate={{ opacity: translating ? 0 : 1 }}
        transition={transition}
        // Hidden from assistive tech and pointer while the old text is
        // covered: the list announces the translation instead.
        aria-hidden={translating || undefined}
        inert={translating || undefined}
      >
        {children}
      </motion.div>
      <AnimatePresence initial={false}>
        {translating && (
          <motion.div
            key="skeleton"
            data-testid="translation-skeleton"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex flex-col gap-2.5 overflow-hidden pt-1"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={transition}
          >
            {LINE_CLASSES.map((lineClass) => (
              <SkeletonLine
                key={lineClass}
                className={lineClass}
                delay={delay}
                reducedMotion={reducedMotion}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Small "Translating…" tag with the Hone loader, for a card's top row. */
export function TranslatingBadge({ className }: { className?: string }) {
  const { t } = useAppLocale();
  return (
    <span
      data-testid="translating-badge"
      className={cn(
        "inline-flex min-w-0 items-center gap-2.5 pl-1.5 text-xs font-medium text-jade-deep",
        className,
      )}
    >
      <HoneLoader className="size-3.5" />
      <span className="truncate">{t.common.translation.translating}</span>
    </span>
  );
}

/**
 * Polite screen-reader announcement for a list being translated, then once
 * it is done. Always mounted so the live region exists before its text
 * changes.
 */
export function ContentTranslationAnnouncer({
  translation,
}: {
  translation: Pick<ContentTranslation, "translating">;
}) {
  const { t } = useAppLocale();
  const [phase, setPhase] = useState<"idle" | "translating" | "done">("idle");
  if (translation.translating && phase !== "translating") {
    setPhase("translating");
  } else if (!translation.translating && phase === "translating") {
    setPhase("done");
  }
  return (
    <p className="sr-only" aria-live="polite" role="status">
      {phase === "translating"
        ? t.common.translation.announce
        : phase === "done"
          ? t.common.translation.done
          : ""}
    </p>
  );
}

/**
 * Non-blocking note when the translated list could not be loaded: the
 * original text stays on screen and the user can try again.
 */
export function ContentTranslationNotice({
  translation,
  className,
}: {
  translation: Pick<ContentTranslation, "failed" | "error" | "retry">;
  className?: string;
}) {
  const { t } = useAppLocale();
  if (!translation.failed) return null;
  return (
    <AppErrorState
      variant="inline"
      headingLevel={3}
      title={t.common.translation.failedTitle}
      error={translation.error}
      fallbackMessage={t.common.translation.failedMessage}
      onRetry={translation.retry}
      className={className}
    />
  );
}
