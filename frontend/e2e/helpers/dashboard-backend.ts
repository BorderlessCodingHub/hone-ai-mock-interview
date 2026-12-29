import type { StubHandler } from "./api";

// Fictional dashboard data for the next-step and progress specs. Dates sit
// around NOW so the weekly chart and the streak have something to show.

/** Monday, Dec 28 2026, 3 PM in São Paulo. */
export const NOW = new Date("2026-12-28T18:00:00Z");
export const TIME_ZONE = "America/Sao_Paulo";

const RESUME_ID = "resume-maya";

type Session = {
  id: string;
  isFinished: boolean;
  createdAt: string;
  turnCount?: number;
  level?: "entry" | "mid" | "senior";
};

function session({ id, isFinished, createdAt, turnCount, level }: Session) {
  return {
    id,
    resumeId: RESUME_ID,
    resumeName: "maya-okafor-cv.pdf",
    level: level ?? "mid",
    turnCount: turnCount ?? 7,
    maxTurns: 7,
    isFinished,
    hasJobDescription: false,
    createdAt,
    reviewGenerationStatus: isFinished ? "ready" : "idle",
    reviewGenerationError: null,
  };
}

const FINISHED = [
  "2026-12-28T13:00:00Z",
  "2026-12-27T15:00:00Z",
  "2026-12-26T21:00:00Z",
  "2026-12-23T12:00:00Z",
  "2026-12-16T12:00:00Z",
  "2026-12-15T12:00:00Z",
  "2026-12-10T12:00:00Z",
  "2026-11-25T12:00:00Z",
].map((createdAt, index) =>
  session({
    id: `done-${index}`,
    isFinished: true,
    createdAt,
    level: index % 3 === 0 ? "senior" : "mid",
  }),
);

export const UNFINISHED_ID = "open-1";
const UNFINISHED = session({
  id: UNFINISHED_ID,
  isFinished: false,
  createdAt: "2026-12-28T16:00:00Z",
  turnCount: 3,
});

function item(
  id: string,
  topic: string,
  angle: string,
  priority: "high" | "medium" | "low",
  learnedAt: string | null = null,
) {
  return {
    id,
    sessionId: "done-0",
    topic,
    angle,
    description: `Revisit ${topic.toLowerCase()} with a concrete example from your work.`,
    priority,
    status: learnedAt ? "learned" : "active",
    learnedAt,
    createdAt: "2026-12-10T12:30:00Z",
    updatedAt: learnedAt ?? "2026-12-10T12:30:00Z",
  };
}

const REVIEW_ITEMS = [
  item("rv-1", "System design", "Cache invalidation", "high"),
  item("rv-2", "Behavioral", "Handling conflict", "medium"),
  item("rv-3", "SQL", "Window functions", "medium"),
  item("rv-4", "Testing", "Contract tests", "low"),
  item("rv-5", "APIs", "Idempotency keys", "high", "2026-12-20T12:00:00Z"),
  item("rv-6", "Observability", "Tracing", "medium", "2026-12-12T12:00:00Z"),
  item("rv-7", "Behavioral", "Ownership", "low", "2026-11-18T12:00:00Z"),
];

export type DashboardScenario =
  | "noResume"
  | "newUser"
  | "unfinishedOnly"
  | "twoFinished"
  | "progress"
  | "unfinished"
  | "nothingPending"
  | "evolution";

function data(scenario: DashboardScenario) {
  const readyResume = [
    {
      id: RESUME_ID,
      name: "maya-okafor-cv.pdf",
      status: "ready",
      createdAt: "2026-11-20T12:00:00Z",
    },
  ];
  switch (scenario) {
    case "noResume":
      return { resumes: [], sessions: [], items: [] };
    case "newUser":
      return { resumes: readyResume, sessions: [], items: [] };
    case "unfinishedOnly":
      return { resumes: readyResume, sessions: [UNFINISHED], items: [] };
    case "twoFinished":
      return {
        resumes: readyResume,
        sessions: FINISHED.slice(0, 2),
        items: REVIEW_ITEMS.filter((entry) => entry.priority !== "high"),
      };
    case "progress":
      return { resumes: readyResume, sessions: FINISHED, items: REVIEW_ITEMS };
    case "unfinished":
      return {
        resumes: readyResume,
        sessions: [UNFINISHED, ...FINISHED],
        items: REVIEW_ITEMS,
      };
    case "evolution":
      return {
        resumes: readyResume,
        sessions: [
          { ...FINISHED[0]!, evaluation: EVALUATION },
          ...FINISHED.slice(1),
        ],
        items: REVIEW_ITEMS.filter((entry) => entry.priority !== "high"),
      };
    case "nothingPending":
      return {
        resumes: readyResume,
        sessions: FINISHED,
        items: REVIEW_ITEMS.filter((entry) => entry.priority !== "high"),
      };
  }
}

