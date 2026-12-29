"use client";

import { useState } from "react";
import { Flame, Minus, Plus, Target } from "lucide-react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { trackEvent } from "@/lib/analytics";
import { useUpdateWeeklyGoal } from "@/lib/query/hooks/use-dashboard-evolution";
import { useOfflineLock } from "@/lib/use-offline-lock";
import { cn } from "@/lib/utils";
import { MAX_WEEKLY_GOAL, MIN_WEEKLY_GOAL } from "@/types/evolution";

import { goalProgress } from "../lib/evolution";

const DEFAULT_GOAL = 2;

const pillButton =
  "manrope inline-flex min-h-11 items-center justify-center rounded-full px-4 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade-deep disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none";

/**
 * The weekly interview goal (saved on the account) and the practice streak:
 * the habit side of the evolution.
 */
export function WeeklyGoalCard({
  goal,
  thisWeek,
  streakDays,
  practicedToday,
  className,
}: {
  goal: number | null;
  thisWeek: number;
  streakDays: number;
  practicedToday: boolean;
  className?: string;
}) {
  const { t } = useAppLocale();
  const copy = t.dashboard.evolution.goal;
  const rhythm = t.dashboard.progress.rhythm;
  const updateGoal = useUpdateWeeklyGoal();
  const { offline, hint } = useOfflineLock();
  const [draft, setDraft] = useState<number | null>(null);
  const editing = draft !== null;

  function save(next: number | null) {
    updateGoal.mutate(next, {
      onSuccess: () => {
        setDraft(null);
        trackEvent({
          name: "weekly_goal_set",
          properties: {
            goal: next ?? 0,
            cleared: next === null,
            had_goal: goal !== null,
          },
        });
      },
    });
  }

  const progress = goal ? goalProgress(goal, thisWeek) : null;

  return (
    <article
      className={cn(
        "landing-mist-card flex min-w-0 flex-col gap-4 p-5! sm:p-6!",
        className,
      )}
      data-testid="evolution-weekly-goal"
    >
      <div className="flex items-center gap-2">
        <Target aria-hidden="true" className="h-4 w-4 text-jade-deep" />
        <h3 className="manrope text-sm font-semibold text-ink-black">
          {copy.title}
        </h3>
      </div>

      {editing ? (
        <div className="space-y-3">
          <p
            id="weekly-goal-label"
            className="manrope text-xs font-medium text-text-base"
          >
            {copy.inputLabel}
          </p>
          <div
            role="group"
            aria-labelledby="weekly-goal-label"
            className="flex items-center gap-3"
          >
            <button
              type="button"
              aria-label={copy.decrease}
              onClick={() => setDraft(Math.max(MIN_WEEKLY_GOAL, draft - 1))}
              disabled={draft <= MIN_WEEKLY_GOAL}
              className={cn(
                pillButton,
                "size-11 bg-paper-white px-0 text-ink-black",
              )}
            >
              <Minus aria-hidden="true" className="h-4 w-4" />
            </button>
            <output
              aria-live="polite"
              className="manrope min-w-10 text-center text-3xl font-medium tabular-nums text-ink-black"
              data-testid="weekly-goal-draft"
            >
              {draft}
            </output>
            <button
              type="button"
              aria-label={copy.increase}
              onClick={() => setDraft(Math.min(MAX_WEEKLY_GOAL, draft + 1))}
              disabled={draft >= MAX_WEEKLY_GOAL}
              className={cn(
                pillButton,
                "size-11 bg-paper-white px-0 text-ink-black",
              )}
            >
              <Plus aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
          {updateGoal.isError && (
            <p
              role="alert"
              className="manrope text-xs text-(--status-critical-foreground)"
            >
              {copy.saveError}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => save(draft)}
              disabled={updateGoal.isPending || offline}
              title={hint}
              className={cn(
                pillButton,
                "bg-jade-deep text-paper-white hover:bg-ink-black",
              )}
            >
              {copy.save}
            </button>
            <button
              type="button"
              onClick={() => setDraft(null)}
              className={cn(pillButton, "text-jade-deep hover:bg-jade-pale")}
            >
              {copy.cancel}
            </button>
            {goal !== null && (
              <button
                type="button"
                onClick={() => save(null)}
                disabled={updateGoal.isPending || offline}
                className={cn(
                  pillButton,
                  "text-text-base hover:bg-paper-white",
                )}
              >
                {copy.clear}
              </button>
            )}
          </div>
        </div>
      ) : progress ? (
        <div className="space-y-2">
          <p className="manrope text-base font-medium text-ink-black">
            {copy.progress(progress.done, progress.goal)}
          </p>
          <div
            role="progressbar"
            aria-label={copy.progress(progress.done, progress.goal)}
            aria-valuemin={0}
            aria-valuemax={progress.goal}
            aria-valuenow={Math.min(progress.done, progress.goal)}
            className="flex h-2.5 w-full gap-0.5"
          >
            {Array.from({ length: progress.goal }, (_, index) => (
              <span
                key={index}
                className={cn(
                  "h-full flex-1 rounded-full transition-colors duration-500 motion-reduce:transition-none",
                  index < progress.done ? "bg-jade" : "bg-paper-white",
                )}
              />
            ))}
          </div>
          <p className="manrope text-xs text-text-base">
            {progress.reached
              ? copy.reached
              : copy.remaining(progress.remaining)}
          </p>
          <button
            type="button"
            onClick={() => setDraft(goal)}
            className="manrope min-h-11 text-sm font-medium text-jade-deep underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-jade-deep"
          >
            {copy.edit}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="manrope text-sm leading-relaxed text-text-base">
            {copy.noGoal}
          </p>
          <button
            type="button"
            onClick={() => setDraft(DEFAULT_GOAL)}
            className={cn(
              pillButton,
              "border border-jade-deep text-jade-deep hover:bg-jade-pale",
            )}
          >
            {copy.set}
          </button>
        </div>
      )}

      <div className="mt-auto flex items-center gap-3 border-t border-border-hairline pt-4">
        <div
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-full",
            streakDays > 0 ? "bg-jade-mist" : "bg-paper-white",
          )}
        >
          <Flame
            aria-hidden="true"
            className={cn(
              "h-4 w-4",
              streakDays > 0 ? "text-jade-deep" : "text-text-base",
            )}
            strokeWidth={1.8}
          />
        </div>
        <div className="manrope min-w-0">
          <p className="text-sm font-medium text-ink-black">
            {streakDays > 0 ? rhythm.streak(streakDays) : rhythm.noStreak}
          </p>
          <p className="text-xs text-text-base">
            {streakDays === 0
              ? rhythm.startStreak
              : practicedToday
                ? rhythm.practicedToday
                : rhythm.keepStreak}
          </p>
        </div>
      </div>
    </article>
  );
}
