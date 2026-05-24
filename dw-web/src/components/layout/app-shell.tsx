"use client";

import * as React from "react";
import { Menu, Home, Inbox, LogOut, RefreshCw } from "lucide-react";
import { useAuth } from "@/context/auth-context";
import { Sidebar } from "@/components/layout/sidebar";
import { SidebarNavItem } from "@/components/layout/sidebar-nav-item";

interface AppShellProps {
  children: React.ReactNode;
}

/**
 * AppShell — wraps all authenticated app pages with:
 *   - Desktop: fixed left sidebar (Sidebar component)
 *   - Mobile: top strip with hamburger + off-canvas drawer (MobileSidebarDrawer)
 *   - Scrollable main content area
 */
export function AppShell({ children }: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const { user, logout } = useAuth();
  const role = user?.role ?? "USER";

  // Prevent body scroll when drawer is open
  React.useEffect(() => {
    if (drawerOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [drawerOpen]);

  // Guard against the browser back-forward cache (bfcache). After logout or
  // "Switch role" the session cookie is cleared, but pressing Back can restore
  // this authenticated page straight from bfcache WITHOUT a server round-trip,
  // so proxy.ts never re-checks auth. On a bfcache restore (pageshow.persisted)
  // we re-check the session: if it's gone (e.g. user switched roles / logged
  // out), send them to the landing page "/". If still valid, leave the
  // restored page as-is.
  React.useEffect(() => {
    const onPageShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      void fetch("/api/auth/me", { credentials: "same-origin" })
        .then((res) => {
          if (!res.ok) window.location.replace("/");
        })
        .catch(() => {
          window.location.replace("/");
        });
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  async function handleSwitch() {
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
    } catch {
      // Swallow — navigate regardless.
    }
    window.location.assign(role === "ADMIN" ? "/login" : "/admin/login");
  }

  const userNavItems = [
    { href: "/concerts", icon: Home, label: "Home" },
  ] as const;

  const adminNavItems = [
    { href: "/admin/concerts", icon: Home, label: "Home" },
    { href: "/admin/history", icon: Inbox, label: "History" },
  ] as const;

  const navItems = role === "ADMIN" ? adminNavItems : userNavItems;
  const switchLabel = role === "ADMIN" ? "Switch to User" : "Switch to Admin";

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Desktop sidebar */}
      <Sidebar />

      {/* Mobile off-canvas drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="w-56 flex flex-col bg-sidebar h-full shadow-lg">
            {/* Drawer heading */}
            <div className="px-5 py-6">
              <span className="text-2xl font-bold text-sidebar-foreground">
                {role === "ADMIN" ? "Admin" : "User"}
              </span>
            </div>

            <nav className="flex flex-col gap-1 px-3 flex-1">
              {navItems.map((item) => (
                <SidebarNavItem
                  key={item.href}
                  href={item.href}
                  icon={item.icon}
                  label={item.label}
                  onClick={() => setDrawerOpen(false)}
                />
              ))}
              <SidebarNavItem
                href="#"
                icon={RefreshCw}
                label={switchLabel}
                onClick={async () => {
                  setDrawerOpen(false);
                  await handleSwitch();
                }}
              />
            </nav>

            <div className="flex flex-col gap-1 px-3 pb-5">
              <SidebarNavItem
                href="#"
                icon={LogOut}
                label="Logout"
                onClick={async () => {
                  setDrawerOpen(false);
                  await logout();
                }}
              />
            </div>
          </div>

          {/* Backdrop */}
          <div
            className="flex-1 bg-black/40"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Main content */}
      <main className="flex-1 overflow-y-auto">
        {/* Mobile top strip */}
        <div className="flex md:hidden items-center gap-3 px-4 py-3 border-b border-sidebar-border bg-sidebar">
          <button
            type="button"
            aria-label="Open navigation menu"
            onClick={() => setDrawerOpen(true)}
          >
            <Menu className="size-5 text-sidebar-foreground" />
          </button>
          <span className="text-base font-bold text-sidebar-foreground">
            {role === "ADMIN" ? "Admin" : "User"}
          </span>
        </div>

        <div className="p-6 md:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
