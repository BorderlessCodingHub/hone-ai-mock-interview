import { expect, test, type Page } from "@playwright/test";

import { ORIGIN, stubApi } from "./helpers/api";
import { E2E_USER, signIn } from "./helpers/session";
import {
  studyRoadmapBackend,
  type RoadmapBackendOptions,
  type RoadmapCalls,
} from "./helpers/study-roadmap-backend";

// Flashcards built from the study topics and the user's notes, against a
// stubbed API (fictional data only).

test.use({ serviceWorkers: "block" });

const NOTES_ROADMAP = {
  "rv-idem": {
    done: {
      watch: true,
      understand: true,
      notes: true,
      alone: false,
      practice: false,
    },
    notes: {
      definition: "Sending the same request twice has the same effect.",
      example: "",
      tradeOff: "",
    },
    updatedAt: "2026-12-27T10:00:00Z",
  },
};

async function open(
  page: Page,
  path: string,
  options: RoadmapBackendOptions & { locale?: "en" | "pt" } = {},
) {
  const locale = options.locale ?? "en";
  const calls: Required<RoadmapCalls> = {
    reviewSessions: [],
    statusChanges: [],
    roadmapSaves: [],
    flashcardAnswers: [],
  };
  await signIn(page, { ...E2E_USER, interviewLocale: locale });
  await page
    .context()
    .addCookies([{ name: "hone-site-locale", value: locale, url: ORIGIN }]);
  const unhandled = await stubApi(
    page,
    studyRoadmapBackend(locale, calls, options),
  );
  await page.goto(path);
  return { calls, unhandled };
}

