import { devices, expect, test, type Page } from "@playwright/test";

// A study review session on a phone in a browser tab, against a stubbed API
// (the build points at an unreachable server; fictional data only).

const API = "http://localhost:3999";
const ORIGIN = "http://localhost:3100";
const SESSION_ID = "0b6f9a52-3c1e-4d7a-9f40-5e2b8c7d1a90";
const QUESTION =
  "How did you check that the AI feedback was useful and specific, and which results made you keep or change the feature?";

// The iPhone profile on the CI browser (Chromium): the shell's phone layout
// only depends on the viewport, touch and the browser display mode.
const { defaultBrowserType: _browser, ...iPhone } = devices["iPhone 13"];

const session = {
  id: SESSION_ID,
  status: "in_progress",
  interviewLocale: "en",
  items: [
    {
      id: "item-1",
      reviewItemId: "review-1",
      topic: "AI feedback",
      angle: "metrics",
      currentPriority: "high",
      suggestedStatus: null,
      suggestedPriority: null,
      confirmedStatus: null,
      confirmedPriority: null,
      turns: [],
      wentWell: [],
      workOn: [],
    },
  ],
};

/** The opening turn: topic 1 of 1, question 1 of 3. */
function firstQuestionStream(): string {
  const meta = {
    reviewSessionItemId: "item-1",
    itemIndex: 0,
    totalItems: 1,
    turnsCompleted: 0,
    questionsPerItem: 3,
    status: "in_progress",
  };
  return [
    `event: meta\ndata: ${JSON.stringify(meta)}\n\n`,
    `event: token\ndata: ${JSON.stringify({ content: QUESTION })}\n\n`,
    "data: [DONE]\n\n",
  ].join("");
}

async function openReviewSession(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem("hone_access_token", "e2e-token");
    localStorage.setItem(
      "hone_user",
      JSON.stringify({
        id: "user-e2e",
        name: "Maya Okafor",
        email: "maya.okafor@example.com",
        interviewLocale: "en",
        hasCompletedTutorial: true,
      }),
    );

    // iOS only shrinks the visual viewport for the keyboard, and grows it
    // when its toolbars collapse: a visual viewport the test can drive.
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

  await page.route(`${API}/**`, (route) => {
    const request = route.request();
    const headers = {
      "access-control-allow-origin": ORIGIN,
      "access-control-allow-credentials": "true",
      "access-control-allow-headers":
        "authorization, content-type, x-hone-locale",
      "access-control-allow-methods": "GET, POST, PATCH, DELETE, OPTIONS",
    };
    if (request.method() === "OPTIONS") {
      return route.fulfill({ status: 204, headers });
    }
    const path = new URL(request.url()).pathname;
    if (path === `/api/review-sessions/${SESSION_ID}/stream`) {
      return route.fulfill({
        status: 200,
        headers: { ...headers, "content-type": "text/event-stream" },
        body: firstQuestionStream(),
      });
    }
    if (path === `/api/review-sessions/${SESSION_ID}`) {
      return route.fulfill({ status: 200, headers, json: session });
    }
    return route.fulfill({ status: 200, headers, json: {} });
  });

  await page.goto(`/review-session/${SESSION_ID}`);
  await expect(page.locator("[data-pinned-question]")).toContainText(QUESTION);
}

/** Moves the visual viewport's bottom edge by `delta` px and reports it. */
async function setVisualDelta(page: Page, delta: number) {
  await page.evaluate((value) => {
    (window as unknown as { __visualDelta: number }).__visualDelta = value;
    (window.visualViewport as unknown as EventTarget).dispatchEvent(
      new Event("resize"),
    );
  }, delta);
}

test.describe("review session on a phone", () => {
  // Route stubs do not see requests a service worker makes.
  test.use({ ...iPhone, serviceWorkers: "block" });

  test("shows the current question once, in the pinned card", async ({
    page,
  }) => {
    await openReviewSession(page);

    await expect(page.getByText(QUESTION)).toHaveCount(1);
    await expect(
      page.locator("[data-pinned-question]").getByText(QUESTION),
    ).toBeVisible();
  });

  test("keeps the tab bar at the bottom after the keyboard closes", async ({
    page,
  }) => {
    await openReviewSession(page);
    const tabBar = page.locator(".app-tab-bar");
    const field = page.locator("[data-chat-composer] textarea");

    // Keyboard up: the visual viewport shrinks and the tab bar steps aside.
    await field.focus();
    await setVisualDelta(page, -336);
    await expect(page.locator("html")).toHaveAttribute("data-keyboard-open");
    await expect(tabBar).toBeHidden();

    // Keyboard down, with the toolbars left collapsed: the visible area is
    // now taller than the page's floor (100svh).
    await field.blur();
    await setVisualDelta(page, 120);
    await expect(page.locator("html")).not.toHaveAttribute(
      "data-keyboard-open",
    );
    await expect(tabBar).toBeVisible();

    await expect
      .poll(() => tabBar.evaluate((bar) => bar.getBoundingClientRect().bottom))
      .toBe(page.viewportSize()?.height);
    // WebKit places the fixed tab bar at the document's end when the
    // document is shorter than the screen: the page must fill it.
    await expect
      .poll(() =>
        page.evaluate(() => ({
          page: document.documentElement.scrollHeight,
          visible: Math.round(window.visualViewport?.height ?? 0),
        })),
      )
      .toEqual({
        page: (page.viewportSize()?.height ?? 0) + 120,
        visible: (page.viewportSize()?.height ?? 0) + 120,
      });
  });
});
