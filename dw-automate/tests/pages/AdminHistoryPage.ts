import { type Page, type Locator } from "@playwright/test";

/**
 * Page Object for /admin/history.
 *
 * Renders a table with columns: Date time | Username | Concert name | Action.
 * Action values: "Reserve" | "Cancel" (plain text, per spec §7.6).
 */
export class AdminHistoryPage {
  readonly page: Page;
  readonly heading: Locator;
  readonly table: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByRole("heading", { name: "History" });
    this.table = page.getByRole("table");
  }

  async goto(): Promise<void> {
    await this.page.goto("/admin/history");
    await this.page.waitForLoadState("domcontentloaded");
  }

  /**
   * Get all rows from the history table body (excludes header row).
   */
  allRows(): Locator {
    return this.table.getByRole("row").filter({ hasNot: this.page.getByRole("columnheader") });
  }

  /**
   * Find rows matching both a concert name and an action ("Reserve" | "Cancel").
   */
  rowsFor(concertName: string, action: "Reserve" | "Cancel"): Locator {
    return this.table
      .getByRole("row")
      .filter({ hasText: concertName })
      .filter({ hasText: action });
  }

  /**
   * Count rows matching a concert name and action.
   */
  async countFor(concertName: string, action: "Reserve" | "Cancel"): Promise<number> {
    return this.rowsFor(concertName, action).count();
  }
}
