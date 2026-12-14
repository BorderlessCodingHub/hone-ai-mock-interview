import { devices, expect, test, type Page } from "@playwright/test";

import { stubApi, type StubHandler } from "./helpers/api";
import { E2E_USER, signIn } from "./helpers/session";

// The first-run flow on a phone: "How it works" stories, the questionnaire
// and the plan, then the dashboard tour. Stubbed API, fictional data only.

const { defaultBrowserType: _browser, ...iPhone } = devices["iPhone 13"];
test.use({ ...iPhone, serviceWorkers: "block" });

const RECORD_KEY = `hone-onboarding-v1:${E2E_USER.id}`;

function dashboardApi(hasCompletedTutorial: boolean): StubHandler {
  let interviewLocale = "en";
  return ({ method, path, request }) => {
    switch (`${method} ${path}`) {
      case "GET /api/users/me":
        return { json: { interviewLocale, hasCompletedTutorial } };
      case "PATCH /api/users/me/interview-locale":
        interviewLocale = request.postDataJSON().interviewLocale;
        return { json: { interviewLocale } };
      case "PATCH /api/users/me/tutorial":
        return { json: { hasCompletedTutorial: true } };
      case "GET /api/interview/sessions":
        return { json: { sessions: [], page: 1, limit: 50, hasMore: false } };
      case "GET /api/review-items":
        return { json: { reviewItems: [] } };
      default:
        return undefined;
    }
  };
}

async function openDashboard(
  page: Page,
  { newUser, url = "/dashboard" }: { newUser: boolean; url?: string },
) {
  await stubApi(page, dashboardApi(!newUser));
  await signIn(page, { ...E2E_USER, hasCompletedTutorial: !newUser });
  await page.goto(url);
}

test("a new user goes through the stories, the questions and the plan, then the tour", async ({
  page,
}) => {
  await openDashboard(page, { newUser: true });

  // The stories open the flow, inside the questionnaire dialog.
  const dialog = page.getByRole("region", { name: "How Hone works" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("Story 1 of 4")).toBeVisible();
  await dialog.getByRole("button", { name: "Next" }).click();
  await expect(dialog.getByText("Story 2 of 4")).toBeVisible();
  await dialog.getByRole("button", { name: "Close" }).click();

  const quiz = page.getByRole("dialog", { name: "Set up your practice" });
  await expect(
    quiz.getByRole("heading", { name: "What role are you interviewing for?" }),
  ).toBeVisible();
  const next = quiz.getByRole("button", { name: "Continue" });
  await expect(next).toBeDisabled();
  await quiz.getByRole("radio", { name: /Backend/ }).click();
  await next.click();

  await quiz.getByRole("radio", { name: /Senior/ }).click();
  await next.click();
  await quiz.getByRole("button", { name: "Go", exact: true }).click();
  await next.click();
  await quiz.getByRole("button", { name: "Skip" }).click(); // goal
  await quiz.getByRole("radio", { name: /This month/ }).click();
  await next.click();
  await quiz.getByRole("radio", { name: /Portuguese/ }).click();
  await quiz.getByRole("radio", { name: /Getting there/ }).click();
  // The language step scrolls on a phone; the plan must still open at its top.
  const scroller = quiz.locator(".overflow-y-auto");
  await scroller.evaluate((node) => node.scrollTo(0, node.scrollHeight));
  await next.click();
  await expect.poll(() => scroller.evaluate((node) => node.scrollTop)).toBe(0);

  await expect(
    quiz.getByRole("heading", { name: "You're set, Maya" }),
  ).toBeVisible();
  await expect(quiz.getByText("Senior Backend interviews")).toBeVisible();
  await expect(quiz.getByText("Three sessions a week")).toBeVisible();

  const saved = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) ?? "null"),
    RECORD_KEY,
  );
  expect(saved).toMatchObject({
    status: "completed",
    answers: {
      role: "backend",
      seniority: "senior",
      stack: ["go"],
      timing: "month",
      language: "pt",
      confidence: "medium",
    },
  });
  expect(
    await page.evaluate(() => localStorage.getItem("hone:interview-level")),
  ).toBe("senior");

  await quiz.getByRole("button", { name: "Explore the dashboard" }).click();
  await expect(quiz).toBeHidden();
  // The existing guided tour starts once the flow is closed.
  await expect(page.getByText("Welcome to Hone")).toBeVisible();
});

test("the flow does not open for someone who finished the tour", async ({
  page,
}) => {
  await openDashboard(page, { newUser: false });
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Maya Okafor",
  );
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("How to use replays the stories, then the tour", async ({ page }) => {
  await openDashboard(page, { newUser: false, url: "/dashboard?tour=1" });
  const dialog = page.getByRole("dialog", { name: "How Hone works" });
  await expect(dialog).toBeVisible();
  for (let i = 0; i < 3; i++) {
    await dialog.getByRole("button", { name: "Next" }).click();
  }
  await expect(
    dialog.getByRole("button", { name: "Redo my answers" }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Got it" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Welcome to Hone")).toBeVisible();
});

test("a story shows the Hone loader until its clip is there, then a poster if it fails", async ({
  page,
}) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/landing/videos/mobile-practice.mp4", async (route) => {
    await held;
    await route.abort();
  });
  await openDashboard(page, { newUser: true });
  const stories = page.getByRole("region", { name: "How Hone works" });
  const loader = stories.getByRole("status", { name: "Loading video" });
  await expect(loader).toBeVisible();

  release();
  await expect(loader).toBeHidden();
  await expect(
    stories.getByRole("img", { name: /practicing interview answers/ }),
  ).toBeVisible();
});

test("closing the questions saves them as skipped and shows the tour", async ({
  page,
}) => {
  await openDashboard(page, { newUser: true, url: "/dashboard" });
  await page
    .getByRole("region", { name: "How Hone works" })
    .getByRole("button", { name: "Close" })
    .click();
  await page
    .getByRole("button", { name: "Close and go to the dashboard" })
    .click();
  await expect(page.getByText("Welcome to Hone")).toBeVisible();
  const saved = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) ?? "null"),
    RECORD_KEY,
  );
  expect(saved).toMatchObject({ status: "skipped", answers: {} });
});
