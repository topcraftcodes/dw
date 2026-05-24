import { type Page, type Locator } from "@playwright/test";

/**
 * Page Object for /my-reservations (USER).
 *
 * Renders a table with columns: Concert Name | Date Booked | Status.
 * Status badges: "Active" (green) | "Cancelled" (muted).
 *
 * No sidebar nav link for this route per spec — accessed directly by URL.
 */
export class MyReservationsPage {
  readonly page: Page;
  readonly heading: Locator;
  readonly table: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByRole("heading", { name: "My Reservations" });
    this.table = page.getByRole("table");
  }

  async goto(): Promise<void> {
    await this.page.goto("/my-reservations");
    await this.page.waitForLoadState("domcontentloaded");
  }

  /**
   * Returns the table row locator for a reservation matching the concert name.
   * Uses the table body row filtering by concert name text.
   */
  rowFor(concertName: string): Locator {
    return this.table.getByRole("row").filter({ hasText: concertName });
  }

  /**
   * Returns the status badge text for a given concert reservation row.
   */
  async statusFor(concertName: string): Promise<string> {
    const row = this.rowFor(concertName);
    // Status badge is the last cell in the row
    const cells = row.getByRole("cell");
    const count = await cells.count();
    return (await cells.nth(count - 1).textContent()) ?? "";
  }
}
