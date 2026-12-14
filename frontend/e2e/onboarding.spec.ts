import { devices, expect, test, type Page } from "@playwright/test";

import { stubApi, type StubHandler } from "./helpers/api";
import { E2E_USER, signIn } from "./helpers/session";

// The first-run flow on a phone: "How it works" stories, the questionnaire
// and the plan, then the dashboard tour (also stories). How to use opens
// only the tour; Profile replays only the stories. Stubbed API, fictional
// data only.

const { defaultBrowserType: _browser, ...iPhone } = devices["iPhone 13"];
test.use({ ...iPhone, serviceWorkers: "block" });

const RECORD_KEY = `hone-onboarding-v1:${E2E_USER.id}`;

/** What the tour sent to the API (marking the tutorial as done). */
type TourCalls = { tutorialCompleted: number };

function dashboardApi(
  hasCompletedTutorial: boolean,
  calls: TourCalls,
): StubHandler {
  let interviewLocale = "en";
  return ({ method, path, request }) => {
    switch (`${method} ${path}`) {
      case "GET /api/users/me":
        return { json: { interviewLocale, hasCompletedTutorial } };
      case "PATCH /api/users/me/interview-locale":
        interviewLocale = request.postDataJSON().interviewLocale;
        return { json: { interviewLocale } };
      case "PATCH /api/users/me/tutorial":
        calls.tutorialCompleted += 1;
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
): Promise<TourCalls> {
  const calls: TourCalls = { tutorialCompleted: 0 };
  await stubApi(page, dashboardApi(!newUser, calls));
  await signIn(page, { ...E2E_USER, hasCompletedTutorial: !newUser });
  await page.goto(url);
  return calls;
}

/** The dashboard tour, played as stories once the first-run flow is closed. */
function tourStories(page: Page, label = "Hone tour") {
  return page.getByRole("dialog", { name: label });
}

/** The clip a story is playing, from public/onboarding. */
function storyClip(page: Page, name: RegExp, label?: string) {
  return tourStories(page, label).getByLabel(name);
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
  // No resume yet: the plan's first step and button are the upload.
  await expect(quiz.getByText("First step")).toBeVisible();
  await expect(
    quiz.getByRole("button", { name: "Upload my resume to start" }),
  ).toBeVisible();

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
  // The tour stories start once the flow is closed.
  const tour = tourStories(page);
  await expect(
    tour.getByRole("heading", { name: "Welcome to Hone" }),
  ).toBeVisible();
  await expect(tour.getByText("Story 1 of 8")).toBeVisible();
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

test("How to use opens the tour at its first step, without the stories", async ({
  page,
}) => {
  await openDashboard(page, { newUser: false, url: "/dashboard?tour=1" });
  const tour = tourStories(page);
  await expect(
    tour.getByRole("heading", { name: "Welcome to Hone" }),
  ).toBeVisible();
  await expect(tour.getByText("Story 1 of 8")).toBeVisible();
  await expect(
    page.getByRole("region", { name: "How Hone works" }),
  ).toHaveCount(0);
});

test("Profile replays only the How it works stories", async ({ page }) => {
  await openDashboard(page, { newUser: false, url: "/dashboard?stories=1" });
  const dialog = page.getByRole("dialog", { name: "How Hone works" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("Story 1 of 4")).toBeVisible();
  for (let i = 0; i < 3; i++) {
    await dialog.getByRole("button", { name: "Next" }).click();
  }
  await expect(
    dialog.getByRole("button", { name: "Redo my answers" }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Got it" }).click();
  await expect(dialog).toBeHidden();
  await expect(tourStories(page)).toHaveCount(0);
});

test("the tour plays the clips recorded in the app language", async ({
  page,
  baseURL,
}) => {
  await page
    .context()
    .addCookies([{ name: "hone-site-locale", value: "pt", url: baseURL }]);
  await openDashboard(page, { newUser: false, url: "/dashboard?tour=1" });
  const tour = tourStories(page, "Tour do Hone");
  await expect(tour.getByText("Passo 1 de 8")).toBeVisible();
  await expect(
    storyClip(page, /^O painel do Hone/, "Tour do Hone"),
  ).toHaveAttribute("src", /\/onboarding\/tour-dashboard\.pt\.mp4$/);
  await tour.getByRole("button", { name: "Próximo" }).click();
  await expect(
    tour.getByRole("heading", { name: "Primeiro, envie seu currículo" }),
  ).toBeVisible();
  await expect(
    storyClip(page, /^Escolhendo um PDF/, "Tour do Hone"),
  ).toHaveAttribute("src", /\/onboarding\/tour-resume\.pt\.mp4$/);
});

test("the tour keeps the English clips in English", async ({ page }) => {
  await openDashboard(page, { newUser: false, url: "/dashboard?tour=1" });
  await expect(storyClip(page, /^The Hone dashboard/)).toHaveAttribute(
    "src",
    /\/onboarding\/tour-dashboard\.mp4$/,
  );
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
  const calls = await openDashboard(page, { newUser: true, url: "/dashboard" });
  await page
    .getByRole("region", { name: "How Hone works" })
    .getByRole("button", { name: "Close" })
    .click();
  await page
    .getByRole("button", { name: "Close and go to the dashboard" })
    .click();
  const tour = tourStories(page);
  await expect(
    tour.getByRole("heading", { name: "Welcome to Hone" }),
  ).toBeVisible();
  // Closing the tour still records it as done.
  await tour.getByRole("button", { name: "Close" }).click();
  await expect(tour).toBeHidden();
  await expect.poll(() => calls.tutorialCompleted).toBe(1);
  const saved = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) ?? "null"),
    RECORD_KEY,
  );
  expect(saved).toMatchObject({ status: "skipped", answers: {} });
});

test("the tour stories walk the app and end on the dashboard", async ({
  page,
}) => {
  await page.addInitScript((key) => {
    localStorage.setItem(
      key,
      JSON.stringify({
        status: "skipped",
        answers: {},
        updatedAt: "2026-12-14T12:00:00.000Z",
      }),
    );
  }, RECORD_KEY);
  const calls = await openDashboard(page, { newUser: true });
  const tour = tourStories(page);
  const steps = [
    "Welcome to Hone",
    "First, upload your resume",
    "Then, start a mock interview",
    "Track your progress",
    "Your study backlog",
    "Session history",
    "Navigation",
  ];
  for (const [i, title] of steps.entries()) {
    await expect(tour.getByRole("heading", { name: title })).toBeVisible();
    await expect(tour.getByText(`Story ${i + 1} of 8`)).toBeVisible();
    await tour.getByRole("button", { name: "Next" }).click();
  }
  await expect(
    tour.getByRole("heading", { name: "You're all set" }),
  ).toBeVisible();
  expect(calls.tutorialCompleted).toBe(0);
  await tour.getByRole("button", { name: "Go to my dashboard" }).click();
  await expect(tour).toBeHidden();
  await expect.poll(() => calls.tutorialCompleted).toBe(1);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Maya Okafor",
  );
});
