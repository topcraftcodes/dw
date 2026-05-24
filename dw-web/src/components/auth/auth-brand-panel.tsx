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
        {/* White BrandMark on teal background — override default teal colour. */}
        <BrandMark className="text-secondary-foreground" />
      </header>

      <footer className="space-y-4">
        <blockquote className="text-2xl font-bold leading-snug text-secondary-foreground lg:text-3xl">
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
