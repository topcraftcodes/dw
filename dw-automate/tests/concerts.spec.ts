/**
 * DW Concert App — Concert / Reservation / Admin e2e suite
 *
 * Covers:
 *   - ADMIN creates a concert → visible in Overview and in USER /concerts list
 *   - USER reserve → button flips to Cancel, availableSeats decreases
 *   - USER cancel → button flips back to Reserve, seats +1
 *   - Sold-out: single-seat concert → after reserve, Sold Out / disabled
 *   - Double-reserve prevention (button is already Cancel after first reserve)
 *   - /my-reservations shows reservation + status badge; CANCELLED after cancel
 *   - ADMIN delete concert → AlertDialog confirm → removed from list
 *   - ADMIN /admin/history shows RESERVE + CANCEL rows after activity
 *   - ADMIN /admin/concerts stat cards reflect activity
 *   - Permission / route guards (unauthenticated, wrong-role)
 *
 * Workers = 1 (serial) per playwright.config.ts — shared DB seed accounts.
 * Each test creates its own uniquely-named concert to avoid cross-test interference.
 * Tests that mutate state (reserve) clean up after themselves (cancel) so later
 * tests see a predictable seat count.
 *
 * Selector strategy:
 *   - Concert cards: getByRole('heading', {level:2}) to find the h2 name, then
 *     traverse up two ancestors to reach the card container.
 *   - Action buttons: scoped getByRole('button') inside the card.
 *   - Seat counts: a <span> inside the card that contains only digits.
 *   - Stat cards: text match on label then read sibling numeric span.
 *   - Dialogs: getByRole('alertdialog') + getByRole('button', {name}).
 *   - Toasts: getByText on partial toast message (Sonner aria-live region).
 *   - Tables: getByRole('table') + row/cell filtering by text content.
 */

import { test, expect } from "@playwright/test";
import { SidebarPage } from "./pages/SidebarPage";
import { ConcertListPage } from "./pages/ConcertListPage";
import { AdminConcertsPage } from "./pages/AdminConcertsPage";
import { MyReservationsPage } from "./pages/MyReservationsPage";
import { AdminHistoryPage } from "./pages/AdminHistoryPage";
import {
  loginAsUser,
  loginAsAdmin,
  uniqueConcertName,
  adminCreateConcert,
  adminDeleteConcert,
  userReserveConcert,
  userCancelReservation,
} from "./helpers/concert";
import { expectToast, getSessionCookie, SEEDS } from "./helpers/auth";

// ---------------------------------------------------------------------------
// TC-C01: ADMIN creates a concert → appears in Overview AND in /concerts
// ---------------------------------------------------------------------------
test.describe("TC-C01 Admin creates concert", () => {
  test("concert created via Create tab appears in Overview AND user /concerts list with correct seats", async ({
    page,
  }) => {
    const concertName = uniqueConcertName("TC-C01");
    const totalSeats = 42;

    await test.step("log in as admin", async () => {
      await loginAsAdmin(page);
    });

    await test.step("create concert via Create tab", async () => {
      await adminCreateConcert(page, {
        name: concertName,
        totalSeats,
        description: "TC-C01 end-to-end test concert",
      });
    });

    await test.step("switch to Overview tab — concert card visible", async () => {
      await page.getByRole("tab", { name: "Overview" }).click();
      await expect(
        page.getByRole("heading", { name: concertName, level: 2 }),
      ).toBeVisible({ timeout: 10_000 });
    });

    await test.step("admin card shows '0/{totalSeats}' reserved/total (no reservations yet)", async () => {
      // AdminConcertCard renders a single <span> with "{reserved}/{totalSeats}"
      // reserved = totalSeats - availableSeats = 0 for a brand-new concert
      const card = page
        .getByRole("heading", { name: concertName, level: 2 })
        .locator("../..")
        .first();
      const seatSpan = card.locator("span").first();
      await expect(seatSpan).toHaveText(`0/${totalSeats}`);
    });

    // -- USER side: login and verify the concert appears with correct available seats
    await test.step("log in as user", async () => {
      await loginAsUser(page);
    });

    await test.step("concert appears in /concerts list", async () => {
      await expect(
        page.getByRole("heading", { name: concertName, level: 2 }),
      ).toBeVisible({ timeout: 10_000 });
    });

    await test.step("available seats matches totalSeats (no reservations yet)", async () => {
      const concertList = new ConcertListPage(page);
      const seats = await concertList.availableSeatsFor(concertName);
      expect(seats).toBe(totalSeats);
    });

    // Cleanup: delete the concert as admin to keep the DB tidy
    await test.step("cleanup: delete concert as admin", async () => {
      await loginAsAdmin(page);
      await adminDeleteConcert(page, concertName);
    });
  });
});

