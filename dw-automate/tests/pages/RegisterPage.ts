import { type Page, type Locator } from "@playwright/test";

/**
 * Page Object for /register.
 * Fields: Full name, Email, Password, Confirm Password.
 * On success: toast "Account created. Please log in." + redirect to /login.
 *
 * Locator strategy for password fields:
 *   getByLabel('Password') is ambiguous on this page — it matches:
 *     - the Password input
 *     - the Confirm Password input
 *     - two "Show password" eye-toggle buttons (aria-label contains "password")
 *   We use getByPlaceholder() to uniquely target each input.
 */
export class RegisterPage {
  readonly page: Page;
  readonly heading: Locator;
  readonly fullNameInput: Locator;
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly confirmPasswordInput: Locator;
  readonly submitButton: Locator;
  readonly loginLink: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByRole("heading", { name: "Sign Up" });
    this.fullNameInput = page.getByPlaceholder("Enter your Full Name");
    this.emailInput = page.getByPlaceholder("Enter your Email Address");
    // Unique placeholders for each password field
    this.passwordInput = page.getByPlaceholder("Create a Password");
    this.confirmPasswordInput = page.getByPlaceholder("Re-enter your Password");
    this.submitButton = page.getByRole("button", { name: "Create an account" });
    this.loginLink = page.getByRole("link", { name: "Login" });
  }

  async goto(): Promise<void> {
    await this.page.goto("/register");
    await this.page.waitForLoadState("domcontentloaded");
  }

  async fillAndSubmit(opts: {
    fullName: string;
    email: string;
    password: string;
    confirmPassword: string;
  }): Promise<void> {
    await this.fullNameInput.fill(opts.fullName);
    await this.emailInput.fill(opts.email);
    await this.passwordInput.fill(opts.password);
    await this.confirmPasswordInput.fill(opts.confirmPassword);
    await this.submitButton.click();
  }
}
