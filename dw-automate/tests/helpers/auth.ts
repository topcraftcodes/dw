import { type BrowserContext, type Page, expect } from "@playwright/test";

/**
 * The session cookie name used by the BFF.
 * Must match SESSION_COOKIE in dw-web/src/lib/session.server.ts.
 */
export const SESSION_COOKIE_NAME = "dw_session";

/**
 * Legacy localStorage key — kept for the absence-assertion helper.
 * The app no longer stores the token here; tests assert it IS null.
 */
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
 * With the BFF migration this should always return null — kept for
 * absence-assertion tests.
 */
export async function getStoredToken(page: Page): Promise<string | null> {
  return page.evaluate((key) => window.localStorage.getItem(key), TOKEN_KEY);
}

/**
 * Assert that the JWT is NOT present in localStorage AND not readable via
 * document.cookie (HttpOnly cookies are invisible to JS).
 */
export async function assertTokenNotInJs(page: Page): Promise<void> {
  const lsToken = await page.evaluate((key) => window.localStorage.getItem(key), TOKEN_KEY);
  expect(lsToken, "JWT must not be in localStorage").toBeNull();

  const jsCookies = await page.evaluate(() => document.cookie);
  expect(
    jsCookies.includes(SESSION_COOKIE_NAME),
    "HttpOnly session cookie must not be readable via document.cookie",
  ).toBe(false);
}

/**
 * Get the dw_session cookie via Playwright's context.cookies() API.
 * This reads the cookie at the network/CDP level — works even for HttpOnly.
 * Returns undefined if the cookie is not set.
 */
export async function getSessionCookie(
  context: BrowserContext,
  baseURL = "http://localhost:3000",
): Promise<{ name: string; value: string; httpOnly: boolean; sameSite: string } | undefined> {
  const cookies = await context.cookies(baseURL);
  return cookies.find((c) => c.name === SESSION_COOKIE_NAME);
}

/**
 * Clear the session cookie via Playwright context (simulates logout / cookie expiry).
 * Used to simulate an unauthenticated state without triggering the logout handler.
 */
export async function clearSessionCookie(context: BrowserContext): Promise<void> {
  await context.clearCookies();
}

/**
 * Wait for a sonner toast containing the given text to appear and be visible.
 * Sonner renders toasts in [data-sonner-toaster] or [aria-live] regions.
 */
export async function expectToast(page: Page, text: string): Promise<void> {
  // Sonner mounts an aria-live region; individual toasts are <li> elements.
  await expect(page.getByText(text).first()).toBeVisible({ timeout: 8_000 });
}
