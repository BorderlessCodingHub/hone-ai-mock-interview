import { expect, test, type Page } from "@playwright/test";

import { ORIGIN, stubApi } from "./helpers/api";
import {
  dashboardBackend,
  NOW,
  TIME_ZONE,
  UNFINISHED_ID,
  type DashboardScenario,
} from "./helpers/dashboard-backend";
import { E2E_USER, signIn } from "./helpers/session";

// What a brand-new user sees where their data will later appear, against a
// stubbed API (fictional data only): each area says what will show up and
// offers one action. A user with data sees none of it.

test.use({ timezoneId: TIME_ZONE, serviceWorkers: "block" });

async function open(
  page: Page,
  path: string,
  scenario: DashboardScenario,
  locale: "en" | "pt" = "en",
) {
  await page.clock.setFixedTime(NOW);
  await signIn(page, { ...E2E_USER, interviewLocale: locale });
  await page
    .context()
    .addCookies([{ name: "hone-site-locale", value: locale, url: ORIGIN }]);
  const unhandled = await stubApi(page, dashboardBackend(scenario, locale));
  await page.goto(path);
  return unhandled;
}

test.describe("a new user", () => {
  test("is welcomed and sees a labeled preview of their progress", async ({
    page,
  }) => {
    const unhandled = await open(page, "/dashboard", "newUser");
    await expect(
      page.getByRole("heading", { level: 1, name: "Welcome, Maya Okafor." }),
    ).toBeVisible();
    await expect(page.getByText("Welcome back")).toHaveCount(0);

    const preview = page.getByTestId("dashboard-progress-preview");
    await expect(
      preview.getByRole("heading", { name: "Your progress shows up here" }),
    ).toBeVisible();
    await expect(
      preview.getByRole("link", { name: "Start your first interview" }),
    ).toHaveAttribute("href", /\/practice$/);
    // The sketch is decorative and never shows real charts.
    await expect(
      preview.getByTestId("empty-state-preview").first(),
    ).toHaveAttribute("aria-hidden", "true");
    await expect(page.getByTestId("dashboard-practice-rhythm")).toHaveCount(0);
    await expect(page.getByTestId("dashboard-study-progress")).toHaveCount(0);
    expect(unhandled).toEqual([]);
  });

  test("gets the first-visit greeting in Portuguese", async ({ page }) => {
    await open(page, "/dashboard", "newUser", "pt");
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Boas-vindas, Maya Okafor.",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Seu progresso aparece aqui" }),
    ).toBeVisible();
    await expect(page.getByText("Que bom te ver de novo")).toHaveCount(0);
  });

  test("sees where study topics will appear on the dashboard feedback tab", async ({
    page,
  }) => {
    await open(page, "/dashboard", "newUser");
    await page.getByRole("tab", { name: "Feedback" }).click();
    const panel = page.locator("#dashboard-panel-feedback");
    await expect(
      panel.getByRole("heading", { name: "Topics to study show up here" }),
    ).toBeVisible();
    await expect(
      panel.getByRole("link", { name: "Start interview" }),
    ).toHaveAttribute("href", /\/practice$/);
  });

  test("sees an empty feedback page with a way to start", async ({ page }) => {
    const unhandled = await open(page, "/feedback", "newUser");
    const empty = page.getByTestId("feedback-empty");
    await expect(
      empty.getByRole("heading", { name: "Your feedback shows up here" }),
    ).toBeVisible();
    await expect(
      empty.getByRole("link", { name: "Start interview" }),
    ).toHaveAttribute("href", /\/practice$/);
    await expect(page.getByText("Select a feedback report")).toHaveCount(0);
    expect(unhandled).toEqual([]);
  });

  test("is sent back to the interview in progress from the feedback page", async ({
    page,
  }) => {
    await open(page, "/feedback", "unfinishedOnly");
    await expect(
      page
        .getByTestId("feedback-empty")
        .getByRole("link", { name: "Continue interview" }),
    ).toHaveAttribute("href", new RegExp(`/interview/${UNFINISHED_ID}$`));
  });

  test("learns where study topics come from", async ({ page }) => {
    const unhandled = await open(page, "/study", "newUser");
    await expect(
      page.getByRole("heading", { name: "Your study topics show up here" }),
    ).toBeVisible();
    await expect(
      page.getByText("Hone creates topics from the weak points"),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Start interview" }),
    ).toHaveAttribute("href", /\/practice$/);
    expect(unhandled).toEqual([]);
  });

  test("without a resume, is asked to upload one", async ({ page }) => {
    const unhandled = await open(page, "/resumes", "noResume");
    await expect(
      page.getByRole("heading", { name: "Your resumes show up here" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Choose a file" }),
    ).toBeEnabled();
    expect(unhandled).toEqual([]);
  });
});

test.describe("a user with data", () => {
  test("sees no empty states on the dashboard", async ({ page }) => {
    await open(page, "/dashboard", "progress");
    await expect(page.getByTestId("dashboard-practice-rhythm")).toBeVisible();
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Welcome back, Maya Okafor.",
      }),
    ).toBeVisible();
    await expect(page.getByTestId("dashboard-progress-preview")).toHaveCount(0);
    await expect(page.getByTestId("empty-state-preview")).toHaveCount(0);
  });

  test("sees reports, topics and resumes instead of empty states", async ({
    page,
  }) => {
    await open(page, "/feedback", "progress");
    await expect(page.locator("#feedback-report-list")).toBeVisible();
    await expect(page.getByTestId("feedback-empty")).toHaveCount(0);

    await page.goto("/study");
    await expect(page.getByText("Cache invalidation").first()).toBeVisible();
    await expect(page.getByTestId("empty-state-preview")).toHaveCount(0);

    await page.goto("/resumes");
    await expect(page.getByText("maya-okafor-cv.pdf").first()).toBeVisible();
    await expect(page.getByText("Your resumes show up here")).toHaveCount(0);
  });
});
