import { type Page } from "@playwright/test";
import { SEEDS } from "./auth";

/**
 * Concert test helpers — login shortcuts and shared setup patterns
 * for the concert/reservation/admin flow specs.
 *
 * All helpers operate through the BFF (http://localhost:3000) so they
 * exercise the real auth cookie path and leave no test side-effects in JS state.
 */

/**
 * Log in as the seeded USER (demo@dw.local) and wait for /concerts.
 *
 * Clears all cookies first so any prior session (e.g. an admin session from a
 * previous test step) does not cause the proxy to redirect away from /login
 * before the form is rendered. Safe to call regardless of current session state.
 */
export async function loginAsUser(page: Page): Promise<void> {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("Email").fill(SEEDS.user.email);
  await page.getByPlaceholder("Enter your Password").fill(SEEDS.user.password);
  await page.getByRole("button", { name: "Login as User" }).click();
  await page.waitForURL("/concerts", { timeout: 15_000 });
}

/**
 * Log in as the seeded ADMIN (admin@dw.local) and wait for /admin/concerts.
 *
 * Clears all cookies first so any prior user session does not cause the proxy
 * to redirect away from /admin/login before the form is rendered.
 */
export async function loginAsAdmin(page: Page): Promise<void> {
  await page.context().clearCookies();
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(SEEDS.admin.email);
  await page.getByPlaceholder("Enter your Password").fill(SEEDS.admin.password);
  await page.getByRole("button", { name: "Login as Administrator" }).click();
  await page.waitForURL("/admin/concerts", { timeout: 15_000 });
}

/**
 * Generate a unique concert name for each test run to ensure test isolation.
 * Concerts are not automatically cleaned up between tests — unique names
 * prevent cross-test interference on assertions.
 */
export function uniqueConcertName(prefix = "E2E Concert"): string {
  return `${prefix} ${Date.now()}`;
}

/**
 * As ADMIN: navigate to /admin/concerts, open the Create tab, fill the form,
 * submit, and wait for the success toast ("Create successfully.").
 */
export async function adminCreateConcert(
  page: Page,
  opts: { name: string; totalSeats: number; description?: string },
): Promise<void> {
  const description = opts.description ?? "E2E test concert description";

  // Ensure we are on the admin concerts page
  if (!page.url().includes("/admin/concerts")) {
    await page.goto("/admin/concerts");
    await page.waitForLoadState("domcontentloaded");
  }

  // Click Create tab
  await page.getByRole("tab", { name: "Create" }).click();

  // Fill form — exact placeholders from create-concert-form.tsx
  await page.getByPlaceholder("Please input concert name").fill(opts.name);
  // The seats input uses placeholder "Please input total of seat"
  await page.getByPlaceholder("Please input total of seat").fill(String(opts.totalSeats));
  await page.getByPlaceholder("Please input description").fill(description);

  // Submit
  await page.getByRole("button", { name: "Save" }).click();

  // Wait for success toast — exact text from create-concert-form.tsx onSuccess
  await page
    .getByText("Create successfully.")
    .first()
    .waitFor({ state: "visible", timeout: 10_000 });
}

/**
 * As ADMIN: delete a concert by name via the UI.
 * Switches to Overview tab, clicks Delete, confirms in the AlertDialog.
 */
export async function adminDeleteConcert(page: Page, concertName: string): Promise<void> {
  if (!page.url().includes("/admin/concerts")) {
    await page.goto("/admin/concerts");
    await page.waitForLoadState("domcontentloaded");
  }

  // Ensure we are on the Overview tab
  await page.getByRole("tab", { name: "Overview" }).click();

  // Find the card heading (h2) and click Delete inside the same card container
  const card = page
    .getByRole("heading", { name: concertName, level: 2 })
    .locator("../..")
    .first();
  await card.getByRole("button", { name: "Delete" }).click();

  // Confirm in the AlertDialog — exact button text from delete-concert-dialog.tsx
  await page.getByRole("button", { name: "Yes, Delete" }).click();

  // Wait for success toast then dialog to close
  await page
    .getByText("Delete successfully.")
    .first()
    .waitFor({ state: "visible", timeout: 10_000 });
  await page.getByRole("alertdialog").waitFor({ state: "hidden", timeout: 10_000 });
}

/**
 * As USER: reserve a concert by name from /concerts.
 * Clicks the Reserve button and waits for the success toast.
 * Exact toast text from concerts/page.tsx: "Reservation confirmed."
 */
export async function userReserveConcert(page: Page, concertName: string): Promise<void> {
  if (!page.url().endsWith("/concerts")) {
    await page.goto("/concerts");
    await page.waitForLoadState("domcontentloaded");
  }

  const card = page
    .getByRole("heading", { name: concertName, level: 2 })
    .locator("../..")
    .first();
  await card.getByRole("button", { name: "Reserve" }).click();

  // Exact toast from concerts/page.tsx reserveMutation.onSuccess
  await page
    .getByText("Reservation confirmed.")
    .first()
    .waitFor({ state: "visible", timeout: 10_000 });
}

/**
 * As USER: cancel a reservation for a concert from /concerts.
 * Clicks the Cancel button and waits for the success toast.
 * Exact toast text from concerts/page.tsx: "Reservation cancelled."
 */
export async function userCancelReservation(page: Page, concertName: string): Promise<void> {
  if (!page.url().endsWith("/concerts")) {
    await page.goto("/concerts");
    await page.waitForLoadState("domcontentloaded");
  }

  const card = page
    .getByRole("heading", { name: concertName, level: 2 })
    .locator("../..")
    .first();
  await card.getByRole("button", { name: "Cancel" }).click();

  // Exact toast from concerts/page.tsx cancelMutation.onSuccess
  await page
    .getByText("Reservation cancelled.")
    .first()
    .waitFor({ state: "visible", timeout: 10_000 });
}
