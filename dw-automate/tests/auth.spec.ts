/**
 * DW Concert App — Auth e2e suite (BFF / HttpOnly-cookie model)
 *
 * Covers: landing page, /login, /admin/login, /register,
 *         happy paths, wrong-portal lenient redirect, wrong credentials,
 *         client-side validation, protected-route guard, password toggle,
 *         logout, cookie security assertions.
 *
 * Key assertions after the BFF migration:
 *   - The JWT is stored in an HttpOnly cookie named `dw_session`.
 *   - document.cookie CANNOT read it (HttpOnly flag).
 *   - localStorage NEVER holds the token.
 *   - Cookie presence/attributes are verified via context.cookies() (CDP level).
 *   - Protected routes redirect to /login when no session cookie is present.
 *
 * Workers = 1 (serial) to avoid parallel DB conflicts on registration tests.
 */

import { test, expect } from "@playwright/test";
import { LandingPage } from "./pages/LandingPage";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { NavbarPage } from "./pages/NavbarPage";
import { SidebarPage } from "./pages/SidebarPage";
import {
  SEEDS,
  SESSION_COOKIE_NAME,
  TOKEN_KEY,
  uniqueEmail,
  getStoredToken,
  getSessionCookie,
  clearSessionCookie,
  assertTokenNotInJs,
  expectToast,
} from "./helpers/auth";

// ---------------------------------------------------------------------------
// TC-01: Landing page — access-level cards link to correct portals
// ---------------------------------------------------------------------------
test.describe("Landing page", () => {
  test("TC-01 User card links to /login, Administrator card links to /admin/login", async ({
    page,
  }) => {
    const landing = new LandingPage(page);
    await landing.goto();

    await test.step("page heading visible", async () => {
      await expect(page.getByRole("heading", { name: "Select Access Level" })).toBeVisible();
    });

    await test.step("User card links to /login", async () => {
      const userLink = page.locator('a[href="/login"]');
      await expect(userLink).toBeVisible();
      await expect(userLink.getByRole("heading", { name: "User" })).toBeVisible();
    });

    await test.step("Administrator card links to /admin/login", async () => {
      const adminLink = page.locator('a[href="/admin/login"]');
      await expect(adminLink).toBeVisible();
      await expect(adminLink.getByRole("heading", { name: "Administrator" })).toBeVisible();
    });

    await test.step("User card navigates to /login on click", async () => {
      await page.locator('a[href="/login"]').click();
      await expect(page).toHaveURL("/login");
    });
  });

  test("TC-01b Administrator card navigates to /admin/login on click", async ({ page }) => {
    await page.goto("/");
    await page.locator('a[href="/admin/login"]').click();
    await expect(page).toHaveURL("/admin/login");
  });
});

// ---------------------------------------------------------------------------
// TC-02: /login UI elements
// ---------------------------------------------------------------------------
test.describe("/login UI", () => {
  test("TC-02 heading, Login as User button, Create an account link are present", async ({
    page,
  }) => {
    const loginPage = new LoginPage(page);
    await loginPage.goto("user");

    await expect(loginPage.heading).toBeVisible();
    await expect(page.getByRole("button", { name: "Login as User" })).toBeVisible();
    await expect(loginPage.createAccountLink).toBeVisible();
    await expect(loginPage.createAccountLink).toHaveAttribute("href", "/register");
  });
});

// ---------------------------------------------------------------------------
// TC-03: /admin/login UI — signup link now present → /admin/register
// ---------------------------------------------------------------------------
test.describe("/admin/login UI", () => {
  test("TC-03 Login as Administrator button present, Create an account link points to /admin/register", async ({
    page,
  }) => {
    const loginPage = new LoginPage(page);
    await loginPage.goto("admin");

    await expect(loginPage.heading).toBeVisible();
    await expect(page.getByRole("button", { name: "Login as Administrator" })).toBeVisible();
    await expect(loginPage.createAccountLink).toBeVisible();
    await expect(loginPage.createAccountLink).toHaveAttribute("href", "/admin/register");
  });
});