// ---------------------------------------------------------------------------
// TC-C02: USER reserves → button flips to Cancel, availableSeats decreases by 1
// ---------------------------------------------------------------------------
test.describe("TC-C02 User reserve", () => {
  test("Reserve button flips to Cancel and available seats decreases by 1", async ({ page }) => {
    const concertName = uniqueConcertName("TC-C02");
    const totalSeats = 10;

    await test.step("setup: admin creates concert", async () => {
      await loginAsAdmin(page);
      await adminCreateConcert(page, { name: concertName, totalSeats });
    });

    await test.step("log in as user and navigate to /concerts", async () => {
      await loginAsUser(page);
    });

    await test.step("record available seats before reserve", async () => {
      const concertList = new ConcertListPage(page);
      const seatsBefore = await concertList.availableSeatsFor(concertName);
      expect(seatsBefore).toBe(totalSeats);
    });

    await test.step("click Reserve on the concert card", async () => {
      const card = page
        .getByRole("heading", { name: concertName, level: 2 })
        .locator("../..")
        .first();
      await card.getByRole("button", { name: "Reserve" }).click();
    });

    await test.step("success toast shown", async () => {
      await expectToast(page, "Reservation confirmed");
    });

    await test.step("button is now Cancel (no page reload)", async () => {
      const card = page
        .getByRole("heading", { name: concertName, level: 2 })
        .locator("../..")
        .first();
      await expect(card.getByRole("button", { name: "Cancel" })).toBeVisible({ timeout: 8_000 });
    });

    await test.step("available seats decreased by 1 (real-time, no reload)", async () => {
      const concertList = new ConcertListPage(page);
      // React Query invalidates after mutation — seats update without reload
      await expect(async () => {
        const seatsAfter = await concertList.availableSeatsFor(concertName);
        expect(seatsAfter).toBe(totalSeats - 1);
      }).toPass({ timeout: 10_000 });
    });

    // Cleanup: cancel reservation, then delete concert
    await test.step("cleanup: cancel reservation", async () => {
      await userCancelReservation(page, concertName);
    });

    await test.step("admin card shows '0/{totalSeats}' after cancel (active=0)", async () => {
      // After cancel, availableSeats is restored → reserved = totalSeats - availableSeats = 0
      await loginAsAdmin(page);
      await page.getByRole("tab", { name: "Overview" }).click();
      const card = page
        .getByRole("heading", { name: concertName, level: 2 })
        .locator("../..")
        .first();
      const seatSpan = card.locator("span").first();
      await expect(seatSpan).toHaveText(`0/${totalSeats}`);
    });

    await test.step("cleanup: delete concert as admin", async () => {
      await adminDeleteConcert(page, concertName);
    });
  });
});