/**
 * The API calls the dashboard makes, for one scenario. Also answers the
 * feedback, study and résumé pages, which read the same lists.
 */
export function dashboardBackend(
  scenario: DashboardScenario,
  locale: "en" | "pt" = "en",
): StubHandler {
  const { resumes, sessions, items } = data(scenario);
  const evolution = evolutionFor(scenario);
  let weeklyGoal = evolution.weeklyGoal;
  const dueCount = scenario === "evolution" ? 6 : 0;
  const quota = { used: 1, limit: 5, remaining: 4, retryAfterSeconds: null };
  return ({ method, path, searchParams, request }) => {
    if (
      method === "GET" &&
      /^\/api\/interview\/sessions\/[^/]+\/messages$/.test(path)
    ) {
      return { json: { messages: [], hasMore: false } };
    }
    switch (`${method} ${path}`) {
      case "GET /api/weak-answers":
        return { json: { weakAnswers: [] } };
      case "GET /api/review-sessions":
        return { json: { sessions: [], page: 1, limit: 20, hasMore: false } };
      case "GET /api/users/me":
        return {
          json: { interviewLocale: locale, hasCompletedTutorial: true },
        };
      case "GET /api/session-quota":
        return { json: { practice: quota, study: quota } };
      case "GET /api/resumes":
      case "GET /api/resumes/":
        return { json: { resumes } };
      case "GET /api/interview/sessions":
        return { json: { sessions, page: 1, limit: 20, hasMore: false } };
      case "GET /api/review-items": {
        const status = searchParams.get("status") ?? "active";
        return {
          json: {
            reviewItems:
              status === "all"
                ? items
                : items.filter((entry) => entry.status === status),
          },
        };
      }
      case "GET /api/dashboard/evolution":
        return { json: { ...evolution, weeklyGoal } };
      case "PATCH /api/users/me/weekly-goal": {
        const body = request.postDataJSON() as { weeklyGoal: number | null };
        weeklyGoal = body.weeklyGoal;
        return { json: { weeklyGoal } };
      }
      case "GET /api/review-items/flashcards":
        return {
          json: {
            cards: [],
            dueCount,
            totalCards: 0,
            noteCards: 0,
            nextDueAt: null,
          },
        };
      default:
        return undefined;
    }
  };
}

const WEEKS = [
  "2026-11-09",
  "2026-11-16",
  "2026-11-23",
  "2026-11-30",
  "2026-12-07",
  "2026-12-14",
  "2026-12-21",
  "2026-12-28",
];

function rubric(score: number) {
  const criterion = { score, evidence: "Named the trade-off of a cache." };
  return {
    answersTheQuestion: criterion,
    evidenceAndImpact: criterion,
    tradeOffs: criterion,
    technicalDepth: criterion,
    structureAndClarity: criterion,
  };
}

/** The structured evaluation of the latest interview (score 71, +9). */
export const EVALUATION = {
  score: 71,
  band: "good",
  strongest: "tradeOffs",
  unscoredReason: null,
  delta: 9,
  level: "mid",
  rubric: rubric(4),
  questionsAnswered: 6,
  questionsSkipped: 0,
  endedEarly: false,
  topics: [
    { theme: "caching", topic: "Cache invalidation", outcome: "covered" },
  ],
  createdAt: "2026-12-28T13:30:00Z",
};

const SCORES: [string, "entry" | "mid", number][] = [
  ["2026-11-25T12:00:00Z", "mid", 48],
  ["2026-12-10T12:00:00Z", "mid", 55],
  ["2026-12-16T12:00:00Z", "mid", 62],
  ["2026-12-23T12:00:00Z", "mid", 58],
  ["2026-12-28T13:00:00Z", "mid", 71],
];

const band = (score: number) =>
  score >= 75 ? "ready" : score >= 50 ? "good" : "developing";

