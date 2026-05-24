"use client";

import * as React from "react";
import { Home, Inbox, LogOut, RefreshCw } from "lucide-react";
import { useAuth } from "@/context/auth-context";
import { SidebarNavItem } from "@/components/layout/sidebar-nav-item";

/**
 * Sidebar — desktop sidebar (hidden on mobile, handled by MobileSidebarDrawer).
 *
 * "Switch to Admin / Switch to User" performs a logout then hard-navigates to
 * the other portal's login page. It does NOT use useAuth.logout() because that
 * always navigates to /. Instead we call the logout BFF endpoint directly and
 * use window.location.assign for the destination.
 */
export function Sidebar() {
  const { user, logout } = useAuth();
  const role = user?.role ?? "USER";

  async function handleSwitch() {
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
    } catch {
      // Swallow network errors — navigate regardless.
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
    <aside className="hidden md:flex w-56 flex-col border-r border-sidebar-border bg-sidebar h-full">
      {/* Brand heading */}
      <div className="px-5 py-6">
        <span className="text-2xl font-bold text-sidebar-foreground">
          {role === "ADMIN" ? "Admin" : "User"}
        </span>
      </div>

      {/* Navigation items — Home, (History for admin), then Switch (top group) */}
      <nav className="flex flex-col gap-1 px-3 flex-1">
        {navItems.map((item) => (
          <SidebarNavItem key={item.href} href={item.href} icon={item.icon} label={item.label} />
        ))}
        <SidebarNavItem
          href="#"
          icon={RefreshCw}
          label={switchLabel}
          onClick={() => void handleSwitch()}
        />
      </nav>

      {/* Bottom action — Logout only (pinned bottom) */}
      <div className="flex flex-col gap-1 px-3 pb-5">
        <SidebarNavItem
          href="#"
          icon={LogOut}
          label="Logout"
          onClick={() => void logout()}
        />
      </div>
    </aside>
  );
}