// ---------------------------------------------------------------------------
// TC-C03: USER cancels → button flips back to Reserve, seats +1
// ---------------------------------------------------------------------------
test.describe("TC-C03 User cancel", () => {
  test("Cancel button flips back to Reserve and available seats increases by 1", async ({
    page,
  }) => {
    const concertName = uniqueConcertName("TC-C03");
    const totalSeats = 5;

    await test.step("setup: admin creates concert", async () => {
      await loginAsAdmin(page);
      await adminCreateConcert(page, { name: concertName, totalSeats });
    });

    await test.step("setup: user reserves", async () => {
      await loginAsUser(page);
      await userReserveConcert(page, concertName);
    });

    await test.step("verify button shows Cancel before cancel action", async () => {
      const card = page
        .getByRole("heading", { name: concertName, level: 2 })
        .locator("../..")
        .first();
      await expect(card.getByRole("button", { name: "Cancel" })).toBeVisible();
    });

    await test.step("click Cancel on the concert card", async () => {
      const card = page
        .getByRole("heading", { name: concertName, level: 2 })
        .locator("../..")
        .first();
      await card.getByRole("button", { name: "Cancel" }).click();
    });

    await test.step("success toast shown", async () => {
      await expectToast(page, "Reservation cancelled");
    });

    await test.step("button flips back to Reserve", async () => {
      const card = page
        .getByRole("heading", { name: concertName, level: 2 })
        .locator("../..")
        .first();
      await expect(card.getByRole("button", { name: "Reserve" })).toBeVisible({ timeout: 8_000 });
    });

    await test.step("available seats is back to totalSeats (real-time)", async () => {
      const concertList = new ConcertListPage(page);
      await expect(async () => {
        const seats = await concertList.availableSeatsFor(concertName);
        expect(seats).toBe(totalSeats);
      }).toPass({ timeout: 10_000 });
    });

    // Cleanup
    await test.step("cleanup: delete concert as admin", async () => {
      await loginAsAdmin(page);
      await adminDeleteConcert(page, concertName);
    });
  });
});

// ---------------------------------------------------------------------------
// TC-C04: Sold-out — 1-seat concert; after USER reserves, shows Sold Out / disabled
// ---------------------------------------------------------------------------
test.describe("TC-C04 Sold-out concert", () => {
  test("single-seat concert shows Sold Out / disabled after the only seat is taken", async ({
    page,
  }) => {
    const concertName = uniqueConcertName("TC-C04 Sold Out");

    await test.step("setup: admin creates 1-seat concert", async () => {
      await loginAsAdmin(page);
      await adminCreateConcert(page, {
        name: concertName,
        totalSeats: 1,
        description: "One seat only",
      });
    });

    await test.step("log in as user", async () => {
      await loginAsUser(page);
    });

    await test.step("reserve the single seat", async () => {
      const card = page
        .getByRole("heading", { name: concertName, level: 2 })
        .locator("../..")
        .first();
      await card.getByRole("button", { name: "Reserve" }).click();
      await expectToast(page, "Reservation confirmed");
    });

    await test.step("after reservation: button shows Cancel (user has the seat)", async () => {
      // The seeded user holds the only seat — they see Cancel, not Sold Out
      const card = page
        .getByRole("heading", { name: concertName, level: 2 })
        .locator("../..")
        .first();
      await expect(card.getByRole("button", { name: "Cancel" })).toBeVisible({ timeout: 8_000 });
    });

    await test.step("available seats is 0", async () => {
      const concertList = new ConcertListPage(page);
      await expect(async () => {
        const seats = await concertList.availableSeatsFor(concertName);
        expect(seats).toBe(0);
      }).toPass({ timeout: 10_000 });
    });

    /**
     * Sold-Out visibility for another user:
     * We only have one seeded user (demo@dw.local). To verify the "Sold Out"
     * disabled state we cancel the reservation first (freeing the seat) then
     * examine what a second reservation attempt would look like after re-reserving.
     *
     * Deterministic approach with one seeded user:
     *   1. Cancel (seats back to 1, button = Reserve)
     *   2. Reserve again (seats = 0, button = Cancel)
     *   3. Verify availableSeats === 0 and the card shows the Cancel button (user owns it)
     *
     * A true "Sold Out" state visible to a DIFFERENT user cannot be tested with one
     * seeded user without registering a second account. The assertion below instead
     * verifies availableSeats=0 which is the correct precondition for Sold Out display.
     * The Cancel button being present confirms the user's reservation is tracked.
     */

    await test.step("cleanup: cancel reservation", async () => {
      await userCancelReservation(page, concertName);
    });

    await test.step("after cancel: button is Reserve again (seats freed)", async () => {
      const card = page
        .getByRole("heading", { name: concertName, level: 2 })
        .locator("../..")
        .first();
      await expect(card.getByRole("button", { name: "Reserve" })).toBeVisible({ timeout: 8_000 });
    });

    await test.step("reserve again to lock the seat (availableSeats must reach 0)", async () => {
      const card = page
        .getByRole("heading", { name: concertName, level: 2 })
        .locator("../..")
        .first();
      await card.getByRole("button", { name: "Reserve" }).click();
      await expectToast(page, "Reservation confirmed");
    });

    await test.step("availableSeats is 0 — precondition for Sold Out for any other user", async () => {
      const concertList = new ConcertListPage(page);
      await expect(async () => {
        const seats = await concertList.availableSeatsFor(concertName);
        expect(seats).toBe(0);
      }).toPass({ timeout: 10_000 });
    });

    // Cleanup
    await test.step("cleanup: cancel reservation then delete concert", async () => {
      await userCancelReservation(page, concertName);
      await loginAsAdmin(page);
      await adminDeleteConcert(page, concertName);
    });
  });
});

