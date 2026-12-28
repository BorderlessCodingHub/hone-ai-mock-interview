import type { StubHandler } from "./api";

// Fictional study topics for the roadmap spec and screenshots.

function item(
  id: string,
  topic: string,
  angle: string,
  description: string,
  priority: "high" | "medium" | "low",
  status: "active" | "learned" = "active",
) {
  return {
    id,
    sessionId: "session-maya",
    topic,
    angle,
    description,
    priority,
    status,
    learnedAt: status === "learned" ? "2026-12-20T12:00:00Z" : null,
    createdAt: "2026-12-18T12:00:00Z",
    updatedAt: "2026-12-18T12:00:00Z",
  };
}

const ITEMS = {
  en: [
    item(
      "rv-idem",
      "Idempotency",
      "Idempotency keys",
      "You said retries were safe but couldn't explain how a repeated payment request is detected.",
      "high",
    ),
    item(
      "rv-obs",
      "Observability",
      "Distributed tracing",
      "Your answer covered logs but not how to follow one request across services.",
      "medium",
    ),
  ],
  pt: [
    item(
      "rv-idem",
      "Idempotência",
      "Chaves de idempotência",
      "Você disse que retentar era seguro, mas não explicou como detectar um pagamento repetido.",
      "high",
    ),
    item(
      "rv-obs",
      "Observabilidade",
      "Tracing distribuído",
      "Sua resposta falou de logs, mas não de como seguir uma requisição entre serviços.",
      "medium",
    ),
  ],
};

export const REVIEW_SESSION_ID = "review-maya-1";

export type RoadmapCalls = {
  reviewSessions: unknown[];
  statusChanges: { id: string; body: unknown }[];
  /** Bodies of PUT /api/review-items/:id/roadmap, in order. */
  roadmapSaves?: { id: string; body: unknown }[];
  /** Bodies of POST /api/review-items/flashcards/answers, in order. */
  flashcardAnswers?: unknown[];
};

export type StoredRoadmap = {
  done: Record<string, boolean>;
  notes: Record<string, string>;
  updatedAt: string;
};

export type RoadmapBackendOptions = {
  /** Roadmaps the server already has, by item id (another device). */
  roadmaps?: Record<string, StoredRoadmap>;
  /** Answer the next N roadmap saves with this status (e.g. 500). */
  failSaves?: { status: number; count: number };
  /** No review items at all (a new user). */
  noItems?: boolean;
  /** Every card was already reviewed today; the next ones are due then. */
  flashcardsNextDueAt?: string;
};

export function studyRoadmapBackend(
  locale: "en" | "pt",
  calls: RoadmapCalls = { reviewSessions: [], statusChanges: [] },
  options: RoadmapBackendOptions = {},
): StubHandler {
  const quota = { used: 0, limit: 5, remaining: 5, retryAfterSeconds: null };
  const roadmaps: Record<string, StoredRoadmap> = { ...options.roadmaps };
  const failSaves = options.failSaves ? { ...options.failSaves } : null;
  const items = options.noItems
    ? []
    : ITEMS[locale].map((entry) => ({ ...entry }));
  const answered = new Set<string>();
  const cardFields = (id: string) => {
    const notes = roadmaps[id]?.notes ?? {};
    return [
      "auto",
      ...(["definition", "example", "trade_off"] as const).filter(
        (field) =>
          (notes[field === "trade_off" ? "tradeOff" : field] ?? "").trim() !==
          "",
      ),
    ];
  };
  return ({ method, path, searchParams, request }) => {
    if (method === "GET" && path === "/api/review-items/flashcards") {
      const all = items.flatMap((entry) =>
        cardFields(entry.id).map((field) => ({
          reviewItemId: entry.id,
          field,
          intervalDays: 0,
          dueAt: null,
        })),
      );
      const due = options.flashcardsNextDueAt
        ? []
        : all.filter(
            (card) => !answered.has(`${card.reviewItemId}:${card.field}`),
          );
      return {
        json: {
          cards: due,
          dueCount: due.length,
          totalCards: all.length,
          noteCards: all.filter((card) => card.field !== "auto").length,
          nextDueAt: options.flashcardsNextDueAt ?? null,
        },
      };
    }
    if (method === "POST" && path === "/api/review-items/flashcards/answers") {
      const body = request.postDataJSON();
      calls.flashcardAnswers?.push(body);
      answered.add(`${body.reviewItemId}:${body.field}`);
      const intervalDays = 1;
      return {
        json: {
          card: {
            reviewItemId: body.reviewItemId,
            field: body.field,
            intervalDays,
            dueAt: new Date(
              Date.now() + intervalDays * 86_400_000,
            ).toISOString(),
          },
        },
      };
    }
    const roadmap = path.match(/^\/api\/review-items\/([^/]+)\/roadmap$/);
    if (roadmap) {
      const id = decodeURIComponent(roadmap[1]);
      if (!items.some((entry) => entry.id === id)) {
        return { status: 404, json: { message: "Review item not found" } };
      }
      if (method === "GET") return { json: { roadmap: roadmaps[id] ?? null } };
      if (method === "PUT") {
        const body = request.postDataJSON();
        calls.roadmapSaves?.push({ id, body });
        if (failSaves && failSaves.count > 0) {
          failSaves.count -= 1;
          return {
            status: failSaves.status,
            json: { message: "Internal database error at pg pool" },
          };
        }
        roadmaps[id] = { ...body, updatedAt: "2026-12-28T15:00:00Z" };
        return { json: { roadmap: roadmaps[id] } };
      }
    }
    switch (`${method} ${path}`) {
      case "GET /api/users/me":
        return {
          json: { interviewLocale: locale, hasCompletedTutorial: true },
        };
      case "GET /api/session-quota":
        return { json: { practice: quota, study: quota } };
      case "GET /api/resumes":
      case "GET /api/resumes/":
        return { json: { resumes: [] } };
      case "GET /api/weak-answers":
        return { json: { weakAnswers: [] } };
      case "GET /api/review-sessions":
        return { json: { sessions: [], page: 1, limit: 20, hasMore: false } };
      case "GET /api/interview/sessions":
        return { json: { sessions: [], page: 1, limit: 20, hasMore: false } };
      case "POST /api/review-sessions":
        calls.reviewSessions.push(request.postDataJSON());
        return { json: { id: REVIEW_SESSION_ID } };
      case "GET /api/review-items": {
        const status = searchParams.get("status") ?? "active";
        return {
          json: {
            reviewItems: (status === "all"
              ? items
              : items.filter((entry) => entry.status === status)
            ).map((entry) => ({
              ...entry,
              roadmap: roadmaps[entry.id] ?? null,
            })),
          },
        };
      }
    }
    const patch = path.match(/^\/api\/review-items\/([^/]+)$/);
    if (method === "PATCH" && patch) {
      const body = request.postDataJSON();
      calls.statusChanges.push({ id: patch[1], body });
      const entry = items.find((candidate) => candidate.id === patch[1]);
      if (entry) {
        entry.status = body.status;
        entry.learnedAt = "2026-12-28T15:00:00Z";
      }
      return { json: entry ?? {} };
    }
    return undefined;
  };
}
