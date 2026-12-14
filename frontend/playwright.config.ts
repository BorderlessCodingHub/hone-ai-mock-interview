import { defineConfig, devices } from "@playwright/test";

// E2E_PORT: run the suite on another port when 3100 is taken.
const PORT = Number(process.env.E2E_PORT ?? 3100);
const baseURL = `http://localhost:${PORT}`;

// Dummy, non-secret values (same as .github/workflows/frontend-ci.yml) so the
// env schema validates at build time. The server URL is unreachable on
// purpose: these tests must never talk to a real backend.
const buildEnv = {
  NEXT_TELEMETRY_DISABLED: "1",
  INTERNAL_AUTH_SYNC_SECRET: "local-dummy-secret-local-dummy-secret",
  NEXT_PUBLIC_SERVER_URL: "http://localhost:3999",
  BETTER_AUTH_URL: baseURL,
  BETTER_AUTH_SECRET: "local-dev-secret-local-dev-secret-0000",
};

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI
    ? [["list"], ["html", { open: "never" }]]
    : [["list"]],
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // The service worker is only registered in production builds, so test a
  // real `next build && next start` (default build: no basePath).
  webServer: {
    command: `bun run build && bun run start -- --port ${PORT}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
    env: buildEnv,
  },
});
