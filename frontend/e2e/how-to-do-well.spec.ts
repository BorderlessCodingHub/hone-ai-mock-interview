import { expect, test, type Page } from "@playwright/test";

import { ORIGIN, stubApi } from "./helpers/api";
import {
  dashboardBackend,
  NOW,
  TIME_ZONE,
  type DashboardScenario,
} from "./helpers/dashboard-backend";
import { E2E_USER, signIn } from "./helpers/session";

// The "How to do well" guide and the dashboard's get-started tips, against a
// stubbed API (fictional data only).

test.use({ timezoneId: TIME_ZONE, serviceWorkers: "block" });

const CRITERIA = [
  ["answers-the-question", "Answers the question"],
  ["evidence", "Evidence and impact"],
  ["trade-offs", "Trade-offs"],
  ["depth", "Technical depth"],
  ["structure", "Structure and clarity"],
] as const;

async function open(
  page: Page,
  path: string,
  {
    scenario = "progress",
    locale = "en",
  }: { scenario?: DashboardScenario; locale?: "en" | "pt" } = {},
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

test("the guide shows the five criteria, an annotated answer and a checklist", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const unhandled = await open(page, "/how-to-do-well");

  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "How to do well in the interview",
    }),
  ).toBeVisible();
  await expect(page.getByText(/evaluated on 5 points/)).toBeVisible();
  for (const [id, name] of CRITERIA) {
    const section = page.locator(`section#${id}`);
    await expect(section.getByRole("heading", { name })).toBeVisible();
    await expect(section.getByText("Weak answer")).toBeVisible();
    await expect(section.getByText("Strong answer")).toBeVisible();
  }
  const annotated = page.getByTestId("guide-annotated-answer");
  await expect(annotated.getByRole("listitem")).toHaveCount(6);
  await expect(
    page.getByRole("heading", { name: "Common mistakes" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Before you start" }),
  ).toBeVisible();
  // The sidebar marks the guide as the current page.
  await expect(
    page.getByRole("link", { name: "How to do well" }).first(),
  ).toHaveAttribute("aria-current", "page");
  expect(unhandled).toEqual([]);
});

test("a criterion link scrolls to its card", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "/how-to-do-well");

  const card = page.locator("section#structure");
  await expect(card).not.toBeInViewport();
  await page
    .getByRole("navigation", { name: "The 5 criteria" })
    .getByRole("link", { name: /Structure and clarity/ })
    .click();
  await expect(page).toHaveURL(/#structure$/);
  await expect(card).toBeInViewport();
});

test("the guide reads in Portuguese with the same criterion names", async ({
  page,
}) => {
  await open(page, "/how-to-do-well", { locale: "pt" });
  await expect(
    page.getByRole("heading", { level: 1, name: "Como ir bem na entrevista" }),
  ).toBeVisible();
  for (const name of [
    "Responde à pergunta",
    "Evidência e impacto",
    "Trade-offs",
    "Profundidade técnica",
    "Estrutura e clareza",
  ]) {
    await expect(page.getByRole("heading", { level: 3, name })).toBeVisible();
  }
});

test("a new user sees the tips, and a tip opens its criterion", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "/dashboard", { scenario: "newUser" });

  const tips = page.getByTestId("dashboard-get-started");
  await expect(tips).toBeVisible();
  await expect(tips.getByRole("listitem")).toHaveCount(5);
  // Below the next step, never above it.
  const step = await page.getByTestId("dashboard-next-step").boundingBox();
  const tipsBox = await tips.boundingBox();
  expect(tipsBox!.y).toBeGreaterThan(step!.y + step!.height);

  await tips
    .getByRole("link", { name: /Say what you did, with numbers/ })
    .click();
  await expect(page).toHaveURL(/\/how-to-do-well#evidence$/);
  await expect(page.locator("section#evidence")).toBeInViewport();
});

test("the tips stay up to 2 finished interviews and hide from the 3rd", async ({
  page,
}) => {
  await open(page, "/dashboard", { scenario: "twoFinished" });
  await expect(page.getByTestId("dashboard-next-step")).toBeVisible();
  await expect(page.getByTestId("dashboard-get-started")).toBeVisible();

  await page.unrouteAll({ behavior: "ignoreErrors" });
  await stubApi(page, dashboardBackend("progress"));
  await page.reload();
  await expect(page.getByTestId("dashboard-next-step")).toBeVisible();
  await expect(page.getByTestId("dashboard-get-started")).toHaveCount(0);
});

test("the practice setup links to the guide", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "/practice");
  await page.getByRole("link", { name: "See how you'll be evaluated" }).click();
  await expect(page).toHaveURL(/\/how-to-do-well$/);
});
