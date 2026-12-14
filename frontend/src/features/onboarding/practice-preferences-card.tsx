"use client";

import Link from "next/link";
import { PlayCircle, RotateCcw } from "lucide-react";

import { AppCard } from "@/components/app/app-card";
import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { useAuth } from "@/features/auth/session-provider";

import { REDO_ANSWERS_HREF, REPLAY_STORIES_HREF } from "./first-run-gate";
import { readRecord } from "./lib/questionnaire";

const LINK =
  "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade-deep focus-visible:ring-offset-2";

/**
 * Profile card with the onboarding answers (role · level · interview
 * language) and links to redo them or replay "How it works".
 */
export function PracticePreferencesCard() {
  const { t } = useAppLocale();
  const { user } = useAuth();
  const copy = t.onboarding.profileCard;
  const quiz = t.onboarding.quiz;
  // The user is null until the session store hydrates, so the server and
  // the first client render agree; the saved answers show right after.
  const answers =
    user && typeof window !== "undefined"
      ? readRecord(window.localStorage, user.id)?.answers
      : undefined;

  const summary = [
    answers?.role && quiz.role.options[answers.role],
    answers?.seniority && quiz.seniority.options[answers.seniority],
    answers?.language && quiz.language.options[answers.language],
  ].filter(Boolean);

  return (
    <AppCard
      variant="mist"
      className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="min-w-0">
        <h2 className="text-base font-semibold text-ink-black">{copy.title}</h2>
        <p className="mt-1 text-sm text-text-base">
          {summary.length > 0 ? summary.join(" · ") : copy.empty}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Link
          href={REDO_ANSWERS_HREF}
          className={`${LINK} border-jade-deep bg-jade-deep text-paper-white hover:bg-ink-black`}
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          {copy.redo}
        </Link>
        <Link
          href={REPLAY_STORIES_HREF}
          className={`${LINK} border-jade-deep text-jade-deep hover:bg-jade-pale`}
        >
          <PlayCircle className="size-4" aria-hidden="true" />
          {copy.replay}
        </Link>
      </div>
    </AppCard>
  );
}
