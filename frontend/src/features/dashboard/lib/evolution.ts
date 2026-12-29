import type {
  DashboardEvolution,
  EvolutionScoreTrend,
} from "@/types/evolution";
import type { ScoreBand } from "@/types/interview";

/** Below this many scored interviews the score line is an empty state. */
export const MIN_SCORED_FOR_LINE = 2;

/** Lower bound of each score band (0-100), as the backend computes it. */
export const SCORE_BANDS: { band: ScoreBand; from: number; to: number }[] = [
  { band: "developing", from: 0, to: 50 },
  { band: "good", from: 50, to: 75 },
  { band: "ready", from: 75, to: 100 },
];

export type TrendSummary =
  | { kind: "up"; from: number; to: number; count: number }
  | { kind: "steady"; average: number; count: number };

/**
 * Positive framing: a rise reads "from X to Y in N interviews"; anything
 * else reads as the average, never as a drop.
 */
export function summarizeTrend(trend: EvolutionScoreTrend): TrendSummary {
  if (trend.latest > trend.first) {
    return {
      kind: "up",
      from: trend.first,
      to: trend.latest,
      count: trend.count,
    };
  }
  return { kind: "steady", average: trend.average, count: trend.count };
}

export type GoalProgress = {
  goal: number;
  done: number;
  reached: boolean;
  remaining: number;
  /** 0-100, capped. */
  percent: number;
};

export function goalProgress(goal: number, done: number): GoalProgress {
  const safeGoal = Math.max(1, goal);
  return {
    goal: safeGoal,
    done,
    reached: done >= safeGoal,
    remaining: Math.max(0, safeGoal - done),
    percent: Math.min(100, Math.round((done / safeGoal) * 100)),
  };
}

/** Share of generated topics already learned, 0-100 rounded down. */
export function learnedPercent(
  reviewItems: DashboardEvolution["reviewItems"],
): number {
  if (reviewItems.generated === 0) return 0;
  return Math.floor((reviewItems.learned / reviewItems.generated) * 100);
}

export const MASTERED_MILESTONES = [1, 5, 10, 25, 50, 100] as const;

export type Celebration =
  | { kind: "record"; key: string; score: number }
  | { kind: "mastered"; key: string; milestone: number };

/**
 * The one small celebration to show, if any, and never twice: a new best
 * score, or the latest mastered-topics milestone reached. `seen` holds the
 * keys already shown on this device.
 */
export function pickCelebration(
  evolution: DashboardEvolution,
  seen: ReadonlySet<string>,
): Celebration | null {
  const latest = evolution.scores.points.at(-1);
  if (evolution.scores.latestIsRecord && latest) {
    const key = `record:${latest.sessionId}`;
    if (!seen.has(key)) return { kind: "record", key, score: latest.score };
  }
  const milestone = [...MASTERED_MILESTONES]
    .reverse()
    .find((value) => evolution.topics.mastered >= value);
  if (milestone) {
    const key = `mastered:${milestone}`;
    if (!seen.has(key)) return { kind: "mastered", key, milestone };
  }
  return null;
}

const SEEN_STORAGE_KEY = "hone:evolution-celebrations";

export function readSeenCelebrations(): Set<string> {
  try {
    const raw = window.localStorage.getItem(SEEN_STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return new Set(
      Array.isArray(parsed)
        ? parsed.filter((key): key is string => typeof key === "string")
        : [],
    );
  } catch {
    return new Set();
  }
}

export function markCelebrationSeen(key: string): void {
  try {
    const seen = readSeenCelebrations();
    seen.add(key);
    window.localStorage.setItem(
      SEEN_STORAGE_KEY,
      JSON.stringify([...seen].slice(-50)),
    );
  } catch {
    // Private mode or full storage: the celebration may show again.
  }
}

export type ChartPoint = { x: number; y: number };

/**
 * Positions of the score points in a `width` × `height` plot (0-100 on y,
 * evenly spaced on x, one point centered).
 */
export function scorePointPositions(
  scores: number[],
  width: number,
  height: number,
): ChartPoint[] {
  const step = scores.length > 1 ? width / (scores.length - 1) : 0;
  return scores.map((score, index) => ({
    x: scores.length > 1 ? index * step : width / 2,
    y: height - (Math.max(0, Math.min(100, score)) / 100) * height,
  }));
}