// ---------------------------------------------------------------------------
// TC-04: User login happy path — cookie security assertions
// ---------------------------------------------------------------------------
test.describe("User login happy path", () => {
  test("TC-04 demo user logs in at /login → /concerts, sidebar shows User role + no History link, cookie is HttpOnly", async ({
    page,
    context,
  }) => {
    const loginPage = new LoginPage(page);
    const sidebar = new SidebarPage(page);

    await loginPage.goto("user");

    await test.step("fill and submit login form", async () => {
      await loginPage.fillAndSubmit(
        SEEDS.user.email,
        SEEDS.user.password,
        "Login as User",
      );
    });

    await test.step("redirected to /concerts", async () => {
      await expect(page).toHaveURL("/concerts", { timeout: 10_000 });
    });

    await test.step("sidebar brand heading shows 'User' role", async () => {
      await expect(sidebar.brandHeading).toHaveText("User");
    });

    await test.step("sidebar has no History link (USER role only has Home)", async () => {
      await expect(sidebar.historyLink).not.toBeAttached();
    });

    await test.step("sidebar Logout button is present", async () => {
      await expect(sidebar.logoutButton).toBeVisible();
    });

    await test.step("JWT is NOT in localStorage", async () => {
      const token = await getStoredToken(page);
      expect(token, "token must not be in localStorage").toBeNull();
    });

    await test.step("JWT is NOT in document.cookie (HttpOnly)", async () => {
      const jsCookies = await page.evaluate(() => document.cookie);
      expect(
        jsCookies.includes(SESSION_COOKIE_NAME),
        "HttpOnly cookie must not be readable by JS",
      ).toBe(false);
    });

    await test.step("dw_session cookie is set and is HttpOnly", async () => {
      const cookie = await getSessionCookie(context);
      expect(cookie, "dw_session cookie must be present").toBeDefined();
      expect(cookie?.httpOnly, "dw_session must be HttpOnly").toBe(true);
      expect(cookie?.value, "cookie value must be non-empty").toBeTruthy();
    });
  });
});

// ---------------------------------------------------------------------------
// TC-05: Admin login happy path — cookie security assertions
// ---------------------------------------------------------------------------
test.describe("Admin login happy path", () => {
  test("TC-05 admin logs in at /admin/login → /admin/concerts, sidebar shows Admin role + History link, cookie is HttpOnly", async ({
    page,
    context,
  }) => {
    const loginPage = new LoginPage(page);
    const sidebar = new SidebarPage(page);

    await loginPage.goto("admin");

    await test.step("fill and submit admin login form", async () => {
      await loginPage.fillAndSubmit(
        SEEDS.admin.email,
        SEEDS.admin.password,
        "Login as Administrator",
      );
    });

    await test.step("redirected to /admin/concerts", async () => {
      await expect(page).toHaveURL("/admin/concerts", { timeout: 10_000 });
    });

    await test.step("sidebar brand heading shows 'Admin' role", async () => {
      await expect(sidebar.brandHeading).toHaveText("Admin");
    });

    await test.step("sidebar has History link (ADMIN role)", async () => {
      await expect(sidebar.historyLink).toBeVisible();
    });

    await test.step("sidebar Logout button is present", async () => {
      await expect(sidebar.logoutButton).toBeVisible();
    });

    await test.step("JWT not in localStorage or document.cookie", async () => {
      await assertTokenNotInJs(page);
    });

    await test.step("dw_session cookie is HttpOnly", async () => {
      const cookie = await getSessionCookie(context);
      expect(cookie).toBeDefined();
      expect(cookie?.httpOnly).toBe(true);
    });
  });
});

