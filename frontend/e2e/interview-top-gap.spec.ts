import { expect, test, type Page } from "@playwright/test";

import { ORIGIN, stubApi } from "./helpers/api";
import { createMayaBackend, LIVE_SESSION_ID } from "./helpers/maya-backend";
import { signIn } from "./helpers/session";

// Following new messages must scroll only the chat list, never the page or
// the shell: that pushed the pinned question and the practice panel above
// the screen on desktop (fictional data only).

const LIVE_PATH = `/practice?sessionId=${LIVE_SESSION_ID}`;
const SHOTS = process.env.E2E_SHOTS_DIR;

async function open(page: Page) {
  await signIn(page);
  await page.addInitScript(() => {
    localStorage.setItem("hone-pwa-install-dismissed-at", String(Date.now()));
  });
  await page
    .context()
    .addCookies([{ name: "hone-site-locale", value: "pt", url: ORIGIN }]);
  await stubApi(page, createMayaBackend());
  await page.goto(LIVE_PATH);
}

/** How far the page and every scrollable ancestor of the chat moved. */
const ancestorScroll = (page: Page) =>
  page.locator("[data-pinned-question]").evaluate((el) => {
    let total = window.scrollY;
    for (let node = el.parentElement; node; node = node.parentElement) {
      if (node.querySelector("[data-chat-composer]")) total += node.scrollTop;
    }
    return total;
  });

for (const viewport of [
  // A short laptop window is where the shell overflowed and got scrolled.
  { width: 1600, height: 760 },
  { width: 1440, height: 900 },
  { width: 1024, height: 700 },
]) {
  test.describe(`interview top spacing ${viewport.width}`, () => {
    test.use({ serviceWorkers: "block", viewport });

    test("keeps the pinned question and the panel on screen", async ({
      page,
    }) => {
      await open(page);
      const pinned = page.locator("[data-pinned-question]");
      // Generous: the chat waits on sessions, résumés and messages.
      await expect(pinned).toBeVisible({ timeout: 15_000 });
      await expect(page.locator("[data-chat-composer]").first()).toBeVisible();
      // Let the list follow its newest message.
      await page.waitForTimeout(1200);

      expect(await ancestorScroll(page)).toBe(0);
      const box = await pinned.boundingBox();
      expect(box?.y ?? -1).toBeGreaterThanOrEqual(8);
      const panelBox = await page.locator("#practice-panel").boundingBox();
      expect(panelBox?.y ?? -1).toBeGreaterThanOrEqual(0);

      if (SHOTS) {
        await page.screenshot({
          path: `${SHOTS}/interview-top-${viewport.width}x${viewport.height}.png`,
        });
      }
    });
  });
}
