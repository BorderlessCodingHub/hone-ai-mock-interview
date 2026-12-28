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
  | "nothingPending";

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
  const quota = { used: 1, limit: 5, remaining: 4, retryAfterSeconds: null };
  return ({ method, path, searchParams }) => {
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
      case "GET /api/review-items/flashcards":
        return {
          json: {
            cards: [],
            dueCount: 0,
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
