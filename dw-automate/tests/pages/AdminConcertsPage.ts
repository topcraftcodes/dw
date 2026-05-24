import { type Page, type Locator } from "@playwright/test";

/**
 * Page Object for /admin/concerts (ADMIN home).
 *
 * DOM structure:
 *
 * Stat cards (stat-card.tsx) — three cards in a grid:
 *   <div class="rounded-xl p-6 flex flex-col items-center gap-2 bg-... text-...">
 *     <svg aria-hidden />
 *     <span class="text-sm font-medium opacity-90">{label}</span>
 *     <span class="text-4xl font-bold">{value}</span>
 *   </div>
 *
 * Labels rendered: "Total of seats", "Reserve", "Cancel"
 * API fields: totalSeats → "Total of seats", reserveCount → "Reserve", cancelCount → "Cancel"
 *
 * Tabs: shadcn Tabs with role="tab" triggers "Overview" and "Create".
 *
 * Create form (create-concert-form.tsx):
 *   - getByPlaceholder("Please input concert name")
 *   - getByPlaceholder("Please input total of seat")
 *   - getByPlaceholder("Please input description")
 *   - getByRole("button", {name:"Save"})
 *
 * Delete dialog (delete-concert-dialog.tsx): role="alertdialog"
 *   - Title: "Are you sure to delete?"
 *   - Buttons: "Cancel", "Yes, Delete"
 */
export class AdminConcertsPage {
  readonly page: Page;

  readonly overviewTab: Locator;
  readonly createTab: Locator;

  readonly concertNameInput: Locator;
  readonly totalSeatsInput: Locator;
  readonly descriptionInput: Locator;
  readonly saveButton: Locator;

  readonly deleteDialog: Locator;
  readonly deleteDialogConfirmButton: Locator;
  readonly deleteDialogCancelButton: Locator;

  constructor(page: Page) {
    this.page = page;

    this.overviewTab = page.getByRole("tab", { name: "Overview" });
    this.createTab = page.getByRole("tab", { name: "Create" });

    this.concertNameInput = page.getByPlaceholder("Please input concert name");
    this.totalSeatsInput = page.getByPlaceholder("Please input total of seat");
    this.descriptionInput = page.getByPlaceholder("Please input description");
    this.saveButton = page.getByRole("button", { name: "Save" });

    this.deleteDialog = page.getByRole("alertdialog");
    this.deleteDialogConfirmButton = page.getByRole("button", { name: "Yes, Delete" });
    this.deleteDialogCancelButton = page.getByRole("button", { name: "Cancel" });
  }

  async goto(): Promise<void> {
    await this.page.goto("/admin/concerts");
    await this.page.waitForLoadState("domcontentloaded");
  }

  async switchToCreateTab(): Promise<void> {
    await this.createTab.click();
  }

  async switchToOverviewTab(): Promise<void> {
    await this.overviewTab.click();
  }

  /**
   * Click the Delete button on the named concert card.
   * Opens the AlertDialog but does NOT confirm.
   */
  async clickDeleteFor(concertName: string): Promise<void> {
    const card = this.page
      .getByRole("heading", { name: concertName, level: 2 })
      .locator("../..")
      .first();
    await card.getByRole("button", { name: "Delete" }).click();
  }

  /**
   * Get the numeric value displayed in a stat card by its label text.
   *
   * Stat card DOM (stat-card.tsx):
   *   <div class="rounded-xl p-6 flex flex-col items-center gap-2 ...">
   *     <svg aria-hidden />
   *     <span class="text-sm font-medium opacity-90">{label}</span>
   *     <span class="text-4xl font-bold">{value}</span>
   *   </div>
   *
   * Strategy: use XPath to find the label span, walk up to the stat card div
   * (its parent), then find the next span sibling (the value span).
   * XPath: //span[normalize-space(text())='{label}']/following-sibling::span[1]
   */
  async getStatValue(label: "Total of seats" | "Reserve" | "Cancel"): Promise<number> {
    const valueSpan = this.page.locator(
      `xpath=//span[normalize-space(text())="${label}"]/following-sibling::span[1]`,
    );
    const text = await valueSpan.first().textContent();
    return parseInt((text ?? "0").replace(/,/g, ""), 10);
  }

  /** Wait for all skeletons to disappear (stats loaded + concert list loaded). */
  async waitForLoaded(): Promise<void> {
    await this.page.waitForFunction(
      () => document.querySelectorAll('[data-slot="skeleton"]').length === 0,
      { timeout: 15_000 },
    );
  }
}
