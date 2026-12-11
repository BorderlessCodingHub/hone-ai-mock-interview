import { expect, test, type Page } from "@playwright/test";

interface ManifestIcon {
  src: string;
  sizes: string;
  type?: string;
  purpose?: string;
}

interface Manifest {
  start_url: string;
  scope: string;
  display: string;
  icons: ManifestIcon[];
}

// Default build: no basePath.
const BASE_PATH = "";

async function waitForControlledPage(page: Page) {
  await page.goto("/login");
  await page.evaluate(() => navigator.serviceWorker.ready);
  if (!(await page.evaluate(() => !!navigator.serviceWorker.controller))) {
    // A first visit is not controlled until the next navigation.
    await page.reload();
  }
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
}

test.describe("web app manifest", () => {
  test("is valid and its icons resolve", async ({ request }) => {
    const res = await request.get("/manifest.webmanifest");
    expect(res.status()).toBe(200);
    const manifest = (await res.json()) as Manifest;

    expect(manifest.start_url).toBe(`${BASE_PATH}/dashboard`);
    expect(manifest.scope).toBe(BASE_PATH || "/");
    expect(manifest.display).toBe("standalone");

    const sizes = manifest.icons.map((icon) => icon.sizes);
    expect(sizes).toContain("192x192");
    expect(sizes).toContain("512x512");
    expect(manifest.icons.some((i) => i.purpose?.includes("any"))).toBe(true);
    expect(manifest.icons.some((i) => i.purpose?.includes("maskable"))).toBe(
      true,
    );

    for (const icon of manifest.icons) {
      // Icon paths are relative to the manifest URL.
      const url = new URL(icon.src, "http://localhost/manifest.webmanifest");
      const iconRes = await request.get(url.pathname);
      expect(iconRes.status(), icon.src).toBe(200);
      expect(iconRes.headers()["content-type"], icon.src).toMatch(/^image\//);
    }
  });
});

test.describe("service worker", () => {
  test("registers, takes control and precaches the offline page", async ({
    page,
  }) => {
    await waitForControlledPage(page);

    const registration = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      return { scope: reg.scope, state: reg.active?.state };
    });
    expect(new URL(registration.scope).pathname).toBe(`${BASE_PATH}/`);
    expect(registration.state).toBe("activated");

    const cacheName = await page.evaluate(async () => {
      for (const name of await caches.keys()) {
        if (!name.startsWith("hone-")) continue;
        const keys = await (await caches.open(name)).keys();
        if (keys.some((r) => new URL(r.url).pathname.endsWith("/offline.html")))
          return name;
      }
      return null;
    });
    expect(cacheName).not.toBeNull();
  });

  test("serves the offline page for navigations while offline", async ({
    page,
    context,
  }) => {
    await waitForControlledPage(page);

    await context.setOffline(true);
    await page.goto("/never-visited-route", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", { name: "You're offline" }),
    ).toBeVisible();

    await context.setOffline(false);
    await page.goto("/login");
    await expect(
      page.getByRole("heading", { name: "You're offline" }),
    ).toHaveCount(0);
  });

  test("ships the kill switch worker", async ({ request }) => {
    const res = await request.get("/sw-kill.js");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toMatch(/javascript/);
  });

  test("serves sw.js uncached with a widened scope", async ({ request }) => {
    const res = await request.get("/sw.js");
    expect(res.status()).toBe(200);
    const headers = res.headers();
    expect(headers["cache-control"]).toMatch(/no-cache|no-store/);
    expect(headers["service-worker-allowed"]).toBe(BASE_PATH || "/");
    expect(headers["content-type"]).toMatch(/javascript/);
  });
});
