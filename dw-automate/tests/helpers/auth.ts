import { type Page, expect } from "@playwright/test";

/** localStorage key the app uses to store the JWT. */
export const TOKEN_KEY = "dw_token";

/** Seeded credentials (from dw-api prisma/seed). */
export const SEEDS = {
  user: { email: "demo@dw.local", password: "Demo#2025" },
  admin: { email: "admin@dw.local", password: "Admin#2025" },
} as const;

/**
 * Generate a unique email address for each test run so signup tests do not
 * conflict when the same suite runs multiple times against the same DB.
 */
export function uniqueEmail(): string {
  return `e2e-${Date.now()}-${Math.floor(Math.random() * 9999)}@test.local`;
}

/**
 * Fill and submit the login form on the current page.
 * Assumes the page is already at /login or /admin/login.
 */
export async function fillLoginForm(
  page: Page,
  email: string,
  password: string,
  ctaText: "Login as User" | "Login as Administrator" = "Login as User",
): Promise<void> {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: ctaText }).click();
}

/**
 * Read the dw_token from localStorage of the current page context.
 * Returns null if not set.
 */
export async function getStoredToken(page: Page): Promise<string | null> {
  return page.evaluate((key) => window.localStorage.getItem(key), TOKEN_KEY);
}

/**
 * Clear dw_token from localStorage without triggering the app's logout handler.
 * Useful for simulating an unauthenticated state.
 */
export async function clearStoredToken(page: Page): Promise<void> {
  await page.evaluate((key) => window.localStorage.removeItem(key), TOKEN_KEY);
}

/**
 * Wait for a sonner toast containing the given text to appear and be visible.
 * Sonner renders toasts in [data-sonner-toaster] or [aria-live] regions.
 */
export async function expectToast(page: Page, text: string): Promise<void> {
  // Sonner mounts an aria-live region; individual toasts are <li> elements.
  await expect(page.getByText(text).first()).toBeVisible({ timeout: 8_000 });
}
