"use client";

import { AnimatePresence, motion } from "motion/react";

import { cn } from "@/lib/utils";

import { APP_FRAME, type Highlight } from "./lib/tour-stories";

/** Breathing room around the element, in APP_FRAME pixels. */
const PAD = 6;

function pct(value: number, total: number) {
  return `${(value / total) * 100}%`;
}

/**
 * A pulsing ring over the element a tour story talks about, drawn on top of
 * the phone's clip (or poster), with the rest of the screen dimmed a little.
 * Still with reduced motion.
 */
export function TourHighlight({
  highlight,
  time,
  reducedMotion,
}: {
  highlight: Highlight;
  /** Current clip time in seconds; ignored with reduced motion. */
  time: number;
  reducedMotion: boolean;
}) {
  const { from = 0, until = Infinity } = highlight;
  const visible = reducedMotion || (time >= from && time < until);
  const radius = highlight.shape === "pill" ? "rounded-full" : "rounded-[14px]";
  const style = {
    left: pct(highlight.x - PAD, APP_FRAME.width),
    top: pct(highlight.y - PAD, APP_FRAME.height),
    width: pct(highlight.width + PAD * 2, APP_FRAME.width),
    height: pct(highlight.height + PAD * 2, APP_FRAME.height),
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.span
          key="highlight"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[5] overflow-hidden"
          initial={reducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
        >
          <span
            className={cn(
              "absolute shadow-[0_0_0_200vmax_rgba(8,9,9,0.22)] ring-[3px] ring-primary",
              radius,
            )}
            style={style}
          />
          {!reducedMotion && (
            <motion.span
              className={cn("absolute ring-2 ring-primary/70", radius)}
              style={style}
              initial={{ scale: 1, opacity: 0.9 }}
              animate={{ scale: 1.12, opacity: 0 }}
              transition={{ duration: 1.2, repeat: Infinity, ease: "easeOut" }}
            />
          )}
        </motion.span>
      )}
    </AnimatePresence>
  );
}
