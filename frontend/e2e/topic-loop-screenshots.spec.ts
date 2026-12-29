import { mkdirSync } from "node:fs";
import path from "node:path";

import { devices, expect, test, type Page } from "@playwright/test";

import { ORIGIN, stubApi } from "./helpers/api";
import { E2E_USER, signIn } from "./helpers/session";
import {
  studyRoadmapBackend,
  type TopicPracticeStub,
} from "./helpers/study-roadmap-backend";

// Screenshots of the topic learning loop for review (fictional data only).
// Skipped unless SHOT_DIR is set; SHOT_DEVICE picks iphone (WebKit),
// pixel (Chromium) or desktop.
//   SHOT_DIR=... SHOT_DEVICE=iphone npx playwright test topic-loop-screenshots

const SHOT_DIR = process.env.SHOT_DIR;
const DEVICE = (process.env.SHOT_DEVICE ?? "desktop") as
  | "iphone"
  | "pixel"
  | "desktop";

const { defaultBrowserType: _iphoneBrowser, ...iPhone } = devices["iPhone 13"];
const { defaultBrowserType: _pixelBrowser, ...pixel } = devices["Pixel 7"];

test.use(
  DEVICE === "iphone"
    ? { ...iPhone, browserName: "webkit", serviceWorkers: "block" }
    : DEVICE === "pixel"
      ? { ...pixel, browserName: "chromium", serviceWorkers: "block" }
      : {
          viewport: { width: 1440, height: 900 },
          browserName: "chromium",
          serviceWorkers: "block",
        },
);

test.skip(!SHOT_DIR, "screenshots only run with SHOT_DIR");

const PRACTICE: Record<"en" | "pt", TopicPracticeStub> = {
  en: {
    reviewSessionId: "review-maya-0",
    sessionStatus: "pending_review",
    skipped: false,
    turns: [
      {
        question: "How do you avoid charging a retried payment twice?",
        answer:
          "Each request carries an idempotency key. The server stores the key with the result and returns the same result on a retry. The trade-off is the storage for the keys, so they expire after a day.",
      },
    ],
    wentWell: ["You opened with a direct answer.", "You named the storage trade-off."],
    workOn: ["Say what happens when two retries arrive at the same time."],
    suggestedStatus: "learned",
    createdAt: "2026-12-28T10:00:00Z",
  },
  pt: {
    reviewSessionId: "review-maya-0",
    sessionStatus: "pending_review",
    skipped: false,
    turns: [
      {
        question: "Como você evita cobrar duas vezes um pagamento repetido?",
        answer:
          "Cada requisição leva uma chave de idempotência. O servidor guarda a chave com o resultado e devolve o mesmo resultado numa repetição. O trade-off é o espaço das chaves, então elas expiram em um dia.",
      },
    ],
    wentWell: ["Você começou com uma resposta direta.", "Citou o trade-off de armazenamento."],
    workOn: ["Diga o que acontece quando duas retentativas chegam juntas."],
    suggestedStatus: "learned",
    createdAt: "2026-12-28T10:00:00Z",
  },
};

const ARGUMENT = {
  en: {
    direct: "Each request carries an idempotency key the server stores with the result.",
    evidence: "In the checkout API I added keys after a gateway timeout charged a customer twice.",
    tradeOff: "Keys cost storage and need an expiry.",
    whenNot: "",
  },
  pt: {
    direct: "Cada requisição leva uma chave de idempotência que o servidor guarda com o resultado.",
    evidence: "Na API de checkout eu adicionei chaves depois que um timeout do gateway cobrou um cliente duas vezes.",
    tradeOff: "As chaves ocupam espaço e precisam expirar.",
    whenNot: "",
  },
};

async function open(
  page: Page,
  locale: "en" | "pt",
  url: string,
  options: { practice?: boolean; argument?: boolean } = {},
) {
  await signIn(page, { ...E2E_USER, interviewLocale: locale });
  await page.addInitScript(() => {
    localStorage.setItem("hone-pwa-install-dismissed-at", String(Date.now()));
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
  await page
    .context()
    .addCookies([{ name: "hone-site-locale", value: locale, url: ORIGIN }]);
  await stubApi(
    page,
    studyRoadmapBackend(
      locale,
      { reviewSessions: [], statusChanges: [] },
      {
        linked: true,
        practices: options.practice ? { "rv-idem": PRACTICE[locale] } : {},
        roadmaps: options.argument
          ? {
              "rv-idem": {
                done: {
                  watch: true,
                  understand: true,
                  notes: false,
                  alone: false,
                  practice: true,
                },
                notes: { definition: "", example: "", tradeOff: "" },
                argument: ARGUMENT[locale],
                updatedAt: "2026-12-28T09:00:00Z",
              },
            }
          : {},
      },
    ),
  );
  await page.goto(url);
}

async function shot(page: Page, name: string, fullPage = false) {
  const dir = SHOT_DIR!;
  mkdirSync(dir, { recursive: true });
  await page.waitForTimeout(300);
  await page.screenshot({
    path: path.join(dir, `${DEVICE}-${name}.png`),
    fullPage,
  });
}

// A few PT shots for the PR: the study card (desktop and iPhone), the topic
// page top (desktop), and on iPhone the comparison, the argument form and
// the question flashcard.
const locale = "pt";

test("study card", async ({ page }) => {
  await open(page, locale, "/study");
  const card = page.getByTestId("study-item-card").first();
  await expect(card).toBeVisible();
  if (DEVICE !== "desktop") {
    await card.evaluate((el) => {
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 72 });
    });
  }
  await shot(page, `${locale}-01-study-card`);
});

test("topic page top", async ({ page }) => {
  test.skip(DEVICE !== "desktop", "desktop only");
  await open(page, locale, "/study/topic/rv-idem");
  await expect(page.getByTestId("topic-question")).toBeVisible();
  await expect(page.getByTestId("topic-tips")).toBeVisible();
  await shot(page, `${locale}-02-topic-top`);
});

test("answer comparison, argument and question flashcard", async ({
  page,
}) => {
  test.skip(DEVICE === "desktop", "phone only");
  await open(page, locale, "/study/topic/rv-idem");
  await page.getByTestId("topic-compare").getByRole("button").click();
  await expect(page.getByTestId("topic-stronger-answer")).toBeVisible();
  await page.getByTestId("topic-compare").scrollIntoViewIfNeeded();
  await shot(page, `${locale}-03-compare-open`);

  const argument = page.getByTestId("topic-argument");
  const fields = argument.locator("textarea");
  await fields.nth(0).scrollIntoViewIfNeeded();
  await fields.nth(0).fill(ARGUMENT[locale].direct);
  await fields.nth(1).fill(ARGUMENT[locale].evidence);
  await fields.nth(1).blur();
  await expect(page.locator("html")).not.toHaveAttribute("data-keyboard-open");
  await argument.evaluate((el) => {
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 72 });
  });
  await shot(page, `${locale}-04-argument`);

  // Without a saved argument, the interviewer question is the first card.
  await open(page, locale, "/study/flashcards");
  await expect(page.getByTestId("flashcard-back").first()).toBeAttached();
  await page.keyboard.press("Space");
  // Let the flip animation finish before the capture.
  await page.waitForTimeout(900);
  await shot(page, `${locale}-05-question-flashcard`);
});