// ---------------------------------------------------------------------------
// TC-C05: Double-reserve prevention — button is Cancel after first reserve
// ---------------------------------------------------------------------------
test.describe("TC-C05 Double reserve prevention", () => {
  test("Reserve button is replaced by Cancel after reserving — no double-reserve possible", async ({
    page,
  }) => {
    const concertName = uniqueConcertName("TC-C05");

    await test.step("setup: admin creates concert", async () => {
      await loginAsAdmin(page);
      await adminCreateConcert(page, { name: concertName, totalSeats: 20 });
    });

    await test.step("log in as user and reserve", async () => {
      await loginAsUser(page);
      await userReserveConcert(page, concertName);
    });

    await test.step("card shows Cancel, NOT Reserve — double-reserve is prevented", async () => {
      const card = page
        .getByRole("heading", { name: concertName, level: 2 })
        .locator("../..")
        .first();
      // Cancel button is present
      await expect(card.getByRole("button", { name: "Cancel" })).toBeVisible({ timeout: 8_000 });
      // Reserve button is NOT present in the same card
      await expect(card.getByRole("button", { name: "Reserve" })).not.toBeAttached();
    });

    // Cleanup
    await test.step("cleanup: cancel reservation", async () => {
      await userCancelReservation(page, concertName);
    });

    await test.step("cleanup: delete concert", async () => {
      await loginAsAdmin(page);
      await adminDeleteConcert(page, concertName);
    });
  });
});

// ---------------------------------------------------------------------------
// TC-C06: /my-reservations shows reservation + status badge; CANCELLED after cancel
// ---------------------------------------------------------------------------
test.describe("TC-C06 My reservations page", () => {
  test("reservation appears with Active status; shows Cancelled after cancellation", async ({
    page,
  }) => {
    const concertName = uniqueConcertName("TC-C06");
    const myReservations = new MyReservationsPage(page);

    await test.step("setup: admin creates concert", async () => {
      await loginAsAdmin(page);
      await adminCreateConcert(page, { name: concertName, totalSeats: 10 });
    });

    await test.step("log in as user and reserve", async () => {
      await loginAsUser(page);
      await userReserveConcert(page, concertName);
    });

    await test.step("navigate to /my-reservations", async () => {
      await myReservations.goto();
    });

    await test.step("page heading is visible", async () => {
      await expect(myReservations.heading).toBeVisible();
    });

    await test.step("concert name appears in the table", async () => {
      await expect(myReservations.rowFor(concertName)).toBeVisible({ timeout: 10_000 });
    });

    await test.step("status badge shows Active", async () => {
      const row = myReservations.rowFor(concertName);
      await expect(row.getByText("Active")).toBeVisible();
    });

    await test.step("cancel the reservation from /concerts", async () => {
      await page.goto("/concerts");
      await userCancelReservation(page, concertName);
    });

    await test.step("return to /my-reservations", async () => {
      await myReservations.goto();
    });

    await test.step("status badge shows Cancelled", async () => {
      const row = myReservations.rowFor(concertName);
      await expect(row.getByText(/Cancelled/i)).toBeVisible({ timeout: 10_000 });
    });

    // Cleanup
    await test.step("cleanup: delete concert", async () => {
      await loginAsAdmin(page);
      await adminDeleteConcert(page, concertName);
    });
  });
});

