import { type ReactNode } from "react";
import { AuthBrandPanel } from "@/components/auth/auth-brand-panel";

interface AuthLayoutProps {
  children: ReactNode;
}

/**
 * AuthLayout — split-screen wrapper for /login, /admin/login, /register.
 *
 * This is a React component used by pages — NOT a Next.js layout.tsx file.
 * Pages render <AuthLayout> directly; the root layout.tsx remains unchanged.
 *
 * Responsive behaviour:
 * - < lg (mobile/tablet): brand panel hidden, form fills full width.
 * - >= lg (desktop): 50/50 split; brand panel left, form right.
 */
export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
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
