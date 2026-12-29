import type { StubHandler } from "./api";
import { evolutionFor } from "./dashboard-backend";

// A read-only backend for Maya with a few finished interviews, study topics
// and one interview in progress: enough content for every app page to
// scroll on a phone. Fictional data only.

export const RESUME_ID = "7d1c2f4e-9a3b-4c5d-8e6f-0a1b2c3d4e5f";
export const LIVE_SESSION_ID = "3f8e2a71-5b4c-4d9e-a1f0-6c7b8d9e0f12";
const NOW = "2026-12-14T12:00:00.000Z";

const RESUME_NAME = "maya-okafor-resume.pdf";

export const LIVE_QUESTION =
  "Tell me about a project where you made a slow API noticeably faster.";

const TOPICS = [
  ["Measuring performance improvements", "metrics", "high"],
  ["Caching strategies", "trade-offs", "high"],
  ["Database indexing", "fundamentals", "medium"],
  ["Designing idempotent APIs", "design", "medium"],
  ["Incident communication", "behavioral", "low"],
  ["Code review habits", "collaboration", "low"],
] as const;

function finishedSession(index: number) {
  const day = String(13 - index).padStart(2, "0");
  return {
    id: `0000000${index}-aaaa-4bbb-8ccc-${String(index).padStart(12, "0")}`,
    resumeId: RESUME_ID,
    resumeName: RESUME_NAME,
    level: (["mid", "senior", "entry"] as const)[index % 3],
    turnCount: 6,
    maxTurns: 6,
    isFinished: true,
    hasJobDescription: index % 2 === 0,
    createdAt: `2026-12-${day}T15:30:00.000Z`,
    reviewGenerationStatus: "ready",
    reviewGenerationError: null,
    feedback: null,
    endedEarly: false,
  };
}

const liveSession = {
  ...finishedSession(0),
  id: LIVE_SESSION_ID,
  level: "mid",
  turnCount: 1,
  maxTurns: 6,
  isFinished: false,
  reviewGenerationStatus: "idle",
  createdAt: NOW,
};

const sessions = [liveSession, ...[1, 2, 3, 4, 5, 6].map(finishedSession)];

const reviewItems = TOPICS.map(([topic, angle, priority], index) => ({
  id: `review-${index + 1}`,
  sessionId: sessions[(index % 6) + 1].id,
  topic,
  angle,
  description: `Practice explaining ${topic.toLowerCase()} with a concrete example and the numbers behind it.`,
  priority,
  status: "active",
  learnedAt: null,
  createdAt: NOW,
  updatedAt: NOW,
}));

const weakAnswers = TOPICS.slice(0, 3).map(([topic, , priority], index) => ({
  id: `weak-${index + 1}`,
  sessionId: sessions[index + 1].id,
  question: `How would you approach ${topic.toLowerCase()} on a busy service?`,
  userAnswer: "I would look at the slowest endpoints first and add a cache.",
  evaluation: "incomplete",
  feedback: "Name how you would measure the result before and after.",
  topic,
  priority,
  createdAt: NOW,
}));

const liveMessages = [
  {
    id: "msg-1",
    role: "ai",
    content: LIVE_QUESTION,
    createdAt: NOW,
  },
];

export function createMayaBackend(locale: "en" | "pt" = "en"): StubHandler {
  const quota = { used: 1, limit: 5, remaining: 4, retryAfterSeconds: null };
  return ({ method, path }) => {
    const route = `${method} ${path}`;
    switch (route) {
      case "GET /api/users/me":
        return {
          json: { interviewLocale: locale, hasCompletedTutorial: true },
        };
      case "PATCH /api/users/me":
        return { json: { interviewLocale: locale } };
      case "GET /api/session-quota":
        return { json: { practice: quota, study: quota } };
      case "GET /api/resumes/":
      case "GET /api/resumes":
        return {
          json: {
            resumes: [
              {
                id: RESUME_ID,
                name: RESUME_NAME,
                status: "ready",
                createdAt: NOW,
              },
            ],
          },
        };
      case `GET /api/resumes/${RESUME_ID}`:
        return {
          json: {
            id: RESUME_ID,
            name: RESUME_NAME,
            status: "ready",
            createdAt: NOW,
          },
        };
      case "GET /api/interview/sessions":
        return { json: { sessions, page: 1, limit: 50, hasMore: false } };
      case `GET /api/interview/sessions/${LIVE_SESSION_ID}`:
        return { json: liveSession };
      case `GET /api/interview/sessions/${LIVE_SESSION_ID}/messages`:
        return { json: { messages: liveMessages, hasMore: false } };
      case "GET /api/review-items":
        return { json: { reviewItems } };
      case "GET /api/weak-answers":
        return { json: { weakAnswers } };
      case "GET /api/review-sessions":
        return { json: { sessions: [], page: 1, limit: 20, hasMore: false } };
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
      case "GET /api/dashboard/evolution":
        return { json: evolutionFor("newUser") };
      default:
        if (method === "GET" && path.startsWith("/api/interview/sessions/")) {
          const session = sessions.find((s) => path.includes(s.id));
          if (session && path.endsWith("/messages")) {
            return { json: { messages: liveMessages, hasMore: false } };
          }
          if (session) return { json: session };
        }
        return undefined;
    }
  };
}
