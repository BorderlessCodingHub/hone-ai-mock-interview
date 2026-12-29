import { expect, test } from "@playwright/test";

import { stubApi, type SseEvent, type StubHandler } from "./helpers/api";
import { evolutionFor } from "./helpers/dashboard-backend";
import { signIn } from "./helpers/session";

// The main journey, through the UI: sign in, upload a résumé, answer one
// interview question, read the feedback and find its topic in Study. The
// backend (and the AI behind it) is a small in-memory fake; any API call it
// does not know fails the test. Fictional data only.

const RESUME_ID = "7d1c2f4e-9a3b-4c5d-8e6f-0a1b2c3d4e5f";
const SESSION_ID = "3f8e2a71-5b4c-4d9e-a1f0-6c7b8d9e0f12";
const RESUME_NAME = "maya-okafor-resume.pdf";
const NOW = "2026-12-14T12:00:00.000Z";

const OPENING_QUESTION =
  "Tell me about a project where you made a slow API noticeably faster.";
const FOLLOW_UP_QUESTION =
  "How did you measure that the latency really improved for users?";
const ANSWER =
  "I added a Redis cache in front of the search endpoint and moved the heaviest query to a background job.";
const CLOSING_FEEDBACK =
  "Thanks, Maya. You explained the caching strategy clearly; next time, back the result with numbers.";
const REVIEW_TOPIC = "Measuring performance improvements";

type Message = {
  id: string;
  role: "human" | "ai";
  content: string;
  createdAt: string;
  kind?: "answer" | "repeat" | "skip" | "end";
  turnId?: string;
};

/** What the backend would hold for Maya, changed by the calls she makes. */
function createFakeBackend(): StubHandler {
  const quota = { used: 0, limit: 5, remaining: 5, retryAfterSeconds: null };
  let resume: { id: string; name: string; status: "ready" } | null = null;
  let session: {
    id: string;
    resumeId: string;
    resumeName: string;
    level: string;
    turnCount: number;
    maxTurns: number;
    isFinished: boolean;
    hasJobDescription: boolean;
    createdAt: string;
    reviewGenerationStatus: "idle" | "ready";
    reviewGenerationError: null;
    feedback: null;
    endedEarly: boolean;
  } | null = null;
  const messages: Message[] = [];
  const reviewItems: object[] = [];

  function interviewTurn(body: {
    content?: string;
    action?: "end";
    turnId?: string;
  }): SseEvent[] {
    if (!session) throw new Error("No interview session to answer");
    const kind = body.action ?? "answer";
    messages.push({
      id: `msg-${messages.length + 1}`,
      role: "human",
      content: body.content ?? "[end]",
      createdAt: NOW,
      kind,
      turnId: body.turnId,
    });
    session.turnCount += 1;

    let reply: string;
    if (kind === "end") {
      reply = CLOSING_FEEDBACK;
      session.isFinished = true;
      session.endedEarly = true;
      // The review is generated right after the stream in this fake.
      session.reviewGenerationStatus = "ready";
      reviewItems.push({
        id: "review-1",
        sessionId: session.id,
        topic: REVIEW_TOPIC,
        angle: "metrics",
        description:
          "Quantify a performance win with before/after latency percentiles.",
        priority: "high",
        status: "active",
        learnedAt: null,
        createdAt: NOW,
        updatedAt: NOW,
      });
    } else {
      reply = session.turnCount === 1 ? OPENING_QUESTION : FOLLOW_UP_QUESTION;
    }
    messages.push({
      id: `msg-${messages.length + 1}`,
      role: "ai",
      content: reply,
      createdAt: NOW,
      turnId: body.turnId,
    });

    const [firstHalf, secondHalf] = [
      reply.slice(0, reply.length / 2),
      reply.slice(reply.length / 2),
    ];
    return [
      { event: "token", data: { content: firstHalf } },
      { event: "token", data: { content: secondHalf } },
      {
        event: "meta",
        data: {
          turnCount: session.turnCount,
          maxTurns: session.maxTurns,
          isFinished: session.isFinished,
          ...(session.isFinished
            ? { reviewGenerationStatus: "pending", endedEarly: true }
            : {}),
        },
      },
    ];
  }

  return ({ method, path, request }) => {
    const route = `${method} ${path}`;
    switch (route) {
      case "GET /api/users/me":
        return { json: { interviewLocale: "en", hasCompletedTutorial: true } };
      case "GET /api/session-quota":
        return { json: { practice: quota, study: quota } };
      case "GET /api/resumes/":
        return { json: { resumes: resume ? [resume] : [] } };
      case "POST /api/resumes/":
        // The upload is a multipart form carrying the chosen file.
        if (!request.postData()?.includes(RESUME_NAME)) return undefined;
        resume = { id: RESUME_ID, name: RESUME_NAME, status: "ready" };
        return {
          status: 201,
          json: { ...resume, status: "processing", createdAt: NOW },
        };
      case `GET /api/resumes/${RESUME_ID}`:
        return resume ? { json: { ...resume, createdAt: NOW } } : undefined;
      case "GET /api/interview/sessions":
        return {
          json: {
            sessions: session ? [session] : [],
            page: 1,
            limit: 50,
            hasMore: false,
          },
        };
      case "POST /api/interview/sessions": {
        const body = request.postDataJSON() as {
          resumeId: string;
          level: string;
          turns: number;
        };
        if (body.resumeId !== RESUME_ID) return undefined;
        session = {
          id: SESSION_ID,
          resumeId: body.resumeId,
          resumeName: RESUME_NAME,
          level: body.level,
          turnCount: 0,
          // The backend counts the automatic ready message as a turn.
          maxTurns: body.turns + 1,
          isFinished: false,
          hasJobDescription: false,
          createdAt: NOW,
          reviewGenerationStatus: "idle",
          reviewGenerationError: null,
          feedback: null,
          endedEarly: false,
        };
        return { status: 201, json: { id: SESSION_ID } };
      }
      case `GET /api/interview/sessions/${SESSION_ID}`:
        return session ? { json: session } : undefined;
      case `GET /api/interview/sessions/${SESSION_ID}/messages`:
        return { json: { messages, hasMore: false } };
      case `POST /api/interview/sessions/${SESSION_ID}/stream`:
        return { sse: interviewTurn(request.postDataJSON()) };
      case "GET /api/review-items":
        return { json: { reviewItems } };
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
      case "GET /api/weak-answers":
        return { json: { weakAnswers: [] } };
      case "GET /api/dashboard/evolution":
        return { json: evolutionFor("newUser") };
      case "GET /api/review-sessions":
        return { json: { sessions: [], page: 1, limit: 20, hasMore: false } };
      default:
        return undefined;
    }
  };
}

