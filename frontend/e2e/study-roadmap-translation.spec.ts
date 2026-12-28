import { expect, test, type Page } from "@playwright/test";

import { API, ORIGIN, apiHeaders, stubApi } from "./helpers/api";
import { E2E_USER, signIn } from "./helpers/session";
import { studyRoadmapBackend } from "./helpers/study-roadmap-backend";

// The roadmap shows a topic in the app language: the API translates the
// review items per request (X-Hone-Locale), so a topic generated in
// Portuguese reads in English in an English app, search query included.
// Stubbed API, fictional data only.

test.use({ serviceWorkers: "block" });

const ITEM_ID = "rv-idem";

const COPY = {
  // As stored: generated in a Portuguese interview.
  pt: {
    topic: "Idempotência",
    angle: "Chaves de idempotência",
    description:
      "Você disse que retentar era seguro, mas não explicou como detectar um pagamento repetido.",
  },
  // What the API returns for an English UI.
  en: {
    topic: "Idempotency",
    angle: "Idempotency keys",
    description:
      "You said retries were safe but couldn't explain how a repeated payment request is detected.",
  },
};

function items(locale: "en" | "pt") {
  return [
    {
      id: ITEM_ID,
      sessionId: "session-maya",
      ...COPY[locale],
      priority: "high",
      status: "active",
      learnedAt: null,
      createdAt: "2026-12-18T12:00:00Z",
      updatedAt: "2026-12-18T12:00:00Z",
    },
  ];
}

/**
 * Answers the review items in the language the request asks for. English
 * answers wait for `release()` when `gateEnglish` is set, so the test can
 * look at the page while the translation is in flight.
 */
async function stubTranslatedItems(page: Page, gateEnglish = false) {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = gateEnglish ? resolve : () => undefined;
    if (!gateEnglish) resolve();
  });
  const locales: string[] = [];
  await page.route(`${API}/api/review-items**`, async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") {
      return route.fulfill({ status: 204, headers: apiHeaders });
    }
    const locale = (await request.headerValue("x-hone-locale")) ?? "en";
    locales.push(locale);
    if (locale === "en") await gate;
    return route.fulfill({
      headers: apiHeaders,
      json: { reviewItems: items(locale === "pt" ? "pt" : "en") },
    });
  });
  return { release, locales };
}

async function open(page: Page, locale: "en" | "pt") {
  await signIn(page, { ...E2E_USER, interviewLocale: locale });
  await page
    .context()
    .addCookies([{ name: "hone-site-locale", value: locale, url: ORIGIN }]);
  // The rest of the API; the item route above is matched first.
  await stubApi(page, studyRoadmapBackend(locale));
}

const youtubeHref = (query: string) =>
  `https://www.youtube.com/results?${new URLSearchParams({ search_query: query })}`;

test("an English app shows a Portuguese topic in English, search included", async ({
  page,
}) => {
  await open(page, "en");
  const translation = await stubTranslatedItems(page);
  await page.goto(`/study/topic/${ITEM_ID}`);

  await expect(
    page.getByRole("heading", { level: 1, name: COPY.en.angle }),
  ).toBeVisible();
  await expect(page.getByText(COPY.en.description)).toBeVisible();
  await expect(page.getByText(COPY.pt.description)).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: /Search on YouTube/ }),
  ).toHaveAttribute(
    "href",
    youtubeHref("Idempotency Idempotency keys explained"),
  );
  expect(translation.locales).toContain("en");
  expect(translation.locales).not.toContain("pt");
});

test("switching to English translates the roadmap in place", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "pt");
  const translation = await stubTranslatedItems(page, true);
  await page.goto(`/study/topic/${ITEM_ID}`);
  await expect(
    page.getByRole("heading", { level: 1, name: COPY.pt.angle }),
  ).toBeVisible();

  await page.getByRole("button", { name: "English" }).click();

  // In flight: the old text is covered and the topic's actions wait.
  await expect(page.getByTestId("translating-badge")).toBeVisible();
  await expect(page.getByTestId("translation-skeleton").first()).toBeVisible();
  await expect(
    page.getByRole("button", { name: `Practice "${COPY.pt.angle}"` }),
  ).toBeDisabled();

  translation.release();

  await expect(
    page.getByRole("heading", { level: 1, name: COPY.en.angle }),
  ).toBeVisible();
  await expect(page.getByText(COPY.en.description)).toBeVisible();
  await expect(page.getByTestId("translating-badge")).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: /Search on YouTube/ }),
  ).toHaveAttribute(
    "href",
    youtubeHref("Idempotency Idempotency keys explained"),
  );
  await expect(
    page.getByRole("button", { name: `Practice "${COPY.en.angle}"` }),
  ).toBeEnabled();
});
