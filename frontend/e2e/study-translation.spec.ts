import { expect, test, type Page } from "@playwright/test";

import { API, ORIGIN, apiHeaders, stubApi } from "./helpers/api";
import { signIn } from "./helpers/session";

// Switching the app language re-fetches the study items in the new language
// (the API translates them in the request). While that is in flight each
// card shows a placeholder and a "Translating…" tag; then the translated
// text replaces it. Stubbed API, fictional data only.

const NOW = "2026-12-01T12:00:00.000Z";

type Copy = { topic: string; angle: string; description: string };

const ITEMS: { id: string; en: Copy; pt: Copy }[] = [
  {
    id: "review-1",
    en: {
      topic: "Measuring performance improvements",
      angle: "Before and after latency",
      description:
        "Quantify a performance win with before/after latency percentiles and the traffic it was measured under.",
    },
    pt: {
      topic: "Medir ganhos de desempenho",
      angle: "Latência antes e depois",
      description:
        "Quantifique um ganho de desempenho com percentis de latência antes/depois e o tráfego em que foi medido.",
    },
  },
  {
    id: "review-2",
    en: {
      topic: "Caching strategy",
      angle: "Invalidation trade-offs",
      description:
        "Explain when the cache is invalidated and what a stale read costs the user.",
    },
    pt: {
      topic: "Estratégia de cache",
      angle: "Trade-offs de invalidação",
      description:
        "Explique quando o cache é invalidado e quanto uma leitura desatualizada custa ao usuário.",
    },
  },
  {
    id: "review-3",
    en: {
      topic: "Background jobs",
      angle: "Retries and idempotency",
      description:
        "Describe how a failed job is retried without charging or emailing twice.",
    },
    pt: {
      topic: "Jobs em segundo plano",
      angle: "Retentativas e idempotência",
      description:
        "Descreva como um job que falhou é refeito sem cobrar ou enviar e-mail duas vezes.",
    },
  },
];

function reviewItems(locale: "en" | "pt") {
  return ITEMS.map((item, index) => ({
    id: item.id,
    sessionId: "session-1",
    ...item[locale],
    priority: index === 0 ? "high" : "medium",
    status: "active",
    learnedAt: null,
    createdAt: NOW,
    updatedAt: NOW,
  }));
}

const quota = { used: 0, limit: 5, remaining: 5, retryAfterSeconds: null };

/** The rest of the Study page's calls, in any language. */
async function stubStudyApi(page: Page) {
  return stubApi(page, ({ method, path }) => {
    switch (`${method} ${path}`) {
      case "GET /api/users/me":
        return { json: { interviewLocale: "en", hasCompletedTutorial: true } };
      case "GET /api/session-quota":
        return { json: { practice: quota, study: quota } };
      case "GET /api/resumes/":
        return { json: { resumes: [] } };
      case "GET /api/weak-answers":
        return { json: { weakAnswers: [] } };
      case "GET /api/review-sessions":
        return { json: { sessions: [], page: 1, limit: 20, hasMore: false } };
      default:
        return undefined;
    }
  });
}

/**
 * Answers the review items in the language the request asks for. Portuguese
 * answers wait for `release()` (or fail with `ptStatus`), so the test can look
 * at the page while the translation is in flight.
 */
async function stubReviewItems(page: Page, ptStatus = 200) {
  let release!: () => void;
  const ptGate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let ptRequests = 0;
  await page.route(`${API}/api/review-items**`, async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") {
      return route.fulfill({ status: 204, headers: apiHeaders });
    }
    const locale = (await request.headerValue("x-hone-locale")) ?? "en";
    if (locale === "pt") {
      ptRequests += 1;
      await ptGate;
      if (ptStatus !== 200) {
        return route.fulfill({
          status: ptStatus,
          headers: apiHeaders,
          json: { message: "Internal server error" },
        });
      }
    }
    return route.fulfill({
      headers: apiHeaders,
      json: { reviewItems: reviewItems(locale === "pt" ? "pt" : "en") },
    });
  });
  return { release, ptRequests: () => ptRequests };
}

async function openStudyInEnglish(page: Page) {
  await page
    .context()
    .addCookies([{ name: "hone-site-locale", value: "en", url: ORIGIN }]);
  await signIn(page);
  await page.goto("/study");
  await expect(
    page.getByRole("heading", { name: ITEMS[0].en.angle }),
  ).toBeVisible();
}

const cards = (page: Page) =>
  page.locator("main li").filter({
    has: page.getByRole("button", { name: /practice|praticar/i }),
  });

test.describe("study items after a language switch", () => {
  // Route stubs do not see requests a service worker makes.
  test.use({ serviceWorkers: "block", viewport: { width: 1440, height: 900 } });

  test("show a translating state on each card, then the translated text", async ({
    page,
  }) => {
    const unhandled = await stubStudyApi(page);
    const translation = await stubReviewItems(page);
    await openStudyInEnglish(page);

    const before = await cards(page).first().boundingBox();
    await page.getByRole("button", { name: "Português (Brasil)" }).click();

    // In flight: every card is busy, tagged and keeps its size; the old text
    // is hidden under the placeholder and the actions wait.
    await expect(page.getByTestId("translating-badge")).toHaveCount(3);
    await expect(page.getByText("Traduzindo…").first()).toBeVisible();
    await expect(cards(page).first()).toHaveAttribute("aria-busy", "true");
    await expect(page.getByTestId("translation-skeleton")).toHaveCount(3);
    await expect(
      page
        .getByRole("status")
        .filter({ hasText: "Traduzindo itens de estudo" }),
    ).toHaveCount(1);
    await expect(
      cards(page)
        .first()
        .getByRole("button", { name: /praticar/i }),
    ).toBeDisabled();
    const during = await cards(page).first().boundingBox();
    expect(during?.height).toBeCloseTo(before?.height ?? 0, 0);
    expect(translation.ptRequests()).toBeGreaterThan(0);

    translation.release();

    await expect(
      page.getByRole("heading", { name: ITEMS[0].pt.angle }),
    ).toBeVisible();
    await expect(page.getByText(ITEMS[1].pt.description)).toBeVisible();
    await expect(page.getByTestId("translating-badge")).toHaveCount(0);
    await expect(page.getByTestId("translation-skeleton")).toHaveCount(0);
    await expect(page.locator("main li[aria-busy]")).toHaveCount(0);
    await expect(
      cards(page)
        .first()
        .getByRole("button", { name: /praticar/i }),
    ).toBeEnabled();
    expect(unhandled).toEqual([]);
  });

  test("keep the original text with a note when the translation fails", async ({
    page,
  }) => {
    // The query retries a failed load three times with backoff.
    test.slow();
    const unhandled = await stubStudyApi(page);
    const translation = await stubReviewItems(page, 500);
    translation.release();
    await openStudyInEnglish(page);

    await page.getByRole("button", { name: "Português (Brasil)" }).click();

    await expect(page.getByText("Mostrando o texto original")).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText("Internal server error")).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: ITEMS[0].en.angle }),
    ).toBeVisible();
    await expect(page.getByTestId("translating-badge")).toHaveCount(0);
    await expect(
      cards(page)
        .first()
        .getByRole("button", { name: /praticar/i }),
    ).toBeEnabled();
    expect(unhandled).toEqual([]);
  });
});
