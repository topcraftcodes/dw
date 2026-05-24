import { type Page, type Locator, expect } from "@playwright/test";

/**
 * Component Object for the AppShell desktop sidebar.
 *
 * Rendered as <aside className="hidden md:flex w-56 ..."> for authenticated
 * pages: /concerts, /my-reservations, /admin/concerts, /admin/history.
 *
 * Structure (from sidebar.tsx):
 *   - Brand heading span: "User" (USER role) or "Admin" (ADMIN role)
 *   - Nav links (USER):  Home → /concerts
 *   - Nav links (ADMIN): Home → /admin/concerts, History → /admin/history
 *   - Bottom buttons (both roles):
 *       "Switch to Admin" / "Switch to User"  (button, href="#")
 *       "Logout"                              (button, href="#")
 *
 * NOTE: The sidebar does NOT show the user's email. The Navbar (which showed
 * email) is suppressed on all (app)/ routes. Tests must not assert email in
 * the sidebar.
 *
 * Locator strategy: scope to locator('aside').first() — the desktop aside.
 * Tests run at default desktop viewport so the aside is always present.
 */
export class SidebarPage {
  readonly page: Page;
  private readonly aside: Locator;

  /** Brand heading span: "User" or "Admin" */
  readonly brandHeading: Locator;

  /** Logout button — bottom section of the sidebar */
  readonly logoutButton: Locator;

  /** Switch button — "Switch to Admin" (USER) or "Switch to User" (ADMIN) */
  readonly switchButton: Locator;

  /** Home nav link (both roles — different href per role) */
  readonly homeLink: Locator;

  /** History nav link — ADMIN only */
  readonly historyLink: Locator;

  constructor(page: Page) {
    this.page = page;
    this.aside = page.locator("aside").first();

    this.brandHeading = this.aside.locator("span.text-2xl");
    this.logoutButton = this.aside.getByRole("button", { name: "Logout" });
    this.switchButton = this.aside.getByRole("button", { name: /Switch to/i });
    this.homeLink = this.aside.getByRole("link", { name: "Home" });
    this.historyLink = this.aside.getByRole("link", { name: "History" });
  }

  /** Click the sidebar Logout button. */
  async logout(): Promise<void> {
    await this.logoutButton.click();
  }

  /** Assert the sidebar brand heading shows the expected role label. */
  async assertRole(role: "User" | "Admin"): Promise<void> {
    await expect(this.brandHeading).toHaveText(role);
  }

  /** Assert the History nav link is present (ADMIN sidebar). */
  async assertHasHistoryLink(): Promise<void> {
    await expect(this.historyLink).toBeVisible();
  }

  /** Assert the History nav link is absent (USER sidebar). */
  async assertNoHistoryLink(): Promise<void> {
    await expect(this.historyLink).not.toBeAttached();
  }
}
