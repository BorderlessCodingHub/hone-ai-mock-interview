"use client";

import { motion, useReducedMotion } from "motion/react";

import { cn } from "@/lib/utils";

/** Public assets are not rewritten by Next's basePath (see LandingVideo). */
const basePath = process.env.__NEXT_ROUTER_BASEPATH ?? "";

/** One beat of the loader: ring turn, pulse and sheen share it. */
const LOOP_SECONDS = 1.2;

/** Keeps only a thin outer band of the gradient disc: the ring. */
const RING_MASK =
  "radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2.5px))";

/**
 * The Hone mark while something loads: a mint-to-jade ring turning around
 * it, a soft pulse and a light sheen across the mark, on one 1.2 s beat.
 * With reduced motion it is the still mark and ring.
 *
 * Without `label` it is decorative (hidden from screen readers), for spots
 * that announce the loading state themselves.
 */
export function HoneLoader({
  label,
  className,
}: {
  /** Read to screen readers, e.g. "Loading video". */
  label?: string;
  className?: string;
}) {
  const reducedMotion = useReducedMotion() ?? false;
  const loop = {
    duration: LOOP_SECONDS,
    repeat: Infinity,
  };

  return (
    <span
      role={label ? "status" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn("relative inline-flex size-16 shrink-0", className)}
    >
      {/* Soft halo breathing out of the mark. */}
      {!reducedMotion && (
        <motion.span
          aria-hidden="true"
          className="absolute inset-0 rounded-full bg-primary/25"
          initial={{ scale: 1, opacity: 0.55 }}
          animate={{ scale: 1.45, opacity: 0 }}
          transition={{ ...loop, ease: "easeOut" }}
        />
      )}
      <motion.span
        aria-hidden="true"
        className="absolute -inset-[7px] rounded-full"
        style={{
          background:
            "conic-gradient(from 0deg, transparent 0deg, var(--accent) 90deg, var(--primary) 250deg, var(--primary-strong) 330deg, transparent 360deg)",
          mask: RING_MASK,
          WebkitMask: RING_MASK,
        }}
        animate={reducedMotion ? undefined : { rotate: 360 }}
        transition={{ ...loop, ease: "linear" }}
      />
      <motion.span
        aria-hidden="true"
        className="relative size-full overflow-hidden rounded-full shadow-[0_8px_22px_-8px_rgba(7,99,81,0.55)]"
        animate={reducedMotion ? undefined : { scale: [1, 1.05, 1] }}
        transition={{ ...loop, ease: "easeInOut" }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- app icon from /public */}
        <img
          src={`${basePath}/icons/icon-192.png`}
          alt=""
          width={64}
          height={64}
          className="size-full"
        />
        {!reducedMotion && (
          <motion.span
            className="absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/45 to-transparent"
            initial={{ x: "0%" }}
            animate={{ x: "400%" }}
            transition={{ ...loop, ease: "easeInOut" }}
          />
        )}
      </motion.span>
    </span>
  );
}
