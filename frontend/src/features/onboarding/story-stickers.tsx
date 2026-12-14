"use client";

import { motion, useReducedMotion } from "motion/react";
import {
  BookOpen,
  Briefcase,
  CheckCircle2,
  FileText,
  MessageCircle,
  Sparkles,
  Target,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

import { theme } from "./first-run-theme";
import type { STORIES } from "./lib/stories";

/** Stories shown in the phone (the hero story has no stickers). */
type PhoneStoryId = Extract<(typeof STORIES)[number], { kind: "phone" }>["id"];

const STICKERS: Record<PhoneStoryId, [LucideIcon, LucideIcon, LucideIcon]> = {
  tailored: [FileText, Briefcase, Sparkles],
  feedback: [CheckCircle2, TrendingUp, MessageCircle],
  study: [BookOpen, Target, Sparkles],
};

const SPOTS = [
  "left-[7%] top-[14%] -rotate-12",
  "right-[7%] top-[34%] rotate-12",
  "left-[10%] bottom-[14%] rotate-6",
] as const;

/**
 * Icon stickers that pop in and bob around the phone of a story
 * ("Illustrated" look). Decorative; still with reduced motion.
 */
export function StoryStickers({ storyId }: { storyId: PhoneStoryId }) {
  const reducedMotion = useReducedMotion() ?? false;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {STICKERS[storyId].map((Icon, i) => (
        <motion.span
          key={`${storyId}-${i}`}
          className={cn(
            "absolute inline-flex size-12 items-center justify-center rounded-2xl",
            SPOTS[i],
            theme.stories.sticker,
          )}
          initial={reducedMotion ? false : { scale: 0, opacity: 0 }}
          animate={
            reducedMotion ? undefined : { scale: 1, opacity: 1, y: [0, -8, 0] }
          }
          transition={{
            scale: {
              type: "spring",
              stiffness: 420,
              damping: 18,
              delay: 0.12 + i * 0.06,
            },
            opacity: { duration: 0.15, delay: 0.12 + i * 0.06 },
            y: { duration: 2.8 + i * 0.4, repeat: Infinity, ease: "easeInOut" },
          }}
        >
          <Icon className="size-6" strokeWidth={2} />
        </motion.span>
      ))}
    </div>
  );
}
