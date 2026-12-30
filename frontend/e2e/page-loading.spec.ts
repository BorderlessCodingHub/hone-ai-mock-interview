import { expect, test, type Page } from "@playwright/test";

import { ORIGIN, stubApi } from "./helpers/api";
import { createMayaBackend } from "./helpers/maya-backend";
import { signIn } from "./helpers/session";

// Pages wait on the API behind the shared loader (the Hone mark and a
// label, as in the résumé PDF preview), then swap it for the content.
// The stubbed API is held back like a slow network; fictional data only.

const DELAY_MS = 1_200;

test.beforeEach(async ({ page }) => {
  await signIn(page);
  await page
    .context()
    .addCookies([{ name: "hone-site-locale", value: "en", url: ORIGIN }]);
  await stubApi(page, createMayaBackend(), { delayMs: DELAY_MS });
});

const pages: {
  path: string;
  label: string;
  ready: (page: Page) => ReturnType<Page["getByRole"]>;
}[] = [
  {
    path: "/dashboard",
    label: "Loading your dashboard…",
    ready: (page) => page.getByRole("heading", { name: "Recent sessions" }),
  },
  {
    path: "/feedback",
    label: "Loading feedbacks…",
    ready: (page) => page.getByRole("heading", { name: "Feedback", level: 1 }),
  },
  {
    path: "/resumes",
    label: "Loading resumes…",
    ready: (page) =>
      page.getByRole("button", { name: /maya-okafor-resume\.pdf/ }).first(),
  },
];

for (const { path, label, ready } of pages) {
  test(`${path} shows the shared loader until the data arrives`, async ({
    page,
  }) => {
    await page.goto(path);

    const loader = page
      .locator("[data-app-loading]:visible")
      .filter({ hasText: label });
    await expect(loader).toBeVisible();
    await expect(loader).toHaveAttribute("role", "status");
    await expect(loader).toHaveAttribute("aria-busy", "true");
    await expect(loader.locator("img")).toBeVisible();

    await expect(ready(page)).toBeVisible({ timeout: 10_000 });
    await expect(page.locator("[data-app-loading]")).toHaveCount(0);
  });
}
