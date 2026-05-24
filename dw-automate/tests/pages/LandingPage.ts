import { type Page, type Locator } from "@playwright/test";

/**
 * Page Object for the landing page (/).
 * Two access-level cards link to /login (User) and /admin/login (Administrator).
 */
export class LandingPage {
  readonly page: Page;
  readonly userCard: Locator;
  readonly adminCard: Locator;
  readonly userLink: Locator;
  readonly adminLink: Locator;

  constructor(page: Page) {
    this.page = page;
    // The cards are wrapped in <Link> anchors — target by heading text inside
    this.userCard = page.getByRole("heading", { name: "User" });
    this.adminCard = page.getByRole("heading", { name: "Administrator" });
    // The wrapping <Link> elements — use the card title to locate the link
    this.userLink = page.getByRole("link", { name: /User/ }).first();
    this.adminLink = page.getByRole("link", { name: /Administrator/ }).first();
  }

  async goto(): Promise<void> {
    await this.page.goto("/");
    await this.page.waitForLoadState("domcontentloaded");
  }
}