test("Study links to the review with the due count, and a session runs to the summary", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const { calls, unhandled } = await open(page, "/study", {
    roadmaps: NOTES_ROADMAP,
  });

  const entry = page.getByTestId("flashcards-entry");
  await expect(entry.getByTestId("flashcards-due")).toHaveText(
    "3 cards for today",
  );
  await entry.click();
  await expect(page).toHaveURL(/\/study\/flashcards\?from=study$/);

  // Card 1: the automatic card of the first topic.
  const card = page.getByTestId("flashcard");
  await expect(card.getByTestId("flashcard-type").first()).toHaveText(
    "Automatic",
  );
  await expect(
    page.getByRole("button", {
      name: /Idempotency keys: what was missing from your answer\?/,
    }),
  ).toBeVisible();
  await expect(page.getByTestId("flashcards-progress")).toHaveText("1 of 3");

  // Space flips; the answer is the interview's explanation.
  await page.keyboard.press("Space");
  await expect(card).toHaveAttribute("data-flipped", "true");
  await expect(page.getByTestId("flashcard-back")).toContainText(
    "You said retries were safe",
  );
  // 2 = remembered.
  await page.keyboard.press("2");

  // Card 2: the definition note, answered with the buttons.
  await expect(page.getByTestId("flashcards-progress")).toHaveText("2 of 3");
  // Wait for the answered card to leave.
  await expect(page.getByTestId("flashcard")).toHaveCount(1);
  await expect(page.getByTestId("flashcard")).toHaveAttribute(
    "data-field",
    "definition",
  );
  await page.getByRole("button", { name: /^Flip/ }).click();
  await expect(page.getByTestId("flashcard-back")).toContainText(
    "Sending the same request twice has the same effect.",
  );
  await page.getByRole("button", { name: /Didn't remember/ }).click();

  // Card 3: tapping the card flips it; 1 = didn't remember.
  await expect(page.getByTestId("flashcards-progress")).toHaveText("3 of 3");
  // Wait for the answered card to leave.
  await expect(page.getByTestId("flashcard")).toHaveCount(1);
  await page
    .getByRole("button", { name: /Distributed tracing: what was missing/ })
    .click();
  await expect(page.getByTestId("flashcard")).toHaveAttribute(
    "data-flipped",
    "true",
  );
  await page.keyboard.press("1");

  const summary = page.getByTestId("flashcards-summary");
  await expect(
    summary.getByRole("heading", { name: "Session complete" }),
  ).toBeFocused();
  await expect(summary.getByText("Next review: tomorrow")).toBeVisible();
  await expect(summary.locator("dd").nth(0)).toHaveText(/3/);
  await expect(summary.locator("dd").nth(1)).toHaveText(/1/);
  await expect(summary.locator("dd").nth(2)).toHaveText(/2/);
  // With notes written, no nudge to write them.
  await expect(page.getByTestId("flashcards-nudge")).toHaveCount(0);

  expect(calls.flashcardAnswers).toEqual([
    { reviewItemId: "rv-idem", field: "auto", result: "remembered" },
    { reviewItemId: "rv-idem", field: "definition", result: "forgot" },
    { reviewItemId: "rv-obs", field: "auto", result: "forgot" },
  ]);
  expect(unhandled).toEqual([]);
});

test("answers need a flip first: 1 and 2 do nothing on the front", async ({
  page,
}) => {
  const { calls } = await open(page, "/study/flashcards");
  await expect(page.getByTestId("flashcard")).toBeVisible();
  await page.keyboard.press("2");
  await page.keyboard.press("1");
  await expect(page.getByTestId("flashcards-progress")).toHaveText("1 of 2");
  expect(calls.flashcardAnswers).toEqual([]);
});

test("without notes every topic still has its automatic card, and the summary nudges to write notes", async ({
  page,
}) => {
  await open(page, "/study/flashcards", { locale: "pt" });

  await expect(
    page.getByRole("button", {
      name: /Chaves de idempotência: o que faltou na sua resposta\?/,
    }),
  ).toBeVisible();
  for (let i = 0; i < 2; i += 1) {
    await page.getByRole("button", { name: /^Virar/ }).click();
    await page.getByRole("button", { name: /^Lembrei/ }).click();
  }

  await expect(
    page.getByRole("heading", { name: "Sessão concluída" }),
  ).toBeVisible();
  await expect(page.getByTestId("flashcards-nudge")).toContainText(
    "Escreva suas anotações no roteiro para criar cartões com suas palavras.",
  );
  await page
    .getByTestId("flashcards-nudge")
    .getByRole("link", { name: "Ir para Estudar" })
    .click();
  await expect(page).toHaveURL(/\/study$/);
});

test("a user without study topics sees the empty state", async ({ page }) => {
  await open(page, "/study/flashcards", { noItems: true });
  await expect(
    page.getByRole("heading", { name: "No flashcards yet" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Go to Study" }).click();
  await expect(page).toHaveURL(/\/study$/);
});

test("when everything is reviewed, the page says so and when to come back", async ({
  page,
}) => {
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString();
  await open(page, "/study", { flashcardsNextDueAt: tomorrow });
  await expect(page.getByTestId("flashcards-due")).toHaveText(
    "All reviewed for today",
  );
  await page.getByTestId("flashcards-entry").click();
  await expect(
    page.getByRole("heading", { name: "All reviewed for today" }),
  ).toBeVisible();
  await expect(page.getByTestId("flashcards-next-review")).toHaveText(
    "Next review: tomorrow",
  );
});

test("on mobile a swipe right after flipping answers remembered", async ({
  page,
}) => {
  await page.setViewportSize({ width: 412, height: 915 });
  const { calls } = await open(page, "/study/flashcards");

  await page.getByRole("button", { name: /^Flip/ }).click();
  const box = (await page.getByTestId("flashcard").boundingBox())!;
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width / 2, y);
  await page.mouse.down();
  for (let step = 1; step <= 10; step += 1) {
    await page.mouse.move(box.x + box.width / 2 + step * 22, y);
  }
  await page.mouse.up();

  await expect(page.getByTestId("flashcards-progress")).toHaveText("2 of 2");
  expect(calls.flashcardAnswers).toEqual([
    { reviewItemId: "rv-idem", field: "auto", result: "remembered" },
  ]);
});

test("with reduced motion the flow still works with the buttons", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { calls } = await open(page, "/study/flashcards");

  await page.getByRole("button", { name: /^Flip/ }).click();
  await expect(page.getByTestId("flashcard-back")).toBeVisible();
  await page.getByRole("button", { name: /^Remembered/ }).click();
  await expect(page.getByTestId("flashcards-progress")).toHaveText("2 of 2");
  expect(calls.flashcardAnswers).toHaveLength(1);
});
