"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface SidebarNavItemProps {
  href: string;
  icon: LucideIcon;
  label: string;
  /**
   * For action items (Switch, Logout): renders a button that calls this handler
   * without navigating (href="#").
   * For navigation items in the mobile drawer: close callback to run in addition
   * to normal Link navigation.
   */
  onClick?: () => void;
}

/**
 * SidebarNavItem — renders as a Link when href is a real path, or a button
 * for action items (Switch, Logout) where href="#".
 *
 * Active state is derived from the current pathname for Link items.
 */
export function SidebarNavItem({ href, icon: Icon, label, onClick }: SidebarNavItemProps) {
  const pathname = usePathname();
  const isActive = href !== "#" && (pathname === href || pathname.startsWith(href + "/"));

  const className = cn(
    "flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md w-full transition-colors",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
    isActive
      ? "bg-sidebar-accent text-sidebar-accent-foreground"
      : "text-sidebar-foreground hover:bg-sidebar-accent/50",
  );

  // Action items (Switch, Logout) use a button — they have href="#" and a handler.
  if (href === "#" && onClick) {
    return (
      <button type="button" className={className} onClick={onClick}>
        <Icon className="size-4 shrink-0" />
        {label}
      </button>
    );
  }

  // Navigation items are Links. The optional onClick fires alongside navigation
  // (e.g. closing the mobile drawer).
  return (
    <Link href={href} className={className} onClick={onClick}>
      <Icon className="size-4 shrink-0" />
      {label}
    </Link>
  );
}