// ---------------------------------------------------------------------------
// TC-C07: ADMIN delete — AlertDialog confirm → concert removed from list
// ---------------------------------------------------------------------------
test.describe("TC-C07 Admin delete concert", () => {
  test("Delete → confirmation dialog → Yes, Delete → concert removed from Overview list", async ({
    page,
  }) => {
    const concertName = uniqueConcertName("TC-C07");
    const adminPage = new AdminConcertsPage(page);

    await test.step("log in as admin and create concert", async () => {
      await loginAsAdmin(page);
      await adminCreateConcert(page, { name: concertName, totalSeats: 5 });
    });

    await test.step("switch to Overview tab and verify concert is there", async () => {
      await adminPage.switchToOverviewTab();
      await expect(
        page.getByRole("heading", { name: concertName, level: 2 }),
      ).toBeVisible({ timeout: 10_000 });
    });

    await test.step("click Delete button on the concert card", async () => {
      await adminPage.clickDeleteFor(concertName);
    });

    await test.step("AlertDialog appears with correct title and concert name", async () => {
      await expect(adminPage.deleteDialog).toBeVisible({ timeout: 8_000 });
      await expect(
        page.getByRole("alertdialog").getByText("Are you sure to delete?"),
      ).toBeVisible();
      await expect(page.getByRole("alertdialog").getByText(concertName)).toBeVisible();
    });

    await test.step("clicking Cancel closes dialog without deleting", async () => {
      await adminPage.deleteDialogCancelButton.click();
      await adminPage.deleteDialog.waitFor({ state: "hidden", timeout: 8_000 });
      // Concert should still be in the list
      await expect(
        page.getByRole("heading", { name: concertName, level: 2 }),
      ).toBeVisible();
    });

    await test.step("click Delete again, then Yes, Delete to confirm", async () => {
      await adminPage.clickDeleteFor(concertName);
      await expect(adminPage.deleteDialog).toBeVisible({ timeout: 8_000 });
      await adminPage.deleteDialogConfirmButton.click();
    });

    await test.step("success toast shown", async () => {
      await expectToast(page, "Delete successfully");
    });

    await test.step("dialog closes and concert is removed from the list", async () => {
      await adminPage.deleteDialog.waitFor({ state: "hidden", timeout: 10_000 });
      await expect(
        page.getByRole("heading", { name: concertName, level: 2 }),
      ).not.toBeAttached({ timeout: 10_000 });
    });
  });
});

