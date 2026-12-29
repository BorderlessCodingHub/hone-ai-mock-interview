import {
  computeInterviewScore,
  type ScoreBand,
} from "@/modules/interview/service/interview-score";
import {
  rubricSchema,
  type TopicOutcome,
} from "@/modules/interview/validations/interview-evaluation-schemas";
import type { InterviewLevel } from "@/modules/interview/validations/interview-schemas";

import {
  addDays,
  addMonths,
  localDateKey,
  monthKey,
  weekStartKey,
} from "./local-date";

/** Weeks of history in the weekly series, the current week last. */
export const EVOLUTION_WEEKS = 8;
/** Months of history in the monthly interview counts. */
export const EVOLUTION_MONTHS = 6;
/** Most recent scored interviews on the score line. */
export const MAX_SCORE_POINTS = 12;
/** Themes listed in the first-vs-latest comparison. */
export const MAX_THEMES = 6;

export type EvolutionEvaluationRow = {
  sessionId: string;
  level: InterviewLevel;
  rubric: unknown;
  questionsAnswered: number;
  endedEarly: boolean;
  createdAt: Date;
  topicOutcomes: { theme: string; outcome: TopicOutcome }[];
};

export type EvolutionRoadmapRow = {
  reviewItemId: string;
  watchDone: boolean;
  understandDone: boolean;
  notesDone: boolean;
  aloneDone: boolean;
  practiceDone: boolean;
  definitionNote: string;
  exampleNote: string;
  tradeOffNote: string;
  argumentDirect: string;
  argumentEvidence: string;
  argumentTradeOff: string;
  argumentWhenNot: string;
};

/** Everything the evolution is computed from, for one user. */
export type EvolutionSource = {
  weeklyGoal: number | null;
  /** Oldest first. */
  evaluations: EvolutionEvaluationRow[];
  finishedSessions: { level: InterviewLevel; createdAt: Date }[];
  reviewItems: {
    id: string;
    status: "active" | "learned";
    learnedAt: Date | null;
    createdAt: Date;
  }[];
  roadmaps: EvolutionRoadmapRow[];
  flashcardReviews: {
    reviewItemId: string;
    createdAt: Date;
    lastReviewedAt: Date;
  }[];
  /** Review session items of a topic that were not skipped. */
  practices: { reviewItemId: string; createdAt: Date; answered: number }[];
};

export type ScorePoint = {
  sessionId: string;
  createdAt: string;
  level: InterviewLevel;
  score: number;
  band: ScoreBand;
};

export type ScoreTrend = {
  /** The level compared, or null when the points mix levels. */
  level: InterviewLevel | null;
  first: number;
  latest: number;
  /** Scored interviews in the comparison. */
  count: number;
  average: number;
};

export type WeekCount = { start: string; count: number };

export type ThemeProgress = {
  theme: string;
  /** Evaluated interviews that touched the theme. */
  interviews: number;
  first: TopicOutcome;
  latest: TopicOutcome;
};

export type DashboardEvolution = {
  weeklyGoal: number | null;
  scores: {
    /** Oldest first, at most MAX_SCORE_POINTS. */
    points: ScorePoint[];
    /** All scored interviews, not only the points shown. */
    scoredCount: number;
    trend: ScoreTrend | null;
    best: number | null;
    /** The latest score beats every earlier one (needs two scores). */
    latestIsRecord: boolean;
  };
  interviews: {
    thisWeek: number;
    weeks: WeekCount[];
    months: { month: string; count: number }[];
    /** Levels in the order the user first finished one. */
    levels: { level: InterviewLevel; count: number; firstAt: string }[];
  };
  reviewItems: {
    generated: number;
    reviewed: number;
    learned: number;
    /** Cumulative totals at the end of each week. */
    weeks: {
      start: string;
      generated: number;
      reviewed: number;
      learned: number;
    }[];
  };
  flashcards: {
    /** Cards answered at least once. */
    cardsInRotation: number;
    /** Cards whose latest answer fell in each week. */
    weeks: WeekCount[];
  };
  themes: ThemeProgress[];
  topics: {
    /** Every step of the topic loop done: studied, reviewed, argument, practiced. */
    mastered: number;
    /** Still open, with an argument built or a practice done. */
    inProgress: number;
    learned: number;
  };
};

const OUTCOME_RANK: Record<TopicOutcome, number> = {
  skipped: 0,
  missed: 1,
  partial: 2,
  covered: 3,
};

