import { devices, expect, test, type Page } from "@playwright/test";

import { stubApi } from "./helpers/api";
import { createMayaBackend, LIVE_SESSION_ID } from "./helpers/maya-backend";
import { signIn } from "./helpers/session";

// The floating tab bar on a phone in a browser tab, against a stubbed API
// (fictional data only): it rests above the bottom edge, never covers the
// page's last item or a chat composer, steps aside for the keyboard and
// comes back to the bottom once it closes.

// The iPhone profile on the CI browser (Chromium): the shell's phone layout
// only depends on the viewport, touch and the browser display mode.
const { defaultBrowserType: _browser, ...iPhone } = devices["iPhone 13"];

/** The pill's margin above the bottom edge (pb-2; no inset in Chromium). */
const BOTTOM_MARGIN = 8;

async function open(page: Page, path: string) {
  await signIn(page);
  await page.addInitScript(() => {
    // iOS only shrinks the visual viewport for the keyboard: a visual
    // viewport the test can drive.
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
    // Keep the install banner out of the way of the measurements.
    localStorage.setItem("hone-pwa-install-dismissed-at", String(Date.now()));
  });
  const unhandled = await stubApi(page, createMayaBackend());
  await page.goto(path);
  return unhandled;
}

async function setVisualDelta(page: Page, delta: number) {
  await page.evaluate((value) => {
    (window as unknown as { __visualDelta: number }).__visualDelta = value;
    (window.visualViewport as unknown as EventTarget).dispatchEvent(
      new Event("resize"),
    );
  }, delta);
}

function box(page: Page, selector: string) {
  return page
    .locator(selector)
    .evaluate((element) =>
      element.getBoundingClientRect().toJSON(),
    ) as Promise<{
    top: number;
    bottom: number;
    left: number;
    right: number;
  }>;
}

test.describe("floating tab bar on a phone", () => {
  // Route stubs do not see requests a service worker makes.
  test.use({ ...iPhone, serviceWorkers: "block" });

  test("floats above the bottom edge and clears the page's last item", async ({
    page,
  }) => {
    const unhandled = await open(page, "/dashboard");
    const nav = page.getByRole("navigation", { name: "Main sections" });
    await expect(nav.getByRole("link", { name: "Dashboard" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    const viewport = page.viewportSize()!;

    const pill = await box(page, "[data-tab-pill]");
    expect(Math.round(pill.bottom)).toBe(viewport.height - BOTTOM_MARGIN);
    expect(pill.left).toBeGreaterThanOrEqual(16);
    expect(pill.right).toBeLessThanOrEqual(viewport.width - 16);

    // Scrolled to the end, the page's last item sits fully above the pill.
    await expect(page.getByText("Continue").first()).toBeVisible();
    await page.evaluate(() =>
      window.scrollTo(0, document.documentElement.scrollHeight),
    );
    await expect
      .poll(() =>
        page.evaluate(() => {
          const main = document.querySelector(".app-shell-main")!;
          const items = main.querySelectorAll("a, button, p, li");
          const visible = [...items].filter(
            (item) => item.getBoundingClientRect().height > 0,
          );
          const last = visible[visible.length - 1].getBoundingClientRect();
          const pill = document
            .querySelector("[data-tab-pill]")!
            .getBoundingClientRect();
          return last.bottom <= pill.top && last.bottom > 0;
        }),
      )
      .toBe(true);
    expect(unhandled).toEqual([]);
  });

  test("moves the active blob to the tab that was tapped", async ({ page }) => {
    await open(page, "/dashboard");
    const nav = page.getByRole("navigation", { name: "Main sections" });
    const study = nav.getByRole("link", { name: "Study" });

    await study.click();
    await expect(page).toHaveURL(/\/study$/);
    await expect(study).toHaveAttribute("aria-current", "page");
    await expect
      .poll(async () => {
        const blob = await box(page, "[data-tab-blob]");
        const tab = await study.evaluate((element) =>
          element.getBoundingClientRect().toJSON(),
        );
        return Math.round(
          Math.abs((blob.left + blob.right) / 2 - (tab.left + tab.right) / 2),
        );
      })
      .toBeLessThanOrEqual(1);
  });

  test("keeps the composer above it and returns after the keyboard closes", async ({
    page,
  }) => {
    await open(page, `/practice?sessionId=${LIVE_SESSION_ID}`);
    const tabBar = page.locator(".app-tab-bar");
    const field = page.locator("[data-chat-composer] textarea");
    await expect(field).toBeVisible();
    const viewport = page.viewportSize()!;

    const composer = await box(page, "[data-chat-composer]");
    const pill = await box(page, "[data-tab-pill]");
    expect(composer.bottom).toBeLessThanOrEqual(pill.top);

    // Keyboard up: the tab bar steps aside.
    await field.focus();
    await setVisualDelta(page, -336);
    await expect(page.locator("html")).toHaveAttribute("data-keyboard-open");
    await expect(tabBar).toBeHidden();

    // Keyboard down: the pill is back at the bottom, with no gap under it.
    await field.blur();
    await setVisualDelta(page, 0);
    await expect(page.locator("html")).not.toHaveAttribute(
      "data-keyboard-open",
    );
    await expect(tabBar).toBeVisible();
    await expect
      .poll(async () => Math.round((await box(page, ".app-tab-bar")).bottom))
      .toBe(viewport.height);
    await expect
      .poll(async () => Math.round((await box(page, "[data-tab-pill]")).bottom))
      .toBe(viewport.height - BOTTOM_MARGIN);
  });

  test("ends the installed app's page above it too", async ({ page }) => {
    await open(page, "/dashboard");
    await expect(page.getByText("Continue").first()).toBeVisible();
    // Playwright cannot emulate display-mode: switching the browser-tab
    // rules off leaves the installed app's locked, inner-scrolling shell.
    await page.evaluate(() => {
      const walk = (rules: CSSRuleList) => {
        for (const rule of Array.from(rules)) {
          if (
            rule instanceof CSSMediaRule &&
            rule.media.mediaText.includes("display-mode: browser")
          ) {
            rule.media.mediaText = rule.media.mediaText.replace(
              "display-mode: browser",
              "display-mode: fullscreen",
            );
          }
          if ("cssRules" in rule) walk((rule as CSSGroupingRule).cssRules);
        }
      };
      for (const sheet of Array.from(document.styleSheets))
        walk(sheet.cssRules);
    });
    const viewport = page.viewportSize()!;
    await expect
      .poll(async () => Math.round((await box(page, "[data-tab-pill]")).bottom))
      .toBe(viewport.height - BOTTOM_MARGIN);

    // The page scrolls inside main, behind the pill, and ends above it.
    await page
      .locator(".app-shell-main")
      .evaluate((main) => main.scrollTo(0, main.scrollHeight));
    await expect
      .poll(() =>
        page.evaluate(() => {
          const main = document.querySelector(".app-shell-main")!;
          const bottom = main.getBoundingClientRect().bottom;
          const items = [...main.querySelectorAll("a, button, p, li")].filter(
            (item) => item.getBoundingClientRect().height > 0,
          );
          const last = items[items.length - 1].getBoundingClientRect();
          const pill = document
            .querySelector("[data-tab-pill]")!
            .getBoundingClientRect();
          return {
            behind: Math.round(bottom) === window.innerHeight,
            clear: last.bottom <= pill.top,
          };
        }),
      )
      .toEqual({ behind: true, clear: true });
  });
});