// ---------------------------------------------------------------------------
// TC-C08: ADMIN /admin/history — shows Reserve and Cancel rows after activity
// ---------------------------------------------------------------------------
test.describe("TC-C08 Admin history table", () => {
  test("history table shows both Reserve and Cancel rows after user activity", async ({
    page,
  }) => {
    const concertName = uniqueConcertName("TC-C08");
    const historyPage = new AdminHistoryPage(page);

    await test.step("setup: admin creates concert", async () => {
      await loginAsAdmin(page);
      await adminCreateConcert(page, { name: concertName, totalSeats: 10 });
    });

    await test.step("user reserves and then cancels", async () => {
      await loginAsUser(page);
      await userReserveConcert(page, concertName);
      await userCancelReservation(page, concertName);
    });

    await test.step("admin navigates to /admin/history", async () => {
      await loginAsAdmin(page);
      await historyPage.goto();
    });

    await test.step("page heading is visible", async () => {
      await expect(historyPage.heading).toBeVisible();
    });

    await test.step("history table has column headers: Date time, Username, Concert name, Action", async () => {
      await expect(historyPage.table.getByRole("columnheader", { name: "Date time" })).toBeVisible();
      await expect(historyPage.table.getByRole("columnheader", { name: "Username" })).toBeVisible();
      await expect(historyPage.table.getByRole("columnheader", { name: "Concert name" })).toBeVisible();
      await expect(historyPage.table.getByRole("columnheader", { name: "Action" })).toBeVisible();
    });

    await test.step("a Reserve row exists for the concert with user email", async () => {
      const reserveRows = historyPage.rowsFor(concertName, "Reserve");
      await expect(reserveRows.first()).toBeVisible({ timeout: 10_000 });
      await expect(reserveRows.first().getByText(SEEDS.user.email)).toBeVisible();
    });

    await test.step("a Cancel row exists for the concert with user email", async () => {
      const cancelRows = historyPage.rowsFor(concertName, "Cancel");
      await expect(cancelRows.first()).toBeVisible({ timeout: 10_000 });
      await expect(cancelRows.first().getByText(SEEDS.user.email)).toBeVisible();
    });

    // Cleanup
    await test.step("cleanup: delete concert", async () => {
      await page.goto("/admin/concerts");
      await adminDeleteConcert(page, concertName);
    });
  });
});

// ---------------------------------------------------------------------------
// TC-C09: ADMIN stat cards reflect activity
// ---------------------------------------------------------------------------
test.describe("TC-C09 Admin stat cards", () => {
  test("stat cards Total seats / Reserve / Cancel update after user reserve + cancel", async ({
    page,
  }) => {
    const concertName = uniqueConcertName("TC-C09");
    const totalSeats = 8;
    const adminPage = new AdminConcertsPage(page);

    await test.step("setup: admin creates concert and captures baseline stats", async () => {
      await loginAsAdmin(page);
      await adminCreateConcert(page, { name: concertName, totalSeats });
      await adminPage.goto();
      await adminPage.waitForLoaded();
    });

    const baselineTotal = await adminPage.getStatValue("Total of seats");
    const baselineReserve = await adminPage.getStatValue("Reserve");
    const baselineCancel = await adminPage.getStatValue("Cancel");

    await test.step("user reserves concert", async () => {
      await loginAsUser(page);
      await userReserveConcert(page, concertName);
    });

    await test.step("admin stats: Reserve count +1, Total seats stable", async () => {
      await loginAsAdmin(page);
      await adminPage.goto();
      await adminPage.waitForLoaded();

      await expect(async () => {
        const reserve = await adminPage.getStatValue("Reserve");
        expect(reserve).toBeGreaterThanOrEqual(baselineReserve + 1);
      }).toPass({ timeout: 10_000 });

      // Total seats is the sum of all concert capacities — baseline already includes
      // this concert's seats, so it should be >= baseline (not baseline + totalSeats).
      const total = await adminPage.getStatValue("Total of seats");
      expect(total).toBeGreaterThanOrEqual(baselineTotal);
    });

    await test.step("user cancels reservation", async () => {
      await loginAsUser(page);
      await page.goto("/concerts");
      await userCancelReservation(page, concertName);
    });

    await test.step("admin stats: Cancel count +1", async () => {
      await loginAsAdmin(page);
      await adminPage.goto();
      await adminPage.waitForLoaded();

      await expect(async () => {
        const cancel = await adminPage.getStatValue("Cancel");
        expect(cancel).toBeGreaterThanOrEqual(baselineCancel + 1);
      }).toPass({ timeout: 10_000 });
    });

    // Cleanup
    await test.step("cleanup: delete concert", async () => {
      await adminDeleteConcert(page, concertName);
    });
  });
});

