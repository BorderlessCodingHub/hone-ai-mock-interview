import { readFileSync } from "node:fs";

import {
  devices,
  expect,
  test,
  type Locator,
  type Page,
} from "@playwright/test";

import { API, ORIGIN, apiHeaders, stubApi } from "./helpers/api";
import { createMayaBackend } from "./helpers/maya-backend";
import { signIn } from "./helpers/session";

// Previewing a résumé PDF, against a stubbed API (fictional data only): an
// uploaded one from the list (fetched with the session token) and a picked
// file before it is uploaded. pdf.js renders the pages to canvases, so this
// also proves its worker loads from a production build.

const RESUME_NAME = "maya-okafor-resume.pdf";
/**
 * pdf.js (~0.5 MB) and its worker (~1.3 MB) load on the first preview: a
 * cold start on a busy CI runner takes a few seconds.
 */
const OPENED = { timeout: 20_000 };
// The iPhone profile on the CI browser (Chromium).
const { defaultBrowserType: _browser, ...iPhone } = devices["iPhone 13"];
/** A fictional two-page résumé for Maya Okafor. */
const PDF = readFileSync(
  new URL("./fixtures/maya-okafor-resume.pdf", import.meta.url),
);

async function open(
  page: Page,
  { fileStatus = 200 }: { fileStatus?: number } = {},
) {
  await signIn(page);
  await page
    .context()
    .addCookies([{ name: "hone-site-locale", value: "en", url: ORIGIN }]);
  const unhandled = await stubApi(page, createMayaBackend());
  const fileRequests: (string | null)[] = [];
  // Registered last, so it answers before the JSON stub.
  await page.route(`${API}/api/resumes/*/file`, (route) => {
    if (route.request().method() === "OPTIONS") {
      return route.fulfill({ status: 204, headers: apiHeaders });
    }
    fileRequests.push(route.request().headers()["authorization"] ?? null);
    if (fileStatus !== 200) {
      return route.fulfill({
        status: fileStatus,
        headers: apiHeaders,
        json: { message: "Internal server error" },
      });
    }
    return route.fulfill({
      status: 200,
      headers: { ...apiHeaders, "content-type": "application/pdf" },
      body: PDF,
    });
  });
  await page.goto("/resumes");
  await expect(page.getByRole("heading", { name: "My resumes" })).toBeVisible();
  return { unhandled, fileRequests };
}

function viewer(page: Page) {
  return page.getByRole("dialog", { name: `Preview of ${RESUME_NAME}` });
}

/** The page's canvas once pdf.js drew it, with ink on it (not blank). */
async function expectRenderedPage(scope: Locator, pageNumber: number) {
  const sheet = scope.locator(`[data-pdf-page="${pageNumber}"][data-rendered]`);
  await expect(sheet.locator("canvas")).toHaveCount(1);
  const inked = await sheet.locator("canvas").evaluate((canvas) => {
    const element = canvas as HTMLCanvasElement;
    const context = element.getContext("2d")!;
    const { data } = context.getImageData(0, 0, element.width, element.height);
    let dark = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] < 128 && data[i + 3] > 0) dark++;
    }
    return { width: element.width, dark };
  });
  expect(inked.width).toBeGreaterThan(100);
  expect(inked.dark).toBeGreaterThan(100);
}