function scoreOf(row: EvolutionEvaluationRow) {
  const rubric = rubricSchema.safeParse(row.rubric);
  if (!rubric.success) return null;
  const result = computeInterviewScore(rubric.data, row);
  return result.score !== null && result.band !== null
    ? { score: result.score, band: result.band }
    : null;
}

/** First vs latest of the same level as the latest point when possible. */
export function deriveScoreTrend(points: ScorePoint[]): ScoreTrend | null {
  const latest = points.at(-1);
  if (!latest) return null;
  const sameLevel = points.filter((point) => point.level === latest.level);
  const compared = sameLevel.length >= 2 ? sameLevel : points;
  if (compared.length < 2) return null;
  const sum = compared.reduce((total, point) => total + point.score, 0);
  return {
    level: sameLevel.length >= 2 ? latest.level : null,
    first: compared[0]!.score,
    latest: latest.score,
    count: compared.length,
    average: Math.round(sum / compared.length),
  };
}

function weekStarts(todayKey: string): string[] {
  const current = weekStartKey(todayKey);
  return Array.from({ length: EVOLUTION_WEEKS }, (_, index) =>
    addDays(current, -7 * (EVOLUTION_WEEKS - 1 - index)),
  );
}

function hasText(...values: string[]): boolean {
  return values.some((value) => value.trim() !== "");
}

/**
 * The user's evolution from data that already exists (no AI call): scores
 * over time, interview rhythm and levels, the study funnel, flashcards,
 * per-theme first vs latest and the topic loop counts.
 */
