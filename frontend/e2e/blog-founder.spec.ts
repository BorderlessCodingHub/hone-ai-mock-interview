import { devices, expect, test } from "@playwright/test";

import { ORIGIN } from "./helpers/api";

// The blog and contact pages introduce the founder with a LinkedIn link that opens in a new
// tab and never leaks the opener.

const SHOTS = process.env.E2E_SHOTS_DIR;
const { defaultBrowserType: _browser, ...iPhone } = devices["iPhone 13"];

for (const [path, locale] of [
  ["/blog", "pt"],
  ["/blog", "en"],
  ["/contact", "pt"],
  ["/contact", "en"],
] as const) {
  test(`${path} shows the founder contact (${locale})`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page
      .context()
      .addCookies([{ name: "hone-site-locale", value: locale, url: ORIGIN }]);
    await page.goto(path);

    const card = page.getByRole("complementary", { name: "Pablo Cruz" });
    await card.scrollIntoViewIfNeeded();
    await expect(card).toContainText("Founder & Engineer · Hone");
    const link = card.getByRole("link", {
      name:
        locale === "pt"
          ? "Falar com o Pablo no LinkedIn"
          : "Talk to Pablo on LinkedIn",
    });
    await expect(link).toHaveAttribute(
      "href",
      "https://www.linkedin.com/in/pablo-cruz-5b937525b/",
    );
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", /noopener/);

    if (SHOTS) {
      await page.screenshot({
        path: `${SHOTS}${path}-desktop-${locale}.png`,
        fullPage: true,
      });
    }
  });
}

test.describe("on a phone", () => {
  test.use({ ...iPhone });

  for (const path of ["/blog", "/contact"] as const) {
    test(`${path} founder card fits the screen`, async ({ page }) => {
      await page
        .context()
        .addCookies([{ name: "hone-site-locale", value: "pt", url: ORIGIN }]);
      await page.goto(path);
      const card = page.getByRole("complementary", { name: "Pablo Cruz" });
      await card.scrollIntoViewIfNeeded();
      const box = await card.boundingBox();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(390);
      if (SHOTS) {
        await page.screenshot({
          path: `${SHOTS}${path}-iphone-pt.png`,
          fullPage: true,
        });
      }
    });
  }
});
