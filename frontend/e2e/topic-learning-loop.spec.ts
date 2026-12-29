import { devices, expect, test, type Page } from "@playwright/test";

import { ORIGIN, stubApi } from "./helpers/api";
import { E2E_USER, signIn } from "./helpers/session";
import {
  REVIEW_SESSION_ID,
  studyRoadmapBackend,
  type RoadmapBackendOptions,
  type RoadmapCalls,
} from "./helpers/study-roadmap-backend";

// The per-topic learning loop (interview → topic → study → argument →
// practice), against a stubbed API with fictional data only.

test.use({ serviceWorkers: "block" });

type Calls = Required<RoadmapCalls>;

export async function openLoop(
  page: Page,
  path: string,
  options: RoadmapBackendOptions & { locale?: "en" | "pt" } = {},
) {
  const locale = options.locale ?? "en";
  const calls: Calls = {
    reviewSessions: [],
    statusChanges: [],
    roadmapSaves: [],
    flashcardAnswers: [],
  };
  await signIn(page, { ...E2E_USER, interviewLocale: locale });
  await page.addInitScript(() => {
    localStorage.setItem("hone-pwa-install-dismissed-at", String(Date.now()));
  });
  await page
    .context()
    .addCookies([{ name: "hone-site-locale", value: locale, url: ORIGIN }]);
  const unhandled = await stubApi(
    page,
    studyRoadmapBackend(locale, calls, { linked: true, ...options }),
  );
  await page.goto(path);
  return { calls, unhandled };
}

test("the study card is lean: topic, what to reinforce, the real question and Study", async ({
  page,
}) => {
  const { unhandled } = await openLoop(page, "/study");

  const linked = page.getByTestId("study-item-card").filter({
    hasText: "Idempotency keys",
  });
  // Theme · priority, the topic as the heading, then the angle to reinforce.
  await expect(linked.getByTestId("study-item-theme")).toHaveText("API design");
  await expect(linked.getByRole("heading", { level: 2 })).toHaveText(
    "Idempotency keys",
  );
  await expect(linked.getByTestId("study-item-reinforce")).toHaveText(
    "Reinforce: Detecting a repeated payment request",
  );
  await expect(linked.getByTestId("study-item-question")).toContainText(
    "how do you make sure the customer is charged only once?",
  );
  await expect(linked.getByRole("link", { name: /Study/ })).toBeVisible();
  // One action: practice and "Mark learned" moved to the topic page.
  await expect(linked.getByRole("button", { name: /Practice/ })).toHaveCount(0);
  await expect(
    linked.getByRole("button", { name: /Mark .* learned/ }),
  ).toHaveCount(0);

  // An older topic without a linked answer simply has no question line.
  const unlinked = page.getByTestId("study-item-card").filter({
    hasText: "Distributed tracing",
  });
  await expect(unlinked.getByTestId("study-item-question")).toHaveCount(0);

  // Cards keep their own height: the shorter one does not stretch.
  const [a, b] = await Promise.all([linked.boundingBox(), unlinked.boundingBox()]);
  if (a && b && Math.abs(a.y - b.y) < 1) {
    expect(b.height).toBeLessThan(a.height);
  }
  expect(unhandled).toEqual([]);
});

