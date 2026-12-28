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

// The dashboard's next step and progress cards against a stubbed API
// (fictional data only), with the clock and time zone pinned.

test.use({ timezoneId: TIME_ZONE, serviceWorkers: "block" });

async function openDashboard(
  page: Page,
  scenario: DashboardScenario,
  locale: "en" | "pt" = "en",
) {
  await page.clock.setFixedTime(NOW);
  await signIn(page, { ...E2E_USER, interviewLocale: locale });
  await page
    .context()
    .addCookies([{ name: "hone-site-locale", value: locale, url: ORIGIN }]);
  const unhandled = await stubApi(page, dashboardBackend(scenario, locale));
  await page.goto("/dashboard");
  const card = page.getByTestId("dashboard-next-step");
  await expect(card).toBeVisible();
  return { card, unhandled };
}

test("without a ready resume, the next step is uploading one", async ({
  page,
}) => {
  const { card, unhandled } = await openDashboard(page, "noResume");
  await expect(card).toHaveAttribute("data-step", "uploadResume");
  await expect(
    card.getByRole("heading", { name: "Upload your resume" }),
  ).toBeVisible();
  await expect(
    card.getByRole("link", { name: "Upload resume" }),
  ).toHaveAttribute("href", /\/resumes$/);
  await expect(page.getByTestId("dashboard-explainer")).toBeVisible();
  expect(unhandled).toEqual([]);
});

test("a brand-new user gets the first interview and an explainer, no charts", async ({
  page,
}) => {
  const { card, unhandled } = await openDashboard(page, "newUser");
  await expect(card).toHaveAttribute("data-step", "startInterview");
  await expect(
    card.getByRole("heading", { name: "Run your first mock interview" }),
  ).toBeVisible();
  await expect(page.getByTestId("dashboard-explainer")).toBeVisible();
  await expect(page.getByTestId("dashboard-practice-rhythm")).toHaveCount(0);
  await expect(page.getByTestId("dashboard-study-progress")).toHaveCount(0);
  expect(unhandled).toEqual([]);
});

test("an unfinished interview comes first, shown once", async ({ page }) => {
  const { card, unhandled } = await openDashboard(page, "unfinished");
  await expect(card).toHaveAttribute("data-step", "continueInterview");
  await expect(card.getByText("2 of 6 questions answered")).toBeVisible();
  await expect(
    card.getByRole("link", { name: "Continue interview" }),
  ).toHaveAttribute("href", new RegExp(`/interview/${UNFINISHED_ID}$`));
  // The secondary action is a new interview, not the same link again.
  await expect(card.getByRole("link", { name: "New interview" })).toBeVisible();
  await expect(card.getByRole("link", { name: /interview/i })).toHaveCount(2);
  expect(unhandled).toEqual([]);
});

test("an open high-priority topic is next, with progress and rhythm", async ({
  page,
}) => {
  const { card, unhandled } = await openDashboard(page, "progress");
  await expect(card).toHaveAttribute("data-step", "studyTopic");
  await expect(
    card.getByRole("button", { name: "Practice this topic" }),
  ).toBeEnabled();

  const study = page.getByTestId("dashboard-study-progress");
  await expect(study.getByRole("progressbar")).toHaveAttribute(
    "aria-valuenow",
    "42",
  );
  await expect(study.getByText("3 learned")).toBeVisible();
  await expect(study.getByText("4 to study")).toBeVisible();
  await expect(study.getByText("2 learned this month")).toBeVisible();

  const rhythm = page.getByTestId("dashboard-practice-rhythm");
  await expect(rhythm.getByText("3-day streak")).toBeVisible();
  await expect(
    rhythm.getByText("8 interviews finished in the last 6 weeks"),
  ).toBeVisible();
  await expect(rhythm.getByRole("listitem")).toHaveCount(6);
  await expect(
    rhythm.getByRole("listitem", { name: "Week of Dec 21: 3 interviews" }),
  ).toBeVisible();
  expect(unhandled).toEqual([]);
});

test("with nothing pending, the next step is a new interview", async ({
  page,
}) => {
  const { card } = await openDashboard(page, "nothingPending");
  await expect(card).toHaveAttribute("data-step", "startInterview");
  await expect(
    card.getByRole("link", { name: "Start interview" }),
  ).toHaveAttribute("href", /\/practice$/);
  await expect(card.getByRole("link", { name: "View feedback" })).toBeVisible();
});

test("the cards speak Portuguese and fit a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { card } = await openDashboard(page, "unfinished", "pt");
  await expect(
    card.getByRole("heading", { name: "Continue de onde parou" }),
  ).toBeVisible();
  await expect(
    page
      .getByTestId("dashboard-study-progress")
      .getByText("Ainda para estudar, por prioridade"),
  ).toBeVisible();
  for (const testId of [
    "dashboard-next-step",
    "dashboard-study-progress",
    "dashboard-practice-rhythm",
  ]) {
    const box = await page.getByTestId(testId).boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  }
});