// ---------------------------------------------------------------------------
// TC-06: Strict portal separation — wrong-portal logins are REJECTED.
// (USER creds on the Admin portal, and ADMIN creds on the User portal.)
// ---------------------------------------------------------------------------
test.describe("Strict portal separation", () => {
  test("TC-06a USER credentials at /admin/login → rejected, stays on /admin/login, no session cookie", async ({
    page,
    context,
  }) => {
    const loginPage = new LoginPage(page);

    await loginPage.goto("admin");
    await loginPage.fillAndSubmit(
      SEEDS.user.email,
      SEEDS.user.password,
      "Login as Administrator",
    );

    // Generic message — must not reveal the account exists or its role.
    await expectToast(page, "Invalid credentials");
    await expect(page).toHaveURL("/admin/login");
    expect(await getSessionCookie(context)).toBeUndefined();
  });

  test("TC-06b ADMIN credentials at /login → rejected, stays on /login, no session cookie", async ({
    page,
    context,
  }) => {
    const loginPage = new LoginPage(page);

    await loginPage.goto("user");
    await loginPage.fillAndSubmit(
      SEEDS.admin.email,
      SEEDS.admin.password,
      "Login as User",
    );

    // Generic message — must not reveal the account exists or its role.
    await expectToast(page, "Invalid credentials");
    await expect(page).toHaveURL("/login");
    expect(await getSessionCookie(context)).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// TC-07: Wrong password — error toast, stays on /login, no cookie set
// ---------------------------------------------------------------------------
test.describe("Wrong password", () => {
  test("TC-07 bad password shows Invalid credentials toast, stays on /login, no cookie", async ({
    page,
    context,
  }) => {
    const loginPage = new LoginPage(page);
    await loginPage.goto("user");

    await test.step("submit with wrong password", async () => {
      await loginPage.fillAndSubmit(
        SEEDS.user.email,
        "wrongpassword",
        "Login as User",
      );
    });

    await test.step("toast shows Invalid credentials", async () => {
      await expectToast(page, "Invalid credentials");
    });

    await test.step("URL stays at /login", async () => {
      await expect(page).toHaveURL("/login");
    });

    await test.step("no token in localStorage", async () => {
      const token = await getStoredToken(page);
      expect(token).toBeNull();
    });

    await test.step("no session cookie set after failed login", async () => {
      const cookie = await getSessionCookie(context);
      expect(cookie, "dw_session must not be set after failed login").toBeUndefined();
    });
  });
});

// ---------------------------------------------------------------------------
// TC-08: Signup happy path + login with new account
// ---------------------------------------------------------------------------
test.describe("Signup happy path", () => {
  test("TC-08 register with unique email → redirects to /login + success toast, then login works", async ({
    page,
  }) => {
    const registerPage = new RegisterPage(page);
    const loginPage = new LoginPage(page);
    const newEmail = uniqueEmail();
    const newPassword = "NewPass1!";

    await registerPage.goto();

    await test.step("register form heading is Sign Up", async () => {
      await expect(registerPage.heading).toBeVisible();
    });

    await test.step("fill and submit registration form", async () => {
      await registerPage.fillAndSubmit({
        fullName: "E2E Test User",
        email: newEmail,
        password: newPassword,
        confirmPassword: newPassword,
      });
    });

    await test.step("redirected to /login after registration", async () => {
      await expect(page).toHaveURL("/login", { timeout: 10_000 });
    });

    await test.step("success toast shown", async () => {
      await expectToast(page, "Account created. Please log in.");
    });

    await test.step("new account can log in", async () => {
      await loginPage.fillAndSubmit(newEmail, newPassword, "Login as User");
      await expect(page).toHaveURL("/concerts", { timeout: 10_000 });
    });
  });
});

// ---------------------------------------------------------------------------
// TC-09: Client-side validation (zod, fires before API call)
// ---------------------------------------------------------------------------
test.describe("Client-side validation", () => {
  test("TC-09a invalid email format shows inline error on /login", async ({ page }) => {
    const loginPage = new LoginPage(page);
    await loginPage.goto("user");

    await loginPage.emailInput.fill("not-an-email");
    await loginPage.emailInput.blur();
    await expect(page.getByText("Enter a valid email address")).toBeVisible();
  });

  test("TC-09b empty email shows Email is required on /login", async ({ page }) => {
    const loginPage = new LoginPage(page);
    await loginPage.goto("user");

    await loginPage.emailInput.focus();
    await loginPage.emailInput.blur();
    await expect(page.getByText("Email is required")).toBeVisible();
  });

  test("TC-09c empty password shows Password is required on /login", async ({ page }) => {
    await page.goto("/login");
    const passwordInput = page.getByPlaceholder("Enter your Password");
    await passwordInput.focus();
    await passwordInput.blur();
    await expect(page.getByText("Password is required")).toBeVisible();
  });

  test("TC-09d register: mismatched passwords shows Passwords do not match", async ({
    page,
  }) => {
    const registerPage = new RegisterPage(page);
    await registerPage.goto();

    await registerPage.fullNameInput.fill("Test User");
    await registerPage.emailInput.fill("mismatch@test.local");
    await registerPage.passwordInput.fill("password123");
    await registerPage.confirmPasswordInput.fill("differentpassword");
    await registerPage.submitButton.click();

    await expect(page.getByText("Passwords do not match")).toBeVisible();
  });

  test("TC-09e register: empty form submission shows required errors", async ({ page }) => {
    const registerPage = new RegisterPage(page);
    await registerPage.goto();

    await registerPage.submitButton.click();
    await expect(page.getByText("Email is required")).toBeVisible();
  });

  test("TC-09f register: full name too short shows length error", async ({ page }) => {
    const registerPage = new RegisterPage(page);
    await registerPage.goto();

    await registerPage.fullNameInput.fill("A");
    await registerPage.fullNameInput.blur();
    await expect(page.getByText("Full name must be at least 2 characters")).toBeVisible();
  });

  test("TC-09g register: password too short shows length error", async ({ page }) => {
    const registerPage = new RegisterPage(page);
    await registerPage.goto();

    await registerPage.passwordInput.fill("abc");
    await registerPage.passwordInput.blur();
    await expect(page.getByText("Password must be at least 6 characters")).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// TC-10: Protected-route guard redirects unauthenticated users to landing "/"
//         (enforced by proxy.ts, not client-side hook)
// ---------------------------------------------------------------------------
test.describe("Protected-route guard (server-side proxy)", () => {
  test("TC-10a /concerts redirects to landing / when no session cookie", async ({ page }) => {
    // Fresh context = no cookies
    await page.goto("/concerts");
    await expect(page).toHaveURL("/", { timeout: 8_000 });
  });

  test("TC-10b /admin/concerts redirects to landing / when no session cookie", async ({ page }) => {
    await page.goto("/admin/concerts");
    await expect(page).toHaveURL("/", { timeout: 8_000 });
  });

  test("TC-10c clearing session cookie mid-session redirects to landing /", async ({
    page,
    context,
  }) => {
    // Log in first to get a session cookie
    await page.goto("/login");
    await page.getByLabel("Email").fill(SEEDS.user.email);
    await page.getByPlaceholder("Enter your Password").fill(SEEDS.user.password);
    await page.getByRole("button", { name: "Login as User" }).click();
    await expect(page).toHaveURL("/concerts", { timeout: 10_000 });

    // Clear the session cookie (simulates expiry / server-side revocation)
    await clearSessionCookie(context);

    // Navigate to protected page — proxy.ts should redirect to landing
    await page.goto("/concerts");
    await expect(page).toHaveURL("/", { timeout: 8_000 });
  });
});

// ---------------------------------------------------------------------------
// TC-11: Password show/hide toggle
// ---------------------------------------------------------------------------
test.describe("Password show/hide toggle", () => {
  test("TC-11 clicking eye toggle flips password input type between password and text", async ({
    page,
  }) => {
    await page.goto("/login");

    const passwordField = page.getByPlaceholder("Enter your Password");
    const showToggle = page.getByRole("button", { name: "Show password" });
    const hideToggle = page.getByRole("button", { name: "Hide password" });

    await test.step("password input starts as type=password", async () => {
      await expect(passwordField).toHaveAttribute("type", "password");
      await expect(showToggle).toBeVisible();
    });

    await test.step("clicking Show password toggles type to text", async () => {
      await showToggle.click();
      await expect(passwordField).toHaveAttribute("type", "text");
      await expect(hideToggle).toBeVisible();
    });

    await test.step("clicking Hide password toggles back to type=password", async () => {
      await hideToggle.click();
      await expect(passwordField).toHaveAttribute("type", "password");
      await expect(showToggle).toBeVisible();
    });
  });
});

// ---------------------------------------------------------------------------
// TC-12: Logout — cookie cleared, redirected to /, token not in JS
// ---------------------------------------------------------------------------
test.describe("Logout", () => {
  test("TC-12 logout via sidebar Logout button expires dw_session cookie and redirects to landing /", async ({
    page,
    context,
  }) => {
    const sidebar = new SidebarPage(page);

    await test.step("log in as demo user", async () => {
      await page.goto("/login");
      await page.getByLabel("Email").fill(SEEDS.user.email);
      await page.getByPlaceholder("Enter your Password").fill(SEEDS.user.password);
      await page.getByRole("button", { name: "Login as User" }).click();
      await expect(page).toHaveURL("/concerts", { timeout: 10_000 });
    });

    await test.step("session cookie is present before logout", async () => {
      const cookie = await getSessionCookie(context);
      expect(cookie, "dw_session must be set after login").toBeDefined();
      expect(cookie?.httpOnly).toBe(true);
    });

    await test.step("dw_token is NOT in localStorage (BFF model)", async () => {
      const token = await page.evaluate((key) => window.localStorage.getItem(key), TOKEN_KEY);
      expect(token, "token must not be in localStorage").toBeNull();
    });

    await test.step("sidebar Logout button is visible", async () => {
      await expect(sidebar.logoutButton).toBeVisible();
    });

    await test.step("click sidebar Logout", async () => {
      await sidebar.logout();
    });

    await test.step("redirected to landing / after logout", async () => {
      await expect(page).toHaveURL("/", { timeout: 8_000 });
    });

    await test.step("dw_session cookie is gone after logout", async () => {
      const cookie = await getSessionCookie(context);
      expect(cookie, "dw_session must be cleared after logout").toBeUndefined();
    });

    await test.step("dw_token still not in localStorage (sanity)", async () => {
      const token = await page.evaluate((key) => window.localStorage.getItem(key), TOKEN_KEY);
      expect(token).toBeNull();
    });
  });
});

// ---------------------------------------------------------------------------
// TC-13: /admin/register UI elements
// ---------------------------------------------------------------------------
test.describe("/admin/register UI", () => {
  test("TC-13 admin register page has heading, all fields, submit button, and login link", async ({
    page,
  }) => {
    const registerPage = new RegisterPage(page);
    await registerPage.gotoAdmin();

    await test.step("heading contains 'Sign Up'", async () => {
      await expect(registerPage.heading).toBeVisible();
      await expect(registerPage.heading).toContainText("Sign Up");
    });

    await test.step("Full name field is present", async () => {
      await expect(registerPage.fullNameInput).toBeVisible();
    });

    await test.step("Email field is present", async () => {
      await expect(registerPage.emailInput).toBeVisible();
    });

    await test.step("Password field is present", async () => {
      await expect(registerPage.passwordInput).toBeVisible();
    });

    await test.step("Confirm Password field is present", async () => {
      await expect(registerPage.confirmPasswordInput).toBeVisible();
    });

    await test.step("'Create an account' submit button is present", async () => {
      await expect(registerPage.submitButton).toBeVisible();
    });

    await test.step("'Already have an account? Login' link points to /admin/login", async () => {
      await expect(registerPage.loginLink).toBeVisible();
      await expect(registerPage.loginLink).toHaveAttribute("href", "/admin/login");
    });
  });
});

// ---------------------------------------------------------------------------
// TC-14: Admin signup happy path + end-to-end role verification
// ---------------------------------------------------------------------------
test.describe("Admin signup happy path", () => {
  test("TC-14 register at /admin/register → toast + redirect to /admin/login, then new admin can log in → /admin/concerts with Admin sidebar", async ({
    page,
  }) => {
    const registerPage = new RegisterPage(page);
    const loginPage = new LoginPage(page);
    const sidebar = new SidebarPage(page);
    const newEmail = uniqueEmail();
    const newPassword = "AdminP1!";

    await registerPage.gotoAdmin();

    await test.step("fill and submit admin registration form", async () => {
      await registerPage.fillAndSubmit({
        fullName: "E2E Admin User",
        email: newEmail,
        password: newPassword,
        confirmPassword: newPassword,
      });
    });

    await test.step("redirected to /admin/login after registration", async () => {
      await expect(page).toHaveURL("/admin/login", { timeout: 10_000 });
    });

    await test.step("success toast shown", async () => {
      await expectToast(page, "Account created. Please log in.");
    });

    await test.step("new admin account can log in at /admin/login", async () => {
      await loginPage.fillAndSubmit(newEmail, newPassword, "Login as Administrator");
      await expect(page).toHaveURL("/admin/concerts", { timeout: 10_000 });
    });

    await test.step("sidebar brand heading shows 'Admin' (confirms ADMIN role)", async () => {
      await expect(sidebar.brandHeading).toHaveText("Admin");
    });

    await test.step("sidebar has History link (ADMIN-only nav item)", async () => {
      await expect(sidebar.historyLink).toBeVisible();
    });
  });
});

// ---------------------------------------------------------------------------
// TC-15: Auth brand panel fills viewport height at desktop
// ---------------------------------------------------------------------------
test.describe("Auth brand panel layout", () => {
  test("TC-15 brand aside fills full viewport height at 1280x800 desktop viewport", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/admin/login");
    await page.waitForLoadState("domcontentloaded");

    const aside = page.locator("aside").filter({
      has: page.getByText("Powering the tools that power the team"),
    });

    await expect(aside).toBeVisible();

    const boundingBox = await aside.boundingBox();
    if (!boundingBox) throw new Error("brand aside has no bounding box");

    const viewportHeight = 800;
    const minAcceptableHeight = viewportHeight * 0.95;

    if (boundingBox.height < minAcceptableHeight) {
      throw new Error(
        `Brand aside height ${boundingBox.height}px is less than 95% of viewport (${minAcceptableHeight}px). ` +
          `The flex-1 fix may have regressed.`,
      );
    }
  });
});

// ---------------------------------------------------------------------------
// TC-16: Authenticated user at / → role home (server-side redirect)
// ---------------------------------------------------------------------------
test.describe("Authenticated access to public routes redirects to role home", () => {
  test("TC-16a authenticated USER at / is redirected to /concerts by proxy", async ({
    page,
  }) => {
    // Log in to establish session cookie
    await page.goto("/login");
    await page.getByLabel("Email").fill(SEEDS.user.email);
    await page.getByPlaceholder("Enter your Password").fill(SEEDS.user.password);
    await page.getByRole("button", { name: "Login as User" }).click();
    await expect(page).toHaveURL("/concerts", { timeout: 10_000 });

    // Navigate to / — proxy should redirect to /concerts
    await page.goto("/");
    await expect(page).toHaveURL("/concerts", { timeout: 5_000 });
  });

  test("TC-16b authenticated USER at /login is redirected to /concerts by proxy", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill(SEEDS.user.email);
    await page.getByPlaceholder("Enter your Password").fill(SEEDS.user.password);
    await page.getByRole("button", { name: "Login as User" }).click();
    await expect(page).toHaveURL("/concerts", { timeout: 10_000 });

    await page.goto("/login");
    await expect(page).toHaveURL("/concerts", { timeout: 5_000 });
  });

  test("TC-16c authenticated ADMIN at / is redirected to /admin/concerts by proxy", async ({
    page,
  }) => {
    await page.goto("/admin/login");
    await page.getByLabel("Email").fill(SEEDS.admin.email);
    await page.getByPlaceholder("Enter your Password").fill(SEEDS.admin.password);
    await page.getByRole("button", { name: "Login as Administrator" }).click();
    await expect(page).toHaveURL("/admin/concerts", { timeout: 10_000 });

    await page.goto("/");
    await expect(page).toHaveURL("/admin/concerts", { timeout: 5_000 });
  });
});

// ---------------------------------------------------------------------------
// TC-17: "Switch to Admin" button — session cleared, Back → landing "/"
//
// Behaviour (sidebar.tsx):
//   handleSwitch() → POST /api/auth/logout → window.location.assign("/admin/login")
//
// After the switch:
//   • The session cookie is gone (logout was called).
//   • The browser history has the previous page (/concerts) before /admin/login.
//   • Pressing Back navigates back to /concerts.
//   • The proxy sees no valid session → rewrites to landing "/".
// ---------------------------------------------------------------------------
test.describe("Switch to Admin/User button", () => {
  test("TC-17 USER clicks Switch to Admin → lands on /admin/login → Back → URL is /", async ({
    page,
    context,
  }) => {
    const sidebar = new SidebarPage(page);

    await test.step("log in as USER", async () => {
      await page.context().clearCookies();
      await page.goto("/login");
      await page.getByLabel("Email").fill(SEEDS.user.email);
      await page.getByPlaceholder("Enter your Password").fill(SEEDS.user.password);
      await page.getByRole("button", { name: "Login as User" }).click();
      await expect(page).toHaveURL("/concerts", { timeout: 10_000 });
    });

    await test.step("Switch to Admin button is visible in sidebar", async () => {
      await expect(sidebar.switchButton).toBeVisible();
      await expect(sidebar.switchButton).toHaveText(/Switch to Admin/i);
    });

    await test.step("click Switch to Admin — navigates to /admin/login", async () => {
      await sidebar.switchButton.click();
      await expect(page).toHaveURL("/admin/login", { timeout: 10_000 });
    });

    await test.step("session cookie is cleared after switch", async () => {
      const cookie = await getSessionCookie(context);
      expect(cookie, "dw_session must be cleared after Switch to Admin").toBeUndefined();
    });

    await test.step("pressing Back — proxy guards /concerts → redirects to landing /", async () => {
      await page.goBack();
      // The previous page (/concerts) has no valid session → proxy redirects to "/"
      await expect(page).toHaveURL("/", { timeout: 10_000 });
    });
  });
});
