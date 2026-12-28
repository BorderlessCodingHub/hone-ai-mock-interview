"use client";

import { ChevronDown, NotebookPen } from "lucide-react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import type { StudyRoadmap } from "@/types/review-items";

import {
  countDoneSteps,
  fromServerRoadmap,
  isRoadmapEmpty,
  ROADMAP_NOTE_FIELDS,
  ROADMAP_STEPS,
} from "./roadmap-state";

/**
 * On a study card: a "Roadmap 3/5" chip and the user's notes in a compact
 * disclosure. Nothing when the user has not started the roadmap.
 */
export function RoadmapCardSummary({
  roadmap,
}: {
  roadmap: StudyRoadmap | null | undefined;
}) {
  const { t } = useAppLocale();
  const state = fromServerRoadmap(roadmap);
  if (!state || isRoadmapEmpty(state)) return null;

  const copy = t.study.roadmap;
  const done = countDoneSteps(state);
  const total = ROADMAP_STEPS.length;
  const notes = ROADMAP_NOTE_FIELDS.filter(
    (field) => state.notes[field].trim() !== "",
  );

  return (
    <div className="mt-3 space-y-2" data-testid="roadmap-card-summary">
      <span
        aria-label={copy.card.progressLabel(done, total)}
        className="manrope inline-flex items-center rounded-full bg-jade-pale px-2.5 py-0.5 text-xs font-medium text-jade-deep tabular-nums"
      >
        {copy.card.progress(done, total)}
      </span>
      {notes.length > 0 && (
        <details className="group rounded-2xl border border-border-hairline">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-2xl px-3 text-xs font-semibold text-ink-black transition-colors hover:bg-mist-gray focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade [&::-webkit-details-marker]:hidden">
            <NotebookPen
              aria-hidden="true"
              className="h-3.5 w-3.5 text-jade-deep"
            />
            <span className="flex-1">{copy.card.notes}</span>
            <ChevronDown
              aria-hidden="true"
              className="h-3.5 w-3.5 transition-transform group-open:rotate-180 motion-reduce:transition-none"
            />
          </summary>
          <dl className="space-y-2.5 px-3 pt-1 pb-3">
            {notes.map((field) => (
              <div key={field}>
                <dt className="text-xs font-medium text-text-base">
                  {copy.steps.notes[field]}
                </dt>
                <dd className="mt-0.5 text-sm leading-relaxed whitespace-pre-line wrap-break-word text-ink-black">
                  {state.notes[field]}
                </dd>
              </div>
            ))}
          </dl>
        </details>
      )}
    </div>
  );
}
