"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { HOW_TO_DO_WELL_PATH } from "@/features/guide/criteria";
import { trackEvent } from "@/lib/analytics";
import type { ScoreBand, SessionEvaluation } from "@/types/interview";

/** One hue, light to dark: the band is also written next to the ring. */
export const BAND_STROKE: Record<ScoreBand, string> = {
  developing: "stroke-jade-light",
  good: "stroke-jade",
  ready: "stroke-jade-deep",
};

const SIZE = 112;
const STROKE = 10;
const RADIUS = (SIZE - STROKE) / 2;

/**
 * The interview score (0-100) as a ring that fills on mount, with its band
 * and, when it rose, the change since the last interview at the same level.
 * Renders nothing for interviews without a score (older ones included).
 */
export function ScoreRing({
  evaluation,
}: {
  evaluation: SessionEvaluation | null | undefined;
}) {
  const { t } = useAppLocale();
  const copy = t.feedback.detail.score;
  const reduceMotion = useReducedMotion();
  const tracked = useRef<string | null>(null);

  const score = evaluation?.score ?? null;
  const band = evaluation?.band ?? null;
  const delta = evaluation?.delta ?? null;
  const trackKey = evaluation ? `${evaluation.createdAt}:${score}` : null;

  useEffect(() => {
    if (score === null || band === null || tracked.current === trackKey) return;
    tracked.current = trackKey;
    trackEvent({
      name: "interview_score_viewed",
      properties: { band, has_delta: delta !== null && delta > 0 },
    });
  }, [score, band, delta, trackKey]);

  if (score === null || band === null) return null;

  const bandLabel = copy.bands[band];
  const progress = Math.max(0, Math.min(100, score)) / 100;

  return (
    <section
      aria-labelledby="feedback-score-title"
      data-testid="feedback-score"
      data-band={band}
      className="manrope flex items-center gap-4 border-t border-border-hairline pt-4 sm:gap-5"
    >
      <div
        role="img"
        aria-label={copy.label(score, bandLabel)}
        className="relative shrink-0"
        style={{ width: SIZE, height: SIZE }}
      >
        <svg
          width={SIZE}
          height={SIZE}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          aria-hidden="true"
          className="-rotate-90"
        >
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            strokeWidth={STROKE}
            className="stroke-mist-gray"
          />
          <motion.circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            strokeWidth={STROKE}
            strokeLinecap="round"
            className={BAND_STROKE[band]}
            initial={{ pathLength: reduceMotion ? progress : 0 }}
            animate={{ pathLength: progress }}
            transition={{ duration: reduceMotion ? 0 : 0.9, ease: "easeOut" }}
          />
        </svg>
        <div
          aria-hidden="true"
          className="absolute inset-0 flex flex-col items-center justify-center"
        >
          <span className="text-3xl font-semibold leading-none tabular-nums text-ink-black">
            {score}
          </span>
          <span className="mt-1 text-[11px] text-text-base">{copy.outOf}</span>
        </div>
      </div>

      <div className="min-w-0 space-y-1">
        <h3
          id="feedback-score-title"
          className="text-xs font-semibold text-text-base"
        >
          {copy.title}
        </h3>
        <p className="text-lg font-semibold leading-snug text-ink-black">
          {bandLabel}
        </p>
        <p className="text-sm leading-relaxed text-text-base">
          {copy.bandHint[band]}
        </p>
        {delta !== null && delta > 0 && (
          <motion.p
            initial={reduceMotion ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: reduceMotion ? 0 : 0.6, duration: 0.3 }}
            data-testid="feedback-score-delta"
            className="inline-flex rounded-full bg-jade-pale px-2.5 py-0.5 text-xs font-semibold text-jade-deep"
          >
            {copy.deltaUp(delta)}
          </motion.p>
        )}
        <div>
          <Link
            href={HOW_TO_DO_WELL_PATH}
            className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-jade-deep underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade-deep"
          >
            {copy.howToImprove}
            <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
