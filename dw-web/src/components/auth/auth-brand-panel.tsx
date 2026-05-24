import { BrandMark } from "@/components/brand-mark";

/**
 * AuthBrandPanel — the left teal panel rendered on all three auth pages.
 *
 * Sits on `bg-secondary` (--brand-secondary = #0070a4). Text uses
 * `text-secondary-foreground` (--brand-primary = white) to invert correctly
 * on the coloured background.
 *
 * Static — no props, identical across /login, /admin/login, /register.
 */
export function AuthBrandPanel() {
  return (
    <aside className="flex flex-1 flex-col justify-between bg-secondary px-10 py-10 lg:px-16 lg:py-14">
      <header>
        {/* White BrandMark on teal background — large variant for auth panel. */}
        <BrandMark size="lg" className="text-secondary-foreground" />
      </header>

      <footer className="space-y-3">
        <blockquote className="text-4xl font-bold leading-tight text-secondary-foreground">
          &ldquo;Powering the tools that power the team.&rdquo;
        </blockquote>
        <p className="text-sm leading-relaxed text-secondary-foreground/70">
          Lorem ipsum dolor sit amet consectetur. Elit purus nam gravida
          porttitor nibh urna sit ornare a. Proin dolor morbi id ornare aenean
          non
        </p>
      </footer>
    </aside>
  );
}