function emptyEvolution() {
  return {
    weeklyGoal: null as number | null,
    scores: {
      points: [] as unknown[],
      scoredCount: 0,
      trend: null as unknown,
      best: null as number | null,
      latestIsRecord: false,
    },
    interviews: {
      thisWeek: 0,
      weeks: WEEKS.map((start) => ({ start, count: 0 })),
      months: [
        "2026-07",
        "2026-08",
        "2026-09",
        "2026-10",
        "2026-11",
        "2026-12",
      ].map((month) => ({ month, count: 0 })),
      levels: [] as unknown[],
    },
    reviewItems: {
      generated: 0,
      reviewed: 0,
      learned: 0,
      weeks: WEEKS.map((start) => ({
        start,
        generated: 0,
        reviewed: 0,
        learned: 0,
      })),
    },
    flashcards: {
      cardsInRotation: 0,
      weeks: WEEKS.map((start) => ({ start, count: 0 })),
    },
    themes: [] as unknown[],
    topics: { mastered: 0, inProgress: 0, learned: 0 },
  };
}

/** GET /api/dashboard/evolution for a scenario (fictional numbers). */
export function evolutionFor(scenario: DashboardScenario) {
  const evolution = emptyEvolution();
  if (scenario === "progress" || scenario === "twoFinished") {
    // One scored interview: the score line is still an empty state.
    evolution.scores = {
      points: [
        {
          sessionId: "done-0",
          createdAt: "2026-12-28T13:00:00Z",
          level: "mid",
          score: 62,
          band: "good",
        },
      ],
      scoredCount: 1,
      trend: null,
      best: 62,
      latestIsRecord: false,
    };
    evolution.interviews.thisWeek = 1;
    evolution.interviews.months[4]!.count = 1;
    evolution.interviews.months[5]!.count = 7;
    evolution.interviews.levels = [
      { level: "mid", count: 5, firstAt: "2026-11-25T12:00:00Z" },
      { level: "senior", count: 3, firstAt: "2026-12-10T12:00:00Z" },
    ];
    evolution.topics = { mastered: 0, inProgress: 2, learned: 3 };
    return evolution;
  }
  if (scenario !== "evolution") return evolution;

  const generated = [6, 9, 12, 16, 20, 24, 27, 30];
  const reviewed = [1, 3, 5, 8, 10, 13, 16, 18];
  const learned = [0, 1, 2, 4, 6, 8, 10, 12];
  return {
    weeklyGoal: 3 as number | null,
    scores: {
      points: SCORES.map(([createdAt, level, score], index) => ({
        sessionId: `done-${SCORES.length - 1 - index}`,
        createdAt,
        level,
        score,
        band: band(score),
      })),
      scoredCount: SCORES.length,
      trend: { level: "mid", first: 48, latest: 71, count: 5, average: 59 },
      best: 71,
      latestIsRecord: true,
    },
    interviews: {
      thisWeek: 2,
      weeks: WEEKS.map((start, index) => ({
        start,
        count: [0, 1, 1, 0, 1, 2, 3, 2][index]!,
      })),
      months: [
        { month: "2026-07", count: 0 },
        { month: "2026-08", count: 1 },
        { month: "2026-09", count: 2 },
        { month: "2026-10", count: 2 },
        { month: "2026-11", count: 3 },
        { month: "2026-12", count: 7 },
      ],
      levels: [
        { level: "entry", count: 4, firstAt: "2026-08-12T12:00:00Z" },
        { level: "mid", count: 11, firstAt: "2026-10-02T12:00:00Z" },
      ],
    },
    reviewItems: {
      generated: 30,
      reviewed: 18,
      learned: 12,
      weeks: WEEKS.map((start, index) => ({
        start,
        generated: generated[index]!,
        reviewed: reviewed[index]!,
        learned: learned[index]!,
      })),
    },
    flashcards: {
      cardsInRotation: 24,
      weeks: WEEKS.map((start, index) => ({
        start,
        count: [0, 0, 4, 6, 3, 9, 12, 7][index]!,
      })),
    },
    themes: [
      { theme: "caching", interviews: 4, first: "missed", latest: "covered" },
      {
        theme: "system-design",
        interviews: 3,
        first: "partial",
        latest: "covered",
      },
      {
        theme: "databases-performance",
        interviews: 2,
        first: "missed",
        latest: "partial",
      },
      { theme: "testing", interviews: 3, first: "covered", latest: "covered" },
    ],
    topics: { mastered: 10, inProgress: 3, learned: 12 },
  };
}
