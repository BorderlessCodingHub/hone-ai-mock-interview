import { expect, test } from "@playwright/test";

// The landing footer credits the founder with a LinkedIn link that opens in
// a new tab and never leaks the opener.

test("footer credits the founder with a LinkedIn link", async ({ page }) => {
  await page.goto("/");

  const link = page
    .getByRole("contentinfo")
    .getByRole("link", { name: /Pablo Cruz (on|no) LinkedIn/ });
  await link.scrollIntoViewIfNeeded();

  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute(
    "href",
    "https://www.linkedin.com/in/pablo-cruz-5b937525b/",
  );
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", /noopener/);
  await expect(page.getByRole("contentinfo")).toContainText("Founder:");
});
