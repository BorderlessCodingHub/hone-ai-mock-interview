import { expect, test, type Page } from "@playwright/test";

import { ORIGIN, stubApi } from "./helpers/api";
import { E2E_USER, signIn } from "./helpers/session";
import {
  REVIEW_SESSION_ID,
  studyRoadmapBackend,
  type RoadmapCalls,
} from "./helpers/study-roadmap-backend";

// The 5-step study roadmap of one topic, against a stubbed API (fictional
// data only).

test.use({ serviceWorkers: "block" });

/** Opens a collapsed roadmap step (only the next one to do starts open). */
async function openStep(page: Page, title: RegExp) {
  const toggle = page.getByRole("button", { name: title });
  if ((await toggle.getAttribute("aria-expanded")) !== "true") {
    await toggle.click();
  }
}

async function open(page: Page, path: string, locale: "en" | "pt" = "en") {
  const calls: RoadmapCalls = { reviewSessions: [], statusChanges: [] };
  await signIn(page, { ...E2E_USER, interviewLocale: locale });
  await page
    .context()
    .addCookies([{ name: "hone-site-locale", value: locale, url: ORIGIN }]);
  const unhandled = await stubApi(page, studyRoadmapBackend(locale, calls));
  await page.goto(path);
  return { calls, unhandled };
}

test("Study opens the roadmap from the card's primary action", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const { unhandled } = await open(page, "/study");

  const card = page
    .getByRole("listitem")
    .filter({ hasText: "Idempotency keys" });
  // The card's title is the angle, as on the feedback study list.
  const study = card.getByRole("link", {
    name: 'Study "Detecting a repeated payment request"',
  });
  await expect(study).toBeVisible();
  await expect(
    card.getByRole("button", {
      name: 'Practice "Detecting a repeated payment request"',
    }),
  ).toBeVisible();
  await study.click();

  await expect(page).toHaveURL(/\/study\/topic\/rv-idem$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Idempotency keys" }),
  ).toBeVisible();
  await expect(page.getByTestId("roadmap-progress")).toContainText("0 of 5");
  expect(unhandled).toEqual([]);
});

test("steps and notes are kept after a reload", async ({ page }) => {
  await open(page, "/study/topic/rv-idem");

  await page.getByRole("checkbox", { name: 'Mark "Watch" as done' }).check();
  await page
    .getByRole("checkbox", { name: 'Mark "Understand" as done' })
    .check();
  await expect(page.getByTestId("roadmap-progress")).toContainText("2 of 5");

  await openStep(page, /Take notes/);
  await page
    .getByLabel("Definition in one sentence")
    .fill("Repeating the request has the same effect as sending it once.");
  await page
    .getByLabel("The main trade-off")
    .fill("Storing keys costs space and a lookup per request.");
  await expect(
    page.getByRole("status").filter({ hasText: /^Saved$/ }),
  ).toBeVisible();

  await page.reload();
  await expect(page.getByTestId("roadmap-progress")).toContainText("2 of 5");
  // After a reload the next step to do (notes) is the one open.
  await openStep(page, /Take notes/);
  await expect(
    page.getByRole("checkbox", { name: 'Mark "Watch" as done' }),
  ).toBeChecked();
  await expect(page.getByLabel("Definition in one sentence")).toHaveValue(
    "Repeating the request has the same effect as sending it once.",
  );
  await expect(page.getByLabel("The main trade-off")).toHaveValue(
    "Storing keys costs space and a lookup per request.",
  );

  // Another topic keeps its own roadmap.
  await page.goto("/study/topic/rv-obs");
  await expect(page.getByTestId("roadmap-progress")).toContainText("0 of 5");
});

test("the search links are built from the topic, in the app language", async ({
  page,
}) => {
  await open(page, "/study/topic/rv-obs", "pt");
  const youtube = page.getByRole("link", { name: /Buscar no YouTube/ });
  await expect(youtube).toHaveAttribute(
    "href",
    "https://www.youtube.com/results?search_query=Tracing+distribu%C3%ADdo+Como+seguir+uma+requisi%C3%A7%C3%A3o+entre+servi%C3%A7os+explica%C3%A7%C3%A3o",
  );
  await expect(youtube).toHaveAttribute("target", "_blank");
  await expect(youtube).toHaveAttribute("rel", "noopener noreferrer");
  await expect(
    page.getByRole("link", { name: /Buscar no Google/ }),
  ).toHaveAttribute(
    "href",
    "https://www.google.com/search?q=Tracing+distribu%C3%ADdo+Como+seguir+uma+requisi%C3%A7%C3%A3o+entre+servi%C3%A7os+explica%C3%A7%C3%A3o",
  );
});

test("the timer counts down and resets", async ({ page }) => {
  await page.clock.install();
  await open(page, "/study/topic/rv-idem");
  await openStep(page, /Do it on your own/);
  const timer = page.getByTestId("roadmap-timer");
  await expect(timer).toHaveText("60 s left");
  await page.getByRole("button", { name: "Start 60 s" }).click();
  await page.clock.runFor(5_000);
  await expect(timer).toHaveText("55 s left");
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(timer).toHaveText("60 s left");
});

test("practice starts a review session and mark learned updates the topic", async ({
  page,
}) => {
  const { calls } = await open(page, "/study/topic/rv-idem");

  await page
    .getByRole("button", { name: 'Mark "Idempotency keys" as learned' })
    .click();
  await expect(page.getByText("Learned", { exact: true })).toBeVisible();
  expect(calls.statusChanges).toEqual([
    { id: "rv-idem", body: { status: "learned" } },
  ]);

  await page
    .getByRole("button", { name: 'Practice "Idempotency keys"' })
    .click();
  await expect(page).toHaveURL(
    new RegExp(`/review-session/${REVIEW_SESSION_ID}$`),
  );
  expect(calls.reviewSessions).toEqual([
    expect.objectContaining({ reviewItemIds: ["rv-idem"] }),
  ]);
});

test("an unknown topic offers a way back to Study", async ({ page }) => {
  await open(page, "/study/topic/does-not-exist");
  await expect(
    page.getByRole("heading", { name: "We couldn't find this topic" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Back to Study" }).click();
  await expect(page).toHaveURL(/\/study$/);
});
