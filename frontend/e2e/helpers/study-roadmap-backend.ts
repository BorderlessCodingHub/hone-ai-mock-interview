import type { StubHandler } from "./api";

// Fictional study topics for the roadmap spec and screenshots.

function item(
  id: string,
  topic: string,
  angle: string,
  description: string,
  priority: "high" | "medium" | "low",
  theme: string,
  status: "active" | "learned" = "active",
) {
  return {
    id,
    sessionId: "session-maya",
    topic,
    angle,
    theme,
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
      "Idempotency keys",
      "detecting a repeated payment request",
      "You said retries were safe but couldn't explain how a repeated payment request is detected.",
      "high",
      "api-design",
    ),
    item(
      "rv-obs",
      "Distributed tracing",
      "following one request across services",
      "Your answer covered logs but not how to follow one request across services.",
      "medium",
      "observability",
    ),
  ],
  pt: [
    item(
      "rv-idem",
      "Chaves de idempotência",
      "como detectar um pagamento repetido",
      "Você disse que retentar era seguro, mas não explicou como detectar um pagamento repetido.",
      "high",
      "api-design",
    ),
    item(
      "rv-obs",
      "Tracing distribuído",
      "como seguir uma requisição entre serviços",
      "Sua resposta falou de logs, mas não de como seguir uma requisição entre serviços.",
      "medium",
      "observability",
    ),
  ],
};

/** The interview answers the topics came from (topic loop), by locale. */
export const WEAK_ANSWERS = {
  en: {
    "rv-idem": {
      id: "wa-idem",
      question:
        "If a client retries a payment request after a timeout, how do you make sure the customer is charged only once?",
      userAnswer:
        "I would check in the database if the payment already exists before charging again.",
      evaluation: "incomplete",
      feedback:
        "Explain idempotency keys: who generates the key, where it is stored and what the server returns on a repeat.",
      topic: "payments",
      strongerAnswer: [
        "Start by saying each request carries an idempotency key the server stores with the result.",
        "Bring an example from your checkout API work, like the retry after a gateway timeout.",
        "Name the trade-off: keys cost storage and need an expiry.",
        "Go one level deeper into what happens when two retries arrive at the same time.",
      ],
    },
  },
  pt: {
    "rv-idem": {
      id: "wa-idem",
      question:
        "Se um cliente repete uma requisição de pagamento depois de um timeout, como você garante que ele seja cobrado uma vez só?",
      userAnswer:
        "Eu verificaria no banco se o pagamento já existe antes de cobrar de novo.",
      evaluation: "incomplete",
      feedback:
        "Explique chaves de idempotência: quem gera a chave, onde ela fica e o que o servidor devolve numa repetição.",
      topic: "pagamentos",
      strongerAnswer: [
        "Comece dizendo que cada requisição leva uma chave de idempotência que o servidor guarda com o resultado.",
        "Traga um exemplo do seu trabalho na API de checkout, como a retentativa depois de um timeout do gateway.",
        "Cite o trade-off: as chaves ocupam espaço e precisam expirar.",
        "Aprofunde no que acontece quando duas retentativas chegam ao mesmo tempo.",
      ],
    },
  },
} as const;

export type TopicPracticeStub = {
  reviewSessionId: string;
  sessionStatus: "in_progress" | "pending_review" | "completed";
  skipped: boolean;
  turns: { question: string; answer: string }[];
  wentWell: string[];
  workOn: string[];
  suggestedStatus: "active" | "learned" | null;
  createdAt: string;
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
  argument?: Record<string, string>;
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
  /** Link "rv-idem" to its interview answer (with a stronger answer). */
  linked?: boolean;
  /** The latest practice of each topic (GET /api/review-items/:id/loop). */
  practices?: Record<string, TopicPracticeStub>;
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
  const weakAnswers: Record<string, unknown> = options.linked
    ? WEAK_ANSWERS[locale]
    : {};
  const cardFields = (id: string) => {
    const notes = roadmaps[id]?.notes ?? {};
    const argument = roadmaps[id]?.argument ?? {};
    return [
      ...(Object.values(argument).some((value) => value.trim() !== "")
        ? ["argument"]
        : []),
      ...(weakAnswers[id] ? ["question"] : []),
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
          noteCards: all.filter(
            (card) => card.field !== "auto" && card.field !== "question",
          ).length,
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
    const loop = path.match(/^\/api\/review-items\/([^/]+)\/loop$/);
    if (method === "GET" && loop) {
      const id = decodeURIComponent(loop[1]);
      return {
        json: {
          practice: options.practices?.[id] ?? null,
          flashcardsReviewed: [...answered].some((key) =>
            key.startsWith(`${id}:`),
          ),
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
              weakAnswer: weakAnswers[entry.id] ?? null,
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
