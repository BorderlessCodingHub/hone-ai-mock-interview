import { mkdirSync } from "node:fs";
import path from "node:path";

import { devices, expect, test, type Page } from "@playwright/test";

import { ORIGIN, stubApi, type StubHandler } from "./helpers/api";
import {
  dashboardBackend,
  NOW,
  TIME_ZONE,
  type DashboardScenario,
} from "./helpers/dashboard-backend";
import { E2E_USER, signIn } from "./helpers/session";

// The dashboard's "Your evolution" section, the due-flashcards next step and
// the score ring on feedback, against a stubbed API (fictional data only).
// With SHOT_DIR set, the PT screenshots are saved there; SHOT_DEVICE=iphone
// runs them on WebKit at 390×844, otherwise desktop 1440×900.

const SHOT_DIR = process.env.SHOT_DIR;
const DEVICE = process.env.SHOT_DEVICE === "iphone" ? "iphone" : "desktop";
const { defaultBrowserType: _iphoneBrowser, ...iPhone } = devices["iPhone 13"];

test.use({ timezoneId: TIME_ZONE, serviceWorkers: "block" });
// Device options must be top-level: they apply only to the screenshot run.
if (SHOT_DIR) {
  test.use(
    DEVICE === "iphone"
      ? { ...iPhone, browserName: "webkit" }
      : { viewport: { width: 1440, height: 900 }, browserName: "chromium" },
  );
}

type Calls = { weeklyGoals: (number | null)[] };

async function open(
  page: Page,
  url: string,
  scenario: DashboardScenario,
  locale: "en" | "pt" = "en",
) {
  const calls: Calls = { weeklyGoals: [] };
  await page.clock.setFixedTime(NOW);
  await signIn(page, { ...E2E_USER, interviewLocale: locale });
  await page.addInitScript(() => {
    localStorage.setItem("hone-pwa-install-dismissed-at", String(Date.now()));
  });
  await page
    .context()
    .addCookies([{ name: "hone-site-locale", value: locale, url: ORIGIN }]);
  const backend = dashboardBackend(scenario, locale);
  const handler: StubHandler = (args) => {
    if (args.method === "PATCH" && args.path === "/api/users/me/weekly-goal") {
      calls.weeklyGoals.push(
        (args.request.postDataJSON() as { weeklyGoal: number | null })
          .weeklyGoal,
      );
    }
    const sessionMatch = /^\/api\/interview\/sessions\/([^/]+)$/.exec(
      args.path,
    );
    if (args.method === "GET" && sessionMatch) {
      return {
        json: { id: sessionMatch[1], reviewGenerationStatus: "ready" },
      };
    }
    return backend(args);
  };
  const unhandled = await stubApi(page, handler);
  await page.goto(url);
  return { calls, unhandled };
}

