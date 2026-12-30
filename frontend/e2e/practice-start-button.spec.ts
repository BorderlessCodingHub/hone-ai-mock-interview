import { expect, test } from "@playwright/test";

import { ORIGIN, stubApi } from "./helpers/api";
import { createMayaBackend, LIVE_SESSION_ID } from "./helpers/maya-backend";
import { signIn } from "./helpers/session";

// On a short laptop screen the "New practice" button sat below the fold of
// the practice panel. It now sticks to the panel's bottom edge (fictional
// data only).

const SHOTS = process.env.E2E_SHOTS_DIR;

for (const viewport of [
  { width: 1600, height: 760 },
  { width: 1440, height: 900 },
  { width: 1024, height: 700 },
]) {
  test.describe(`practice start button ${viewport.width}x${viewport.height}`, () => {
    test.use({ serviceWorkers: "block", viewport });

    test("is reachable without scrolling the panel", async ({ page }) => {
      await signIn(page);
      await page.addInitScript(() => {
        localStorage.setItem(
          "hone-pwa-install-dismissed-at",
          String(Date.now()),
        );
      });
      await page
        .context()
        .addCookies([{ name: "hone-site-locale", value: "pt", url: ORIGIN }]);
      await stubApi(page, createMayaBackend());
      await page.goto(`/practice?sessionId=${LIVE_SESSION_ID}`);

      const start = page.getByRole("button", { name: "Nova prática" });
      await expect(start).toBeVisible();
      const box = await start.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height);
      expect(box!.y).toBeGreaterThan(0);

      if (SHOTS) {
        await page.screenshot({
          path: `${SHOTS}/practice-${viewport.width}x${viewport.height}.png`,
        });
      }
    });
  });
}
