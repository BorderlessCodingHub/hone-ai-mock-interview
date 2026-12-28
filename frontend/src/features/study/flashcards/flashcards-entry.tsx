"use client";

import Link from "next/link";
import { ChevronRight, Layers } from "lucide-react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { useFlashcards } from "@/lib/query/hooks/use-flashcards";
import { cn } from "@/lib/utils";

/** "Review flashcards" on Study, with how many cards are due today. */
export function FlashcardsEntry({ className }: { className?: string }) {
  const { t } = useAppLocale();
  const copy = t.study.flashcards.entry;
  const query = useFlashcards();
  const data = query.data;
  // Nothing to review without study topics (Study shows its own empty state).
  if (!data || data.totalCards === 0) return null;

  const due = data.dueCount;
  return (
    <Link
      href="/study/flashcards?from=study"
      aria-label={copy.openLabel(due)}
      data-testid="flashcards-entry"
      className={cn(
        "group landing-jade-wash flex items-center gap-4 rounded-(--radius-cards) bg-paper-white p-4 shadow-(--shadow-subtle) transition-shadow hover:shadow-(--shadow-subtle-2) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2 motion-reduce:transition-none sm:p-5",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="relative flex size-11 shrink-0 items-center justify-center rounded-2xl bg-jade-mist text-jade-deep"
      >
        <Layers className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1 space-y-0.5">
        <span className="manrope block text-base font-semibold text-ink-black">
          {copy.title}
        </span>
        <span className="manrope hidden text-sm text-text-base sm:block">
          {copy.description}
        </span>
        <span
          className={cn(
            "manrope inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums sm:mt-1",
            due > 0
              ? "bg-jade-deep text-paper-white"
              : "bg-jade-pale text-jade-deep",
          )}
          data-testid="flashcards-due"
        >
          {due > 0 ? copy.due(due) : copy.allDone}
        </span>
      </span>
      <span className="manrope hidden shrink-0 items-center gap-1 text-sm font-semibold text-jade-deep sm:inline-flex">
        {copy.open}
        <ChevronRight
          aria-hidden="true"
          className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
        />
      </span>
      <ChevronRight
        aria-hidden="true"
        className="h-5 w-5 shrink-0 text-jade-deep sm:hidden"
      />
    </Link>
  );
}
