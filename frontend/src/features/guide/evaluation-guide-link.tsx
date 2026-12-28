"use client";

import Link from "next/link";
import { Target } from "lucide-react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { cn } from "@/lib/utils";

import { HOW_TO_DO_WELL_PATH } from "./criteria";

/** "See how you'll be evaluated": opens the guide from the practice setup. */
export function EvaluationGuideLink({ className }: { className?: string }) {
  const { t } = useAppLocale();
  return (
    <Link
      href={HOW_TO_DO_WELL_PATH}
      className={cn(
        "manrope inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-jade-deep underline-offset-4 transition-colors hover:text-ink-black hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade-deep motion-reduce:transition-none",
        className,
      )}
    >
      <Target aria-hidden="true" className="h-4 w-4" strokeWidth={1.8} />
      {t.guide.practiceLink}
    </Link>
  );
}