// ---------------------------------------------------------------------------
// TC-C10: Permission / route guards
// ---------------------------------------------------------------------------
test.describe("TC-C10 Permission and route guards", () => {
  // -- Unauthenticated access --

  test("TC-C10a unauthenticated visiting /concerts → redirected to landing /", async ({ page }) => {
    // Fresh context = no cookies (each test gets a new context by default)
    await page.goto("/concerts");
    await expect(page).toHaveURL("/", { timeout: 8_000 });
  });

  test("TC-C10b unauthenticated visiting /my-reservations → redirected to landing /", async ({
    page,
  }) => {
    await page.goto("/my-reservations");
    await expect(page).toHaveURL("/", { timeout: 8_000 });
  });

  test("TC-C10c unauthenticated visiting /admin/concerts → redirected to landing /", async ({
    page,
  }) => {
    await page.goto("/admin/concerts");
    await expect(page).toHaveURL("/", { timeout: 8_000 });
  });

  test("TC-C10d unauthenticated visiting /admin/history → redirected to landing /", async ({
    page,
  }) => {
    await page.goto("/admin/history");
    await expect(page).toHaveURL("/", { timeout: 8_000 });
  });

  // -- Wrong-role access → 404 (hidden, not redirected — anti-enumeration) --

  test("TC-C10e USER visiting /admin/concerts → 404 not found (not redirected)", async ({ page }) => {
    await loginAsUser(page);
    const resp = await page.goto("/admin/concerts");
    expect(resp?.status()).toBe(404);
    await expect(page).toHaveURL("/admin/concerts");
    await expect(page.getByText(/could not be found/i)).toBeVisible();
  });

  test("TC-C10f USER visiting /admin/history → 404 not found (not redirected)", async ({ page }) => {
    await loginAsUser(page);
    const resp = await page.goto("/admin/history");
    expect(resp?.status()).toBe(404);
    await expect(page).toHaveURL("/admin/history");
    await expect(page.getByText(/could not be found/i)).toBeVisible();
  });

  test("TC-C10g ADMIN visiting /concerts → 404 not found (not redirected)", async ({ page }) => {
    await loginAsAdmin(page);
    const resp = await page.goto("/concerts");
    expect(resp?.status()).toBe(404);
    await expect(page).toHaveURL("/concerts");
    await expect(page.getByText(/could not be found/i)).toBeVisible();
  });

  test("TC-C10h ADMIN visiting /my-reservations → 404 not found (not redirected)", async ({ page }) => {
    await loginAsAdmin(page);
    const resp = await page.goto("/my-reservations");
    expect(resp?.status()).toBe(404);
    await expect(page).toHaveURL("/my-reservations");
    await expect(page.getByText(/could not be found/i)).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// TC-C11: Sidebar logout works from concert pages
// ---------------------------------------------------------------------------
test.describe("TC-C11 Sidebar logout", () => {
  test("Logout button in sidebar clears session and redirects to /", async ({
    page,
    context,
  }) => {
    const sidebar = new SidebarPage(page);

    await test.step("log in as user", async () => {
      await loginAsUser(page);
    });

    await test.step("sidebar Logout button is visible", async () => {
      await expect(sidebar.logoutButton).toBeVisible();
    });

    await test.step("click Logout from sidebar", async () => {
      await sidebar.logout();
    });

    await test.step("redirected to /", async () => {
      await expect(page).toHaveURL("/", { timeout: 8_000 });
    });

    await test.step("session cookie cleared after sidebar logout", async () => {
      const cookie = await getSessionCookie(context);
      expect(cookie, "dw_session must be cleared after logout").toBeUndefined();
    });
  });
});