test.describe("smoke", () => {
  // Route stubs do not see requests a service worker makes.
  test.use({ serviceWorkers: "block" });

  test("sign in, upload a résumé, practice, read feedback and study", async ({
    page,
  }) => {
    const unhandled = await stubApi(page, createFakeBackend());
    const nav = page.getByRole("navigation", { name: "App navigation" });

    await test.step("the sign-in page renders", async () => {
      await page.goto("/login");
      await expect(
        page.getByRole("heading", { name: "Sign in", level: 1 }),
      ).toBeVisible();
      await expect(page.getByLabel("Email")).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Sign in with Borderless" }),
      ).toBeVisible();
    });

    await test.step("signed in, the dashboard greets Maya", async () => {
      await signIn(page);
      await page.goto("/dashboard");
      await expect(page.getByRole("heading", { level: 1 })).toContainText(
        "Maya Okafor",
      );
    });

    await test.step("upload a résumé", async () => {
      await nav.getByRole("link", { name: "Resumes" }).click();
      await expect(page.getByText("Your resumes show up here")).toBeVisible();

      await page.locator('input[type="file"]').setInputFiles({
        name: RESUME_NAME,
        mimeType: "application/pdf",
        buffer: Buffer.from("%PDF-1.4\n%fake resume for e2e\n%%EOF\n"),
      });
      await page.getByRole("button", { name: "Upload resume" }).click();

      const list = page.getByRole("list").filter({ hasText: RESUME_NAME });
      await expect(list.getByText("Ready")).toBeVisible();
      await expect(list.getByRole("button", { name: "Active" })).toBeVisible();
    });

    await test.step("answer one interview question", async () => {
      await nav.getByRole("link", { name: "Practice" }).click();
      await expect(page.getByLabel("Active CV")).toHaveValue(RESUME_ID);
      await page.getByRole("button", { name: "Start New Practice" }).click();

      // The interview starts on its own with the opening question.
      await expect(page).toHaveURL(`/practice?sessionId=${SESSION_ID}`);
      await expect(page.getByText(OPENING_QUESTION).first()).toBeVisible();

      await page.getByPlaceholder("Type your answer…").fill(ANSWER);
      await page.getByRole("button", { name: "Send" }).click();
      await expect(page.getByText(ANSWER).first()).toBeVisible();
      await expect(page.getByText(FOLLOW_UP_QUESTION).first()).toBeVisible();
    });

    await test.step("end the interview and get feedback", async () => {
      await page.getByRole("button", { name: "End the interview now" }).click();
      await page
        .getByRole("alertdialog")
        .getByRole("button", { name: "End interview" })
        .click();
      await expect(page.getByText(CLOSING_FEEDBACK).first()).toBeVisible();

      await nav.getByRole("link", { name: "Feedback" }).click();
      await expect(page.getByText(CLOSING_FEEDBACK)).toBeVisible();
      await expect(page.getByText(REVIEW_TOPIC).first()).toBeVisible();
    });

    await test.step("the feedback topic is in Study", async () => {
      await nav.getByRole("link", { name: "Study" }).click();
      await expect(page).toHaveURL("/study");
      await expect(page.getByText(REVIEW_TOPIC).first()).toBeVisible();
    });

    expect(unhandled, "API calls without a stub").toEqual([]);
  });
});
