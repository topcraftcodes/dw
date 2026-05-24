import { type Page, type Locator } from "@playwright/test";

/**
 * Page Object for /login (user portal) and /admin/login (admin portal).
 * Both use the same LoginForm component — the portal is differentiated by
 * the ctaLabel prop and the signup link href.
 *
 * Signup link behaviour (as of open-admin-signup feature):
 *   /login       → "Create an account" link → /register
 *   /admin/login → "Create an account" link → /admin/register  (was absent before)
 *
 * Locator strategy for password fields:
 *   getByLabel('Password') is ambiguous — it also matches the eye-toggle button
 *   whose aria-label contains "password". We use getByPlaceholder() instead,
 *   which targets only the actual <input> element.
 */
export class LoginPage {
  readonly page: Page;
  readonly heading: Locator;
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly submitButton: Locator;
  /** "Create an account" footer link — present on BOTH /login and /admin/login. */
  readonly createAccountLink: Locator;
  readonly showPasswordToggle: Locator;
  readonly hidePasswordToggle: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByRole("heading", { name: "Login" });
    // Email: getByLabel works fine — "Email" label does not match any button
    this.emailInput = page.getByLabel("Email");
    // Password: use placeholder to avoid matching the eye-toggle button
    this.passwordInput = page.getByPlaceholder("Enter your Password");
    this.submitButton = page.getByRole("button", { name: /Login as/ });
    this.createAccountLink = page.getByRole("link", { name: "Create an account" });
    this.showPasswordToggle = page.getByRole("button", { name: "Show password" });
    this.hidePasswordToggle = page.getByRole("button", { name: "Hide password" });
  }

  async goto(portal: "user" | "admin" = "user"): Promise<void> {
    const path = portal === "admin" ? "/admin/login" : "/login";
    await this.page.goto(path);
    await this.page.waitForLoadState("domcontentloaded");
  }

  async fillAndSubmit(
    email: string,
    password: string,
    ctaText: "Login as User" | "Login as Administrator",
  ): Promise<void> {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.page.getByRole("button", { name: ctaText }).click();
  }
}