test("the topic page reveals tips, the comparison and one open step", async ({
  page,
}) => {
  const { unhandled } = await openLoop(page, "/study/topic/rv-idem");

  await expect(page.getByTestId("topic-question")).toContainText(
    "charged only once",
  );
  await expect(
    page.getByRole("heading", { level: 1, name: "Idempotency keys" }),
  ).toBeVisible();
  await expect(page.getByTestId("topic-reinforce")).toHaveText(
    "Reinforce: Detecting a repeated payment request",
  );
  await expect(page.getByTestId("topic-tips")).toContainText(
    "Explain idempotency keys",
  );
  await expect(page.getByTestId("topic-tips")).toContainText(
    "couldn't explain how a repeated payment",
  );

  // The comparison stays folded until asked for.
  await expect(page.getByTestId("topic-stronger-answer")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Your answer × Stronger answer" })
    .click();
  await expect(page.getByTestId("topic-your-answer")).toContainText(
    "check in the database",
  );
  await expect(page.getByTestId("topic-stronger-answer")).toContainText(
    "Name the trade-off",
  );

  // Only the next step is open; finishing it folds it and opens the next.
  await expect(page.locator('[data-step="watch"]')).toHaveAttribute(
    "data-expanded",
    "true",
  );
  await expect(page.locator('[data-step="notes"]')).not.toHaveAttribute(
    "data-expanded",
  );
  await page.getByRole("checkbox", { name: 'Mark "Watch" as done' }).check();
  await expect(page.locator('[data-step="watch"]')).not.toHaveAttribute(
    "data-expanded",
  );
  await expect(page.locator('[data-step="watch"]')).toContainText("Done");
  await expect(page.locator('[data-step="understand"]')).toHaveAttribute(
    "data-expanded",
    "true",
  );

  // The quick path is always one tap away.
  await page.getByTestId("topic-quick-practice").click();
  await expect(page.getByTestId("topic-practice")).toBeInViewport();
  expect(unhandled).toEqual([]);
});

test("an older topic without a link shows only the tips from the item", async ({
  page,
}) => {
  const { unhandled } = await openLoop(page, "/study/topic/rv-obs");

  await expect(page.getByTestId("topic-question")).toHaveCount(0);
  await expect(
    page.getByRole("heading", { level: 1, name: "Distributed tracing" }),
  ).toBeVisible();
  await expect(page.getByTestId("topic-tips")).toContainText(
    "follow one request across services",
  );
  await expect(page.getByTestId("topic-compare")).toHaveCount(0);
  expect(unhandled).toEqual([]);
});

test("the argument is saved with the roadmap and becomes the main flashcard", async ({
  page,
}) => {
  const { calls, unhandled } = await openLoop(page, "/study/topic/rv-idem");

  await page
    .getByLabel("Direct answer")
    .fill("Each request carries an idempotency key stored with the result.");
  await page
    .getByLabel("Trade-off", { exact: true })
    .fill("Keys cost storage.");
  await expect(page.getByTestId("topic-argument")).toContainText(
    "2 of 4 filled",
  );
  await expect
    .poll(() => calls.roadmapSaves.at(-1)?.body)
    .toMatchObject({
      argument: {
        direct: "Each request carries an idempotency key stored with the result.",
        evidence: "",
        tradeOff: "Keys cost storage.",
        whenNot: "",
      },
    });
  await expect(page.getByTestId("topic-progress")).toContainText("Argument");
  await expect(
    page.locator('[data-testid="topic-progress"] [data-step="argument"]'),
  ).toHaveAttribute("data-done", "true");

  await page.goto("/study/flashcards");
  await expect(
    page.getByText("How would you answer about Idempotency keys?").first(),
  ).toBeVisible();
  await page.keyboard.press("Space");
  await expect(page.getByTestId("flashcard-back").first()).toContainText(
    "Direct answer: Each request carries an idempotency key",
  );
  await page.getByRole("button", { name: "Remembered" }).click();
  // Next: the interviewer's real question with the stronger structure.
  await expect(
    page
      .getByText(/how do you make sure the customer is charged only once\?/)
      .first(),
  ).toBeVisible();
  expect(calls.flashcardAnswers[0]).toMatchObject({
    reviewItemId: "rv-idem",
    field: "argument",
  });
  expect(unhandled).toEqual([]);
});

test("practice starts a focused session and a good result suggests learned", async ({
  page,
}) => {
  const practice = {
    reviewSessionId: "review-maya-0",
    sessionStatus: "pending_review" as const,
    skipped: false,
    turns: [
      {
        question: "How do you avoid charging a retried payment twice?",
        answer:
          "Each request has an idempotency key; the server stores the result and returns it on a retry. The trade-off is storage.",
      },
    ],
    wentWell: ["You opened with a direct answer."],
    workOn: ["Mention how long keys are kept."],
    suggestedStatus: "learned" as const,
    createdAt: "2026-12-28T10:00:00Z",
  };
  const { calls, unhandled } = await openLoop(page, "/study/topic/rv-idem", {
    practices: { "rv-idem": practice },
  });

  const section = page.getByTestId("topic-practice");
  await expect(section.getByTestId("topic-practice-result")).toContainText(
    "the server stores the result",
  );
  await expect(section).toContainText("Did you name a trade-off?");
  await expect(section).toContainText("You opened with a direct answer.");
  await expect(section).toContainText(
    "That went well. Mark this topic as learned?",
  );
  await expect(
    page.locator('[data-testid="topic-progress"] [data-step="practiced"]'),
  ).toHaveAttribute("data-done", "true");

  await section.getByRole("button", { name: "Mark as learned" }).click();
  await expect.poll(() => calls.statusChanges).toEqual([
    { id: "rv-idem", body: { status: "learned" } },
  ]);

  await section.getByRole("button", { name: 'Practice "Idempotency keys"' }).click();
  await expect(page).toHaveURL(new RegExp(`/review-session/${REVIEW_SESSION_ID}`));
  expect(calls.reviewSessions[0]).toMatchObject({ reviewItemIds: ["rv-idem"] });
  expect(unhandled.filter((path) => !path.includes("review-sessions/"))).toEqual(
    [],
  );
});

test.describe("on a phone", () => {
  const { defaultBrowserType: _browser, ...iPhone } = devices["iPhone 13"];
  test.use({ ...iPhone });

  test("the argument form returns the tab bar to the bottom after the keyboard closes", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const events = new EventTarget();
      const state = window as unknown as { __visualDelta: number };
      state.__visualDelta = 0;
      const viewport = {
        get height() {
          return window.innerHeight + state.__visualDelta;
        },
        get width() {
          return window.innerWidth;
        },
        offsetTop: 0,
        offsetLeft: 0,
        get pageTop() {
          return window.scrollY;
        },
        pageLeft: 0,
        scale: 1,
        addEventListener: events.addEventListener.bind(events),
        removeEventListener: events.removeEventListener.bind(events),
        dispatchEvent: events.dispatchEvent.bind(events),
      };
      Object.defineProperty(window, "visualViewport", {
        configurable: true,
        get: () => viewport,
      });
    });
    await openLoop(page, "/study/topic/rv-idem", { locale: "pt" });
    const setDelta = (delta: number) =>
      page.evaluate((value) => {
        (window as unknown as { __visualDelta: number }).__visualDelta = value;
        (window.visualViewport as unknown as EventTarget).dispatchEvent(
          new Event("resize"),
        );
      }, delta);

    const field = page.getByLabel("Resposta direta");
    await field.scrollIntoViewIfNeeded();
    await field.focus();
    await setDelta(-336);
    await expect(page.locator("html")).toHaveAttribute("data-keyboard-open");
    await field.fill("Cada requisição leva uma chave.");

    await field.blur();
    await setDelta(0);
    await expect(page.locator("html")).not.toHaveAttribute("data-keyboard-open");
    const tabBar = page.locator(".app-tab-bar");
    await expect(tabBar).toBeVisible();
    const viewport = page.viewportSize()!;
    await expect
      .poll(async () =>
        Math.round((await tabBar.boundingBox())!.y + (await tabBar.boundingBox())!.height),
      )
      .toBe(viewport.height);
  });
});
