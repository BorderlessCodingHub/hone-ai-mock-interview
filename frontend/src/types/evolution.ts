import type { InterviewLevel, ScoreBand, TopicOutcome } from "./interview";

export type EvolutionScorePoint = {
  sessionId: string;
  createdAt: string;
  level: InterviewLevel;
  score: number;
  band: ScoreBand;
};

export type EvolutionScoreTrend = {
  /** The level compared, or null when the points mix levels. */
  level: InterviewLevel | null;
  first: number;
  latest: number;
  count: number;
  average: number;
};

export type EvolutionWeekCount = { start: string; count: number };

export type EvolutionThemeProgress = {
  theme: string;
  interviews: number;
  first: TopicOutcome;
  latest: TopicOutcome;
};

/** GET /api/dashboard/evolution: the "Your evolution" section. */
export type DashboardEvolution = {
  weeklyGoal: number | null;
  scores: {
    /** Oldest first. */
    points: EvolutionScorePoint[];
    scoredCount: number;
    trend: EvolutionScoreTrend | null;
    best: number | null;
    latestIsRecord: boolean;
  };
  interviews: {
    thisWeek: number;
    weeks: EvolutionWeekCount[];
    months: { month: string; count: number }[];
    levels: { level: InterviewLevel; count: number; firstAt: string }[];
  };
  reviewItems: {
    generated: number;
    reviewed: number;
    learned: number;
    weeks: {
      start: string;
      generated: number;
      reviewed: number;
      learned: number;
    }[];
  };
  flashcards: { cardsInRotation: number; weeks: EvolutionWeekCount[] };
  themes: EvolutionThemeProgress[];
  topics: { mastered: number; inProgress: number; learned: number };
};

export const MIN_WEEKLY_GOAL = 1;
export const MAX_WEEKLY_GOAL = 14;