test.describe("résumé PDF preview", () => {
  // Route stubs do not see requests a service worker makes.
  test.use({ serviceWorkers: "block" });

  test("opens an uploaded résumé, pages through it and closes", async ({
    page,
  }) => {
    const { unhandled, fileRequests } = await open(page);

    await page.getByRole("button", { name: `Preview ${RESUME_NAME}` }).click();
    const dialog = viewer(page);
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("PDF · 2 pages")).toBeVisible(OPENED);
    await expect(dialog.getByText("1 / 2")).toBeVisible();
    await expectRenderedPage(dialog, 1);
    expect(fileRequests).toEqual(["Bearer e2e-token"]);

    // Scrolled to the end, the indicator follows and page 2 is drawn.
    await dialog
      .locator("[data-pdf-page='2']")
      .evaluate((element) => element.scrollIntoView({ block: "end" }));
    await expect(dialog.getByText("2 / 2")).toBeVisible();
    await expectRenderedPage(dialog, 2);

    await expect(
      dialog.getByRole("button", { name: "Download PDF" }),
    ).toBeVisible();

    await dialog.getByRole("button", { name: "Close preview" }).click();
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(/\/resumes$/);
    // The page behind is usable again.
    await expect(
      page.getByRole("button", { name: `Preview ${RESUME_NAME}` }),
    ).toBeFocused();
    expect(unhandled).toEqual([]);
  });

  test("the back button closes the viewer and stays on the page", async ({
    page,
  }) => {
    await open(page);
    await page.getByRole("button", { name: `Preview ${RESUME_NAME}` }).click();
    await expect(viewer(page).getByText("1 / 2")).toBeVisible(OPENED);

    await page.goBack();
    await expect(viewer(page)).toBeHidden();
    await expect(page).toHaveURL(/\/resumes$/);
    await expect(
      page.getByRole("heading", { name: "My resumes" }),
    ).toBeVisible();
  });

  test("shows a friendly error when the file does not load", async ({
    page,
  }) => {
    await open(page, { fileStatus: 500 });
    await page.getByRole("button", { name: `Preview ${RESUME_NAME}` }).click();
    const dialog = viewer(page);
    await expect(dialog.getByText("This PDF didn't open")).toBeVisible(OPENED);
    await expect(dialog.getByText("Internal server error")).toHaveCount(0);
    await expect(
      dialog.getByRole("button", { name: "Try again" }),
    ).toBeVisible();
  });

  test("is paused offline", async ({ page, context }) => {
    await open(page);
    await expect(
      page.getByRole("button", { name: `Preview ${RESUME_NAME}` }),
    ).toBeEnabled();
    await context.setOffline(true);
    await expect(
      page.getByRole("button", { name: `Preview ${RESUME_NAME}` }),
    ).toBeDisabled();
    await context.setOffline(false);
    await expect(
      page.getByRole("button", { name: `Preview ${RESUME_NAME}` }),
    ).toBeEnabled();
  });

  test("previews a picked PDF before it is uploaded", async ({ page }) => {
    const { unhandled, fileRequests } = await open(page);

    await page.locator("input[type=file]").setInputFiles({
      name: "maya-okafor-cv.pdf",
      mimeType: "application/pdf",
      buffer: PDF,
    });
    // The picker shows the first page as a thumbnail.
    await expect(
      page.locator("form [data-pdf-page='1'][data-rendered] canvas"),
    ).toHaveCount(1, OPENED);

    await page.getByRole("button", { name: /Preview PDF/ }).click();
    const dialog = page.getByRole("dialog", {
      name: "Preview of maya-okafor-cv.pdf",
    });
    await expect(dialog.getByText("1 / 2")).toBeVisible();
    await expectRenderedPage(dialog, 1);
    // Nothing to download yet, and nothing was fetched.
    await expect(
      dialog.getByRole("button", { name: "Download PDF" }),
    ).toHaveCount(0);

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(
      page.getByRole("button", { name: "Upload resume" }),
    ).toBeEnabled();
    expect(fileRequests).toEqual([]);
    expect(unhandled).toEqual([]);
  });

  test("offers no preview for a LaTeX file", async ({ page }) => {
    await open(page);
    await page.locator("input[type=file]").setInputFiles({
      name: "maya-okafor-cv.tex",
      mimeType: "application/x-tex",
      buffer: Buffer.from(
        "\\documentclass{article}\\begin{document}Maya\\end{document}",
      ),
    });
    await expect(
      page.getByText("Preview is available for PDF files only"),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /Preview PDF/ })).toHaveCount(
      0,
    );
  });
});

test.describe("résumé PDF preview on a phone", () => {
  test.use({ ...iPhone, serviceWorkers: "block" });

  test("covers the whole screen, tab bar included", async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: `Preview ${RESUME_NAME}` }).click();
    const dialog = viewer(page);
    await expect(dialog.getByText("1 / 2")).toBeVisible(OPENED);
    await expectRenderedPage(dialog, 1);

    const viewport = page.viewportSize()!;
    const sheet = await dialog.evaluate((element) =>
      element.getBoundingClientRect().toJSON(),
    );
    expect(Math.round(sheet.top)).toBe(0);
    expect(Math.round(sheet.bottom)).toBe(viewport.height);
    expect(Math.round(sheet.width)).toBe(viewport.width);

    // A tap where the floating tab bar sits lands in the viewer, and the
    // page indicator rests above the bottom edge.
    const pill = await page
      .locator("[data-tab-pill]")
      .evaluate((element) => element.getBoundingClientRect().toJSON());
    const hit = await page.evaluate(
      ({ x, y }) =>
        !!document.elementFromPoint(x, y)?.closest("[data-pdf-viewer]"),
      { x: pill.left + pill.width / 2, y: pill.top + pill.height / 2 },
    );
    expect(hit).toBe(true);
    const indicator = await dialog
      .locator("[data-page-indicator]")
      .evaluate((element) => element.getBoundingClientRect().toJSON());
    expect(indicator.bottom).toBeLessThan(viewport.height);

    await dialog.getByRole("button", { name: "Close preview" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator("[data-tab-pill]")).toBeVisible();
  });
});
