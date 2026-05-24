import { type Page, type Locator } from "@playwright/test";

/**
 * Page Object for /concerts (USER home).
 *
 * Concert card DOM structure (from concert-card.tsx):
 *   <div class="concert-card rounded-xl border border-border bg-card p-6 flex flex-col gap-4">
 *     <div>
 *       <h2 class="text-xl font-semibold text-secondary mb-2">{name}</h2>
 *       <hr />
 *     </div>
 *     <p class="text-sm text-foreground leading-relaxed">{description}</p>
 *     <div class="flex items-center justify-between mt-auto">
 *       <div class="flex items-center gap-1.5 text-sm text-muted-foreground">
 *         <svg aria-hidden="true" />          ← Users lucide icon (no text)
 *         <span>{availableSeats}</span>       ← ONLY span in the card
 *       </div>
 *       <button>{Reserve | Cancel | Sold Out}</button>
 *     </div>
 *   </div>
 *
 * The seat count <span> is the ONLY <span> element in the card. The h2, p, and
 * button all contain plain text nodes, not span elements. This makes
 * `card.locator('span').first()` a robust selector for the seat count.
 *
 * Card locator: h2 heading → ../.. (up through the wrapping div to the card div).
 */
export class ConcertListPage {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async goto(): Promise<void> {
    await this.page.goto("/concerts");
    await this.page.waitForLoadState("domcontentloaded");
  }

  /**
   * The outer concert-card div for a concert by name.
   * DOM path: concert-card > div > h2 → ../.. from h2 = concert-card.
   */
  cardFor(concertName: string): Locator {
    return this.page
      .getByRole("heading", { name: concertName, level: 2 })
      .locator("../..")
      .first();
  }

  /** The Reserve / Cancel / Sold Out button inside the card. */
  actionButtonFor(concertName: string): Locator {
    return this.cardFor(concertName).getByRole("button").first();
  }

  /**
   * Returns the available seat count for a concert card.
   *
   * The seat count <span> is the only <span> element in the concert card —
   * all other text (name, description, button label) uses plain text nodes.
   */
  async availableSeatsFor(concertName: string): Promise<number> {
    const card = this.cardFor(concertName);
    const seatSpan = card.locator("span").first();
    const text = await seatSpan.textContent();
    return parseInt((text ?? "0").replace(/,/g, ""), 10);
  }

  /** Wait for skeleton loading state to clear. */
  async waitForLoaded(): Promise<void> {
    await this.page.waitForFunction(
      () => document.querySelectorAll('[data-slot="skeleton"]').length === 0,
      { timeout: 15_000 },
    );
  }
}
