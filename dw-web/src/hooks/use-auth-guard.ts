"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/auth-context";
import type { AuthUser } from "@/context/auth-context";

interface UseAuthGuardOptions {
  /**
   * If provided, the logged-in user must have this role.
   * If the user has a *different* role, they are redirected to their
   * correct dashboard instead of being hard-blocked. This is consistent
   * with the lenient redirect-by-role policy: the API RolesGuard is the
   * real security boundary; the client guard is UX routing only.
   */
  requiredRole?: "USER" | "ADMIN";
}

/**
 * useAuthGuard — protects a page that requires authentication.
 *
 * Behaviour:
 * - No token → redirect to /login.
 * - Token present, no requiredRole → allow.
 * - Token present, requiredRole matches → allow.
 * - Token present, requiredRole DOES NOT match → redirect to the user's
 *   correct dashboard (/concerts for USER, /admin/concerts for ADMIN).
 *   We never hard-block a logged-in user; we route them where they belong.
 *
 * Returns the authenticated user object (or null during SSR/hydration).
 */
export function useAuthGuard(options: UseAuthGuardOptions = {}): AuthUser | null {
  const { user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    // Still hydrating — user state comes from localStorage on mount.
    // Skip redirect during SSR (user is null on server).
    if (typeof window === "undefined") return;

    if (!user) {
      router.replace("/login");
      return;
    }

    if (options.requiredRole && user.role !== options.requiredRole) {
      // Lenient: route them to their actual dashboard rather than showing 403.
      const destination = user.role === "ADMIN" ? "/admin/concerts" : "/concerts";
      router.replace(destination);
    }
  }, [user, router, options.requiredRole]);

  return user;
}
