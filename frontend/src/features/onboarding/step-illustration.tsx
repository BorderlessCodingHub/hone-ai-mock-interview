"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Briefcase,
  CalendarHeart,
  Code2,
  Compass,
  Languages,
  PartyPopper,
  Sparkles,
  Star,
  Target,
  Trophy,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

import { theme } from "./first-run-theme";

export type IllustrationKind =
  | "role"
  | "seniority"
  | "stack"
  | "goal"
  | "timing"
  | "language"
  | "plan";

/** The resting icon of each scene and the three that float around it. */
const SCENES: Record<
  IllustrationKind,
  { icon: LucideIcon; orbit: [LucideIcon, LucideIcon, LucideIcon] }
> = {
  role: { icon: Briefcase, orbit: [Code2, Sparkles, Star] },
  seniority: { icon: Trophy, orbit: [Star, Zap, Sparkles] },
  stack: { icon: Code2, orbit: [Zap, Star, Sparkles] },
  goal: { icon: Target, orbit: [Compass, Star, Sparkles] },
  timing: { icon: CalendarHeart, orbit: [Zap, Star, Sparkles] },
  language: { icon: Languages, orbit: [Sparkles, Star, Zap] },
  plan: { icon: PartyPopper, orbit: [Trophy, Star, Sparkles] },
};

/** Where the small floating badges sit, around the central tile. */
const ORBIT_SPOTS = [
  "left-[12%] top-[18%] -rotate-12",
  "right-[14%] top-[8%] rotate-12",
  "right-[22%] bottom-[6%] -rotate-6",
] as const;

/**
 * The illustrated header of a step ("Illustrated" look): a soft blob, a big
 * icon tile that swaps to the picked answer's icon with a little pop, and
 * three badges that float around it. Icons and CSS only, no image assets.
 * Reduced motion keeps everything still.
 */
export function StepIllustration({
  kind,
  activeIcon,
  activeKey,
}: {
  kind: IllustrationKind;
  /** Icon of the selected option, shown in the tile instead of the scene's. */
  activeIcon?: LucideIcon;
  activeKey?: string;
}) {
  const reducedMotion = useReducedMotion() ?? false;
  const scene = SCENES[kind];
  const Icon = activeIcon ?? scene.icon;

  return (
    <div
      aria-hidden="true"
      className="relative mx-auto mb-4 flex h-28 w-full max-w-xs items-center justify-center"
    >
      <motion.span
        className={cn(
          "absolute size-28 rounded-[42%_58%_55%_45%/48%_42%_58%_52%]",
          theme.illustration.blob,
        )}
        animate={reducedMotion ? undefined : { rotate: [0, 8, -6, 0] }}
        transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
      />
      <span
        className={cn(
          "absolute size-20 translate-x-10 -translate-y-6 rounded-full blur-xl",
          theme.illustration.glow,
        )}
      />
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={activeKey ?? kind}
          initial={
            reducedMotion
              ? { opacity: 0 }
              : { scale: 0.6, rotate: -12, opacity: 0 }
          }
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          exit={reducedMotion ? { opacity: 0 } : { scale: 0.6, opacity: 0 }}
          transition={
            reducedMotion
              ? { duration: 0.12 }
              : { type: "spring", stiffness: 420, damping: 22 }
          }
          className={cn(
            "relative inline-flex size-[4.25rem] items-center justify-center rounded-[1.75rem]",
            theme.illustration.tile,
          )}
        >
          <Icon className="size-9" strokeWidth={1.75} />
        </motion.span>
      </AnimatePresence>
      {scene.orbit.map((OrbitIcon, i) => (
        <motion.span
          key={i}
          className={cn(
            "absolute inline-flex size-10 items-center justify-center rounded-2xl",
            ORBIT_SPOTS[i],
            theme.illustration.badge,
          )}
          animate={reducedMotion ? undefined : { y: [0, -7, 0] }}
          transition={{
            duration: 2.6 + i * 0.5,
            delay: i * 0.3,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        >
          <OrbitIcon className="size-5" strokeWidth={2} />
        </motion.span>
      ))}
    </div>
  );
}
