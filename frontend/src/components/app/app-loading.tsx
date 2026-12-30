"use client";

import { motion, useReducedMotion } from "motion/react";

import { HoneLoader } from "@/features/onboarding/hone-loader";
import { cn } from "@/lib/utils";

type AppLoadingProps = {
  /** What is loading, e.g. "Loading resumes…". Always read to screen readers. */
  label: string;
  /**
   * `page` fills the area it sits in (a whole screen or panel); `section`
   * is a shorter block inside a card or list.
   */
  size?: "page" | "section";
  /** `dark` for dark surfaces such as the PDF viewer. */
  tone?: "light" | "dark";
  /** Keep the label for screen readers only. */
  hideLabel?: boolean;
  className?: string;
};

/**
 * The app's loading state: the Hone mark with its turning ring above a
 * short label, as first shown while the resume PDF preview opens. Used for
 * every page and section load so they all look the same.
 *
 * It fades in after a beat, so a fast load does not flash it. With reduced
 * motion the mark is still and it shows at once.
 */
export function AppLoading({
  label,
  size = "page",
  tone = "light",
  hideLabel = false,
  className,
}: AppLoadingProps) {
  const reducedMotion = useReducedMotion() ?? false;

  return (
    <motion.div
      role="status"
      aria-live="polite"
      aria-busy="true"
      data-app-loading={size}
      initial={reducedMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2, delay: 0.12, ease: "easeOut" }}
      className={cn(
        "manrope flex w-full flex-col items-center justify-center text-center",
        size === "page"
          ? "h-full min-h-[calc(var(--app-height,100dvh)-14rem)] flex-1 gap-5 px-6 py-12 doc-scroll:h-auto"
          : "gap-4 px-4 py-10",
        className,
      )}
    >
      <HoneLoader className={size === "section" ? "size-12" : undefined} />
      <p
        className={cn(
          "text-sm font-medium",
          tone === "dark" ? "text-white/80" : "text-text-base",
          hideLabel && "sr-only",
        )}
      >
        {label}
      </p>
    </motion.div>
  );
}