test.describe("evolution", () => {
  test.skip(!!SHOT_DIR, "screenshot run");

  test("shows the trend, the study funnel, themes and mastered topics", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const { unhandled } = await open(page, "/dashboard", "evolution");

    const section = page.getByTestId("dashboard-evolution");
    await expect(
      section.getByRole("heading", { name: "Your evolution" }),
    ).toBeVisible();
    await expect(section.getByTestId("evolution-trend")).toHaveText(
      "From 48 to 71 in 5 interviews",
    );
    await expect(section.getByText("Mid interviews")).toBeVisible();
    await expect(
      section.getByRole("img", { name: /Interview score over time/ }),
    ).toBeVisible();
    await expect(section.getByTestId("evolution-celebration")).toHaveText(
      /New record: 71/,
    );
    await expect(section.getByTestId("evolution-funnel")).toHaveText(
      "30 generated · 18 reviewed · 12 learned",
    );
    await expect(
      section.getByText("40% of your generated topics are learned"),
    ).toBeVisible();
    await expect(section.getByTestId("evolution-mastered-count")).toHaveText(
      "10",
    );
    await expect(
      section.getByRole("listitem", {
        name: "Caching: Missed at first, Covered in the latest",
      }),
    ).toBeVisible();
    await expect(section.getByTestId("evolution-flashcards-due")).toHaveText(
      "6 due today",
    );
    await expect(
      section.getByRole("list", { name: "Interviews finished per month" }),
    ).toBeVisible();
    await expect(section.getByText("Entry", { exact: true })).toBeVisible();
    await expect(page.getByText("2 of 3 interviews this week")).toBeVisible();

    // Hovering the score line names the point.
    const chart = section.getByTestId("evolution-score-chart");
    await chart.scrollIntoViewIfNeeded();
    const box = (await chart.locator("svg").boundingBox())!;
    await page.mouse.move(box.x + box.width - 12, box.y + box.height / 2);
    await expect(chart.getByText(/71 \(Good\) · Mid/)).toBeVisible();
    expect(unhandled).toEqual([]);
  });

  test("one celebration per visit, each shown once per device", async ({
    page,
  }) => {
    await open(page, "/dashboard", "evolution");
    const pill = page.getByTestId("evolution-celebration");
    await expect(pill).toHaveText(/New record: 71/);
    await expect
      .poll(() =>
        page.evaluate(() =>
          localStorage.getItem("hone:evolution-celebrations"),
        ),
      )
      .toContain("record:done-0");
    await page.reload();
    await expect(pill).toHaveText(/10 topics mastered/);
    await expect
      .poll(() =>
        page.evaluate(() =>
          localStorage.getItem("hone:evolution-celebrations"),
        ),
      )
      .toContain("mastered:10");
    await pill.getByRole("button", { name: "Dismiss" }).click();
    await expect(pill).toHaveCount(0);
    await page.reload();
    await expect(page.getByTestId("dashboard-evolution")).toBeVisible();
    await expect(page.getByTestId("evolution-celebration")).toHaveCount(0);
  });

  test("the weekly goal is saved to the account", async ({ page }) => {
    const { calls } = await open(page, "/dashboard", "evolution");
    const goal = page.getByTestId("evolution-weekly-goal");
    await goal.getByRole("button", { name: "Change goal" }).click();
    await goal.getByRole("button", { name: "One more" }).click();
    await expect(goal.getByTestId("weekly-goal-draft")).toHaveText("4");
    await goal.getByRole("button", { name: "Save" }).click();
    await expect(goal.getByText("2 of 4 interviews this week")).toBeVisible();
    await expect(goal.getByText("2 more to reach your goal.")).toBeVisible();
    expect(calls.weeklyGoals).toEqual([4]);
  });

  test("due flashcards become the next step", async ({ page }) => {
    await open(page, "/dashboard", "evolution");
    const card = page.getByTestId("dashboard-next-step");
    await expect(card).toHaveAttribute("data-step", "reviewFlashcards");
    await expect(
      card.getByRole("heading", { name: "Review flashcards (6 for today)" }),
    ).toBeVisible();
    await expect(
      card.getByRole("link", { name: "Review flashcards" }),
    ).toHaveAttribute("href", /\/study\/flashcards\?from=dashboard$/);
  });

  test("with fewer than two scores, the line is an empty state", async ({
    page,
  }) => {
    const { unhandled } = await open(page, "/dashboard", "progress");
    const empty = page.getByTestId("evolution-score-empty");
    await expect(
      empty.getByText("Do one more interview to see your evolution"),
    ).toBeVisible();
    await expect(
      empty.getByRole("link", { name: "Start interview" }),
    ).toHaveAttribute("href", /\/practice$/);
    await expect(page.getByTestId("evolution-score-chart")).toHaveCount(0);
    await expect(page.getByTestId("evolution-celebration")).toHaveCount(0);
    // The study card also counts topics mid-cycle.
    await expect(page.getByTestId("dashboard-study-in-progress")).toHaveText(
      "2 in progress",
    );
    expect(unhandled).toEqual([]);
  });

  test("speaks Portuguese and fits a phone", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, "/dashboard", "evolution", "pt");
    const section = page.getByTestId("dashboard-evolution");
    await expect(
      section.getByRole("heading", { name: "Sua evolução" }),
    ).toBeVisible();
    await expect(section.getByTestId("evolution-trend")).toHaveText(
      "De 48 para 71 em 5 entrevistas",
    );
    await expect(section.getByTestId("evolution-funnel")).toHaveText(
      "30 gerados · 18 revisados · 12 aprendidos",
    );
    const width = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(width).toBeLessThanOrEqual(390);
  });
});

