"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/auth-context";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/brand-mark";

/**
 * Navbar — role-aware top navigation bar.
 *
 * - Shown on protected app pages (/concerts, /admin/concerts).
 * - Hidden on auth pages (/login, /admin/login, /register) — those pages
 *   render AuthLayout which has its own brand treatment.
 * - ADMIN role: shows an "Admin" link to /admin/concerts.
 * - USER role: no Admin link.
 * - Logged-in email always shown when user is authenticated.
 * - Logout button calls POST /api/auth/logout (BFF) to expire the HttpOnly
 *   session cookie, then navigates to /.
 */
export function Navbar() {
  const { user, logout } = useAuth();
  const pathname = usePathname();

  // Do not render navbar on auth pages, the landing page, or authenticated
  // app pages that use the sidebar layout instead.
  const suppressedPrefixes = [
    "/concerts",
    "/my-reservations",
    "/admin/concerts",
    "/admin/history",
    "/admin/",
  ];
  const suppressedExact = ["/login", "/admin/login", "/register", "/admin/register", "/"];
  const isSuppressed =
    suppressedExact.includes(pathname) ||
    suppressedPrefixes.some((p) => pathname === p || pathname.startsWith(p));
  if (isSuppressed) return null;

  // If user is not yet hydrated (SSR/initial render), render a minimal bar
  // to avoid layout shift. The guard on the page itself handles the redirect.
  if (!user) return null;

  return (
    <nav className="sticky top-0 z-50 border-b border-border bg-background">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        {/* Brand */}
        <Link href={user.role === "ADMIN" ? "/admin/concerts" : "/concerts"}>
          <BrandMark />
        </Link>

        {/* Right side */}
        <div className="flex items-center gap-4">
          {/* Admin link — ADMIN role only */}
          {user.role === "ADMIN" && (
            <Link
              href="/admin/concerts"
              className="text-sm font-medium text-foreground hover:text-accent transition-colors"
            >
              Admin
            </Link>
          )}

          {/* Logged-in email */}
          <span className="hidden text-sm text-muted-foreground sm:inline">
            {user.email}
          </span>

          {/* Logout */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => void logout()}
          >
            Logout
          </Button>
        </div>
      </div>
    </nav>
  );
}
