import { expect, test, type Page } from "@playwright/test";

import { ORIGIN, stubApi } from "./helpers/api";
import { signIn } from "./helpers/session";

// The feedback page against a stubbed API (fictional data only).

const RESUME = "maya-okafor-cv.pdf";

function session(
  id: string,
  level: "entry" | "mid" | "senior",
  createdAt: string,
  turnCount: number,
  endedEarly: boolean,
  reviewGenerationStatus: "ready" | "pending" = "ready",
) {
  return {
    id,
    resumeId: "resume-1",
    resumeName: RESUME,
    level,
    turnCount,
    maxTurns: 6,
    isFinished: true,
    hasJobDescription: false,
    createdAt,
    reviewGenerationStatus,
    reviewGenerationError: null,
    endedEarly,
  };
}

const sessions = [
  session("s1", "mid", "2025-12-09T14:32:00", 6, false),
  session("s2", "senior", "2025-12-07T09:05:00", 4, true),
];

async function openFeedback(
  page: Page,
  list: ReturnType<typeof session>[] = sessions,
  locale: "en" | "pt" = "en",
) {
  await signIn(page);
  await page
    .context()
    .addCookies([{ name: "hone-site-locale", value: locale, url: ORIGIN }]);
  await stubApi(page, ({ path }) => {
    if (path === "/api/interview/sessions") {
      return { json: { sessions: list, page: 1, limit: 20, hasMore: false } };
    }
    const detail = list.find(
      (item) => path === `/api/interview/sessions/${item.id}`,
    );
    if (detail) return { json: detail };
    if (path.endsWith("/messages")) {
      return {
        json: {
          messages: [
            {
              id: "m1",
              role: "ai",
              content: "Solid answers overall.",
              createdAt: "2025-12-09T14:40:00Z",
            },
          ],
          hasMore: false,
        },
      };
    }
    if (path === "/api/review-items") return { json: { reviewItems: [] } };
    return undefined;
  });
  await page.goto("/feedback");
}

test("each report names what it is, with the resume as a secondary line", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openFeedback(page);

  const list = page.locator("#feedback-report-list");
  await expect(list.getByText("Mock interview · Mid")).toBeVisible();
  await expect(list.getByText("Mock interview · Senior")).toBeVisible();
  await expect(
    list.getByText("Dec 9, 2025 · 2:32 PM · 6 questions"),
  ).toBeVisible();
  await expect(list.getByText(`Resume: ${RESUME}`)).toHaveCount(2);
  await expect(list.getByTestId("completed-badge")).toHaveCount(1);
  await expect(list.getByTestId("ended-early-badge")).toHaveCount(1);
  await expect(
    list.getByRole("button", { name: /^Delete feedback/ }),
  ).toHaveCount(2);

  // The detail header repeats the title and subtitle of the selected item.
  await expect(
    page.getByRole("heading", { level: 2, name: "Mock interview · Mid" }),
  ).toBeVisible();
  await expect(
    page.getByText("Dec 9, 2025, 2:32 PM · 6 questions"),
  ).toBeVisible();

  // Selecting another item swaps the detail.
  await list.getByText("Mock interview · Senior").click();
  await expect(
    page.getByRole("heading", { level: 2, name: "Mock interview · Senior" }),
  ).toBeVisible();
});

test("the phone list shows the same titles", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openFeedback(page);

  await page.locator('button[aria-controls="feedback-report-list"]').click();
  const list = page.locator("#feedback-report-list");
  await expect(list.getByText("Mock interview · Mid")).toBeVisible();
  await expect(list.getByText(`Resume: ${RESUME}`).first()).toBeVisible();
  const box = await list.boundingBox();
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
});

test.describe("study topics still being generated", () => {
  const pending = [
    session("s1", "mid", "2025-12-09T14:32:00", 6, false, "pending"),
  ];

  test("shows a generating note instead of the empty state", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openFeedback(page, pending);

    await expect(
      page.getByText(
        "Your study topics are being generated. They’ll be ready in a moment.",
      ),
    ).toBeVisible();
    await expect(page.getByText("No study topics generated")).toHaveCount(0);
  });

  test("shows the Portuguese note on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openFeedback(page, pending, "pt");

    await expect(
      page.getByText(
        "Seus tópicos de estudo estão sendo gerados. Ficam prontos em instantes.",
      ),
    ).toBeVisible();
  });

  test("shows the empty state once generation is done", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openFeedback(page);

    await expect(page.getByText("No study topics generated")).toBeVisible();
    await expect(page.getByText(/being generated/)).toHaveCount(0);
  });
});
