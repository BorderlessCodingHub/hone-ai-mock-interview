"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion, type Variants } from "motion/react";

/**
 * Motion for the first-run flow: fast, app-like screen changes (enter
 * ~240 ms, exit ~170 ms, ease-out), direction-aware slides, and a short
 * stagger for a screen's title and options. Transform and opacity only.
 * Reduced motion gets a plain crossfade. Nothing here blocks input: the
 * flow's state changes at once and the animation follows.
 */

export const EASE_OUT = [0.22, 1, 0.36, 1] as const;
export const ENTER_S = 0.24;
export const EXIT_S = 0.17;
export const STAGGER_S = 0.035;
const SLIDE_PX = 40;

/** Screen variants; pass the direction (1 = next, -1 = back) as `custom`. */
export function screenVariants(reducedMotion: boolean): Variants {
  if (reducedMotion) {
    return {
      enter: { opacity: 0 },
      center: { opacity: 1, transition: { duration: 0.15 } },
      exit: { opacity: 0, transition: { duration: 0.1 } },
    };
  }
  return {
    enter: (direction: number) => ({ opacity: 0, x: direction * SLIDE_PX }),
    center: {
      opacity: 1,
      x: 0,
      transition: {
        duration: ENTER_S,
        ease: EASE_OUT,
        staggerChildren: STAGGER_S,
      },
    },
    exit: (direction: number) => ({
      opacity: 0,
      x: direction * -SLIDE_PX,
      transition: { duration: EXIT_S, ease: "easeIn" },
    }),
  };
}

const itemVariants: Variants = {
  enter: { opacity: 0, y: 10 },
  center: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.22, ease: EASE_OUT },
  },
  exit: { opacity: 1 },
};

/** A block that fades up in turn inside a screen (title, each option). */
export function StaggerItem({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const reducedMotion = useReducedMotion();
  if (reducedMotion) return <div className={className}>{children}</div>;
  return (
    <motion.div variants={itemVariants} className={className}>
      {children}
    </motion.div>
  );
}
