import type { Page } from "@playwright/test";

// The session format of src/features/auth/session-storage.ts (fictional user).
export const E2E_USER = {
  id: "user-e2e",
  name: "Maya Okafor",
  email: "maya.okafor@example.com",
  interviewLocale: "en",
  hasCompletedTutorial: true,
} as const;

/**
 * Starts every following navigation signed in: writes the stored session
 * before the app's scripts run, as a real sign-in would have left it.
 */
export async function signIn(page: Page, user: object = E2E_USER) {
  await page.addInitScript((storedUser) => {
    localStorage.setItem("hone_access_token", "e2e-token");
    localStorage.setItem("hone_user", JSON.stringify(storedUser));
  }, user);
}
