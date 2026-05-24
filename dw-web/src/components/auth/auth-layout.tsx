"use client";

import { type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AuthBrandPanel } from "@/components/auth/auth-brand-panel";
import { BrandMark } from "@/components/brand-mark";

interface AuthLayoutProps {
  children: ReactNode;
}

/**
 * AuthLayout — split-screen wrapper for /login and /admin/login.
 *
 * This is a React component used by pages — NOT a Next.js layout.tsx file.
 * Pages render <AuthLayout> directly; the root layout.tsx remains unchanged.
 *
 * Already-authenticated visitors are bounced to their role home server-side by
 * proxy.ts (the middleware) before this ever renders — no client-side guard is
 * needed here.
 *
 * Responsive behaviour:
 * - < lg (mobile/tablet): brand panel hidden, form fills full width. A
 *   top bar with a "Back" link to the landing page ("/") is shown instead,
 *   since the brand panel (which is the only way back on desktop) is hidden.
 * - >= lg (desktop): 50/50 split; brand panel left, form right; top bar hidden.
 */
export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* Mobile/tablet top bar — hidden on desktop where the brand panel shows.
          Gives mobile users a way back to the landing ("Select Access Level"). */}
      <header className="flex items-center justify-between border-b border-border bg-background px-4 py-3 lg:hidden">
        <Link
          href="/"
          aria-label="Back to home"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Back
        </Link>
        <BrandMark />
      </header>

      {/* Left brand column — hidden on mobile, 50% on desktop. */}
      <div className="hidden lg:flex lg:w-1/2 lg:flex-col">
        <AuthBrandPanel />
      </div>

      {/* Right form column — takes full width on mobile, flex-1 on desktop. */}
      <main className="flex flex-1 flex-col items-center justify-center bg-background px-6 py-12 sm:px-10">
        {children}
      </main>
    </div>
  );
}