test.describe("score ring", () => {
  test.skip(!!SHOT_DIR, "screenshot run");

  test("shows the score of an evaluated interview and hides it for older ones", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, "/feedback", "evolution");

    const ring = page.getByTestId("feedback-score");
    await expect(ring).toHaveAttribute("data-band", "good");
    await expect(
      ring.getByRole("img", { name: "Score 71 of 100, Good" }),
    ).toBeVisible();
    await expect(ring.getByTestId("feedback-score-delta")).toHaveText(
      "+9 since your last interview at this level",
    );
    // No closing feedback text: the ring stands alone, no empty note.
    await expect(page.getByText("No general feedback found")).toHaveCount(0);

    // An interview finished before evaluations existed: no ring at all.
    await page
      .locator("#feedback-report-list button")
      .filter({ hasText: "Mock interview" })
      .nth(1)
      .click();
    // Neither a ring nor feedback text: the empty note stays.
    await expect(page.getByText("No general feedback found")).toBeVisible();
    await expect(page.getByTestId("feedback-score")).toHaveCount(0);
  });
});

test.describe("screenshots", () => {
  test.skip(!SHOT_DIR, "screenshots only run with SHOT_DIR");

  // Element shots stitch past the viewport: hide the fixed bars so they do
  // not land in the middle of the picture.
  const hideFixedBars = (page: Page) =>
    page.addStyleTag({
      content:
        ".app-top-bar, [data-tab-pill] { visibility: hidden !important; }",
    });

  test("dashboard evolution", async ({ page }) => {
    await open(page, "/dashboard", "evolution", "pt");
    await hideFixedBars(page);
    await page.getByTestId("dashboard-evolution").scrollIntoViewIfNeeded();
    await expect(page.getByTestId("evolution-trend")).toBeVisible();
    await page.waitForTimeout(1200); // let the line animations finish
    mkdirSync(SHOT_DIR!, { recursive: true });
    // What the screen shows once the section is reached…
    await page.screenshot({
      path: path.join(SHOT_DIR!, `dashboard-evolution-${DEVICE}.png`),
    });
    // …and the whole section (desktop scrolls inside the app shell, so a
    // taller window shows it at once).
    if (DEVICE === "desktop") {
      await page.setViewportSize({ width: 1440, height: 2000 });
      await page.waitForTimeout(300);
    }
    await page.getByTestId("dashboard-evolution").screenshot({
      path: path.join(SHOT_DIR!, `dashboard-evolution-full-${DEVICE}.png`),
    });
  });

  test("next step with due flashcards", async ({ page }) => {
    await open(page, "/dashboard", "evolution", "pt");
    const card = page.getByTestId("dashboard-next-step");
    await expect(card).toHaveAttribute("data-step", "reviewFlashcards");
    await page.waitForTimeout(400);
    mkdirSync(SHOT_DIR!, { recursive: true });
    await card.screenshot({
      path: path.join(SHOT_DIR!, `next-step-flashcards-${DEVICE}.png`),
    });
  });

  test("evolution empty state", async ({ page }) => {
    await open(page, "/dashboard", "progress", "pt");
    await hideFixedBars(page);
    const section = page.getByTestId("dashboard-evolution");
    await expect(page.getByTestId("evolution-score-empty")).toBeVisible();
    await page.waitForTimeout(800);
    mkdirSync(SHOT_DIR!, { recursive: true });
    await section.screenshot({
      path: path.join(SHOT_DIR!, `evolution-empty-${DEVICE}.png`),
    });
  });

  test("score ring on feedback", async ({ page }) => {
    await open(page, "/feedback", "evolution", "pt");
    await expect(page.getByTestId("feedback-score")).toBeVisible();
    await page.waitForTimeout(1200);
    mkdirSync(SHOT_DIR!, { recursive: true });
    await page.screenshot({
      path: path.join(SHOT_DIR!, `feedback-score-ring-${DEVICE}.png`),
    });
  });
});
