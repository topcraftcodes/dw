/**
 * (app)/layout.tsx — AppShell layout for all authenticated pages.
 *
 * This route group (parentheses = no URL segment) applies the sidebar layout
 * to: /concerts, /my-reservations, /admin/concerts, /admin/history.
 *
 * The root layout.tsx continues to render <Navbar> globally, but Navbar
 * suppresses itself for these routes (updated in navbar.tsx).
 */

import { AppShell } from "@/components/layout/app-shell";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
