import { type Page, type Locator } from "@playwright/test";

/**
 * Component Object for the Navbar (shown on protected pages /concerts, /admin/concerts).
 * The navbar is role-aware: ADMIN sees "Admin" link; both roles see email + Logout.
 *
 * Note: The current /concerts placeholder page also renders its own email span and
 * Logout button in the page body. All locators here are scoped to the <nav> element
 * to avoid ambiguity with those body elements.
 */
export class NavbarPage {
  readonly page: Page;
  private readonly nav: Locator;
  readonly adminLink: Locator;
  readonly logoutButton: Locator;

  constructor(page: Page) {
    this.page = page;
    // Scope everything to the <nav> so we don't pick up page-body duplicates
    this.nav = page.locator("nav").first();
    this.adminLink = this.nav.getByRole("link", { name: "Admin" });
    this.logoutButton = this.nav.getByRole("button", { name: "Logout" });
  }

  /** Returns a locator for the email shown in the navbar (scoped to nav). */
  emailLocator(email: string): Locator {
    return this.nav.getByText(email);
  }
}
