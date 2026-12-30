import { expect, test, type Page } from "@playwright/test";

import { ORIGIN, stubApi } from "./helpers/api";
import {
  dashboardBackend,
  NOW,
  TIME_ZONE,
  type DashboardScenario,
} from "./helpers/dashboard-backend";
import { E2E_USER, signIn } from "./helpers/session";

// "What the interviewer expects from you" per level: on practice setup, the
// guide page and the dashboard, against a stubbed API (fictional data only).

test.use({ timezoneId: TIME_ZONE, serviceWorkers: "block" });

async function open(
  page: Page,
  path: string,
  scenario: DashboardScenario = "newUser",
  locale: "en" | "pt" = "en",
) {
  await page.clock.setFixedTime(NOW);
  await signIn(page, { ...E2E_USER, interviewLocale: locale });
  await page.addInitScript(() => {
    localStorage.setItem("hone-pwa-install-dismissed-at", String(Date.now()));
  });
  await page
    .context()
    .addCookies([{ name: "hone-site-locale", value: locale, url: ORIGIN }]);
  await stubApi(page, dashboardBackend(scenario, locale));
  await page.goto(path);
}

test("practice setup shows what the picked level is judged on", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "/practice");
  const card = page.getByTestId("level-expectation");
  await expect(card).toBeVisible();

  await page.getByRole("button", { name: "Entry", exact: true }).click();
  await expect(card).toHaveAttribute("data-level", "entry");
  await expect(card).toContainText("Focus on fundamentals and logic.");

  await page.getByRole("button", { name: "Senior", exact: true }).click();
  await expect(card).toHaveAttribute("data-level", "senior");
  await expect(card).toContainText("architecture and trade-offs");
  await expect(card).not.toContainText("Focus on fundamentals");
  // The bullets fold away on desktop too, so the start button stays close.
  const bullet = card.getByText("Trade-offs and risks raised on your own");
  await expect(bullet).toBeHidden();
  await card.locator("summary").click();
  await expect(bullet).toBeVisible();
});

test("on a phone the bullets fold away under the sentence too", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "/practice", "newUser", "pt");
  const card = page.getByTestId("level-expectation");
  await page.getByRole("button", { name: "Pleno", exact: true }).click();
  await expect(card).toContainText("Treine sua autonomia.");
  const bullet = card.getByText("Exemplos concretos e reais").last();
  await expect(bullet).toBeHidden();
  await card.getByText("O que ele observa").click();
  await expect(bullet).toBeVisible();
});

test("the guide has one card per level, each with its anchor", async ({
  page,
}) => {
  await open(page, "/how-to-do-well");
  await expect(
    page.getByRole("heading", { name: "What changes by level" }),
  ).toBeVisible();
  for (const level of ["entry", "mid", "senior"]) {
    await expect(page.locator(`#level-${level}`)).toBeVisible();
  }
  await expect(page.locator("#level-mid")).toContainText(
    "Train your autonomy.",
  );
});

test("the dashboard names the latest level's expectation once", async ({
  page,
}) => {
  await open(page, "/dashboard", "progress");
  const line = page.getByTestId("dashboard-level-expectation");
  await expect(line).toHaveCount(1);
  await expect(line).toContainText("Senior level:");
  await expect(
    line.getByRole("link", { name: "See every level" }),
  ).toHaveAttribute("href", /\/how-to-do-well#level-senior$/);
});

test("a user without a finished interview gets no level line", async ({
  page,
}) => {
  await open(page, "/dashboard", "unfinishedOnly");
  await expect(page.getByTestId("dashboard-next-step")).toBeVisible();
  await expect(page.getByTestId("dashboard-level-expectation")).toHaveCount(0);
});