export function deriveEvolution(
  source: EvolutionSource,
  { now, timeZone }: { now: Date; timeZone: string },
): DashboardEvolution {
  const dayKey = (date: Date) => localDateKey(date, timeZone);
  const todayKey = dayKey(now);
  const starts = weekStarts(todayKey);
  const weekEnd = (start: string) => addDays(start, 6);

  // Scores.
  const scored: ScorePoint[] = [];
  for (const row of source.evaluations) {
    const score = scoreOf(row);
    if (!score) continue;
    scored.push({
      sessionId: row.sessionId,
      createdAt: row.createdAt.toISOString(),
      level: row.level,
      ...score,
    });
  }
  const points = scored.slice(-MAX_SCORE_POINTS);
  const best = scored.length
    ? Math.max(...scored.map((point) => point.score))
    : null;
  const latest = scored.at(-1);
  const latestIsRecord =
    scored.length >= 2 &&
    latest !== undefined &&
    latest.score > Math.max(...scored.slice(0, -1).map((p) => p.score));

  // Interviews per week, per month and levels.
  const weekCounts = new Map(starts.map((start) => [start, 0]));
  const currentMonth = monthKey(todayKey);
  const months = Array.from({ length: EVOLUTION_MONTHS }, (_, index) =>
    addMonths(currentMonth, -(EVOLUTION_MONTHS - 1 - index)),
  );
  const monthCounts = new Map(months.map((month) => [month, 0]));
  const levels = new Map<
    InterviewLevel,
    { level: InterviewLevel; count: number; firstAt: Date }
  >();
  const sessions = [...source.finishedSessions].sort(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
  );
  for (const session of sessions) {
    const key = dayKey(session.createdAt);
    const week = weekStartKey(key);
    const weekCount = weekCounts.get(week);
    if (weekCount !== undefined) weekCounts.set(week, weekCount + 1);
    const monthCount = monthCounts.get(monthKey(key));
    if (monthCount !== undefined)
      monthCounts.set(monthKey(key), monthCount + 1);
    const level = levels.get(session.level);
    if (level) level.count += 1;
    else
      levels.set(session.level, {
        level: session.level,
        count: 1,
        firstAt: session.createdAt,
      });
  }
  const weeks = starts.map((start) => ({
    start,
    count: weekCounts.get(start) ?? 0,
  }));

  // Study funnel: generated → reviewed (practice or flashcard) → learned.
  const firstReviewAt = new Map<string, Date>();
  const noteReviewed = (reviewItemId: string, at: Date) => {
    const current = firstReviewAt.get(reviewItemId);
    if (!current || at < current) firstReviewAt.set(reviewItemId, at);
  };
  const practiced = new Set<string>();
  for (const practice of source.practices) {
    if (practice.answered === 0) continue;
    practiced.add(practice.reviewItemId);
    noteReviewed(practice.reviewItemId, practice.createdAt);
  }
  const flashcardItems = new Set<string>();
  for (const review of source.flashcardReviews) {
    flashcardItems.add(review.reviewItemId);
    noteReviewed(review.reviewItemId, review.createdAt);
  }

  const items = source.reviewItems;
  const itemIds = new Set(items.map((item) => item.id));
  const reviewedDays = [...firstReviewAt.entries()]
    .filter(([id]) => itemIds.has(id))
    .map(([, at]) => dayKey(at));
  const learnedDays = items
    .filter((item) => item.status === "learned")
    .map((item) => dayKey(item.learnedAt ?? item.createdAt));
  const generatedDays = items.map((item) => dayKey(item.createdAt));
  const upTo = (days: string[], end: string) =>
    days.filter((day) => day <= end).length;

  // Topic loop: the four progress chips of the topic page.
  const roadmaps = new Map(
    source.roadmaps.map((roadmap) => [roadmap.reviewItemId, roadmap]),
  );
  let mastered = 0;
  let inProgress = 0;
  for (const item of items) {
    const roadmap = roadmaps.get(item.id);
    const studied = roadmap
      ? roadmap.watchDone ||
        roadmap.understandDone ||
        roadmap.notesDone ||
        roadmap.aloneDone ||
        hasText(
          roadmap.definitionNote,
          roadmap.exampleNote,
          roadmap.tradeOffNote,
        )
      : false;
    const argument = roadmap
      ? hasText(
          roadmap.argumentDirect,
          roadmap.argumentEvidence,
          roadmap.argumentTradeOff,
          roadmap.argumentWhenNot,
        )
      : false;
    const didPractice =
      practiced.has(item.id) || Boolean(roadmap?.practiceDone);
    const reviewed = flashcardItems.has(item.id);
    if (studied && reviewed && argument && didPractice) mastered += 1;
    else if (item.status === "active" && (argument || didPractice))
      inProgress += 1;
  }

  // Flashcards.
  const flashcardWeeks = new Map(starts.map((start) => [start, 0]));
  for (const review of source.flashcardReviews) {
    const week = weekStartKey(dayKey(review.lastReviewedAt));
    const count = flashcardWeeks.get(week);
    if (count !== undefined) flashcardWeeks.set(week, count + 1);
  }

  // Themes: best outcome per interview, first vs latest interview.
  const themeHistory = new Map<string, TopicOutcome[]>();
  for (const evaluation of source.evaluations) {
    const bestByTheme = new Map<string, TopicOutcome>();
    for (const topic of evaluation.topicOutcomes) {
      const current = bestByTheme.get(topic.theme);
      if (!current || OUTCOME_RANK[topic.outcome] > OUTCOME_RANK[current]) {
        bestByTheme.set(topic.theme, topic.outcome);
      }
    }
    for (const [theme, outcome] of bestByTheme) {
      const history = themeHistory.get(theme) ?? [];
      history.push(outcome);
      themeHistory.set(theme, history);
    }
  }
  const themes = [...themeHistory.entries()]
    .filter(([, history]) => history.length >= 2)
    .map(([theme, history]) => ({
      theme,
      interviews: history.length,
      first: history[0]!,
      latest: history.at(-1)!,
    }))
    .sort(
      (a, b) =>
        OUTCOME_RANK[b.latest] -
          OUTCOME_RANK[b.first] -
          (OUTCOME_RANK[a.latest] - OUTCOME_RANK[a.first]) ||
        b.interviews - a.interviews ||
        a.theme.localeCompare(b.theme),
    )
    .slice(0, MAX_THEMES);

  return {
    weeklyGoal: source.weeklyGoal,
    scores: {
      points,
      scoredCount: scored.length,
      trend: deriveScoreTrend(points),
      best,
      latestIsRecord,
    },
    interviews: {
      thisWeek: weeks.at(-1)?.count ?? 0,
      weeks,
      months: months.map((month) => ({
        month,
        count: monthCounts.get(month) ?? 0,
      })),
      levels: [...levels.values()].map((level) => ({
        level: level.level,
        count: level.count,
        firstAt: level.firstAt.toISOString(),
      })),
    },
    reviewItems: {
      generated: items.length,
      reviewed: reviewedDays.length,
      learned: learnedDays.length,
      weeks: starts.map((start) => ({
        start,
        generated: upTo(generatedDays, weekEnd(start)),
        reviewed: upTo(reviewedDays, weekEnd(start)),
        learned: upTo(learnedDays, weekEnd(start)),
      })),
    },
    flashcards: {
      cardsInRotation: source.flashcardReviews.length,
      weeks: starts.map((start) => ({
        start,
        count: flashcardWeeks.get(start) ?? 0,
      })),
    },
    themes,
    topics: {
      mastered,
      inProgress,
      learned: items.filter((item) => item.status === "learned").length,
    },
  };
}
