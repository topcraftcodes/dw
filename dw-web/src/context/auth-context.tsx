"use client";

/**
 * auth-context.tsx  (BFF / HttpOnly-cookie version)
 *
 * Auth state is no longer sourced from localStorage. The JWT is stored in an
 * HttpOnly cookie set server-side by the BFF route handlers — JavaScript can
 * never read it, so XSS cannot steal it.
 *
 * The client hydrates by calling GET /api/auth/me on mount. That route handler
 * reads the cookie, verifies the JWT, and returns only { sub, email, role }.
 *
 * LoginForm posts to POST /api/auth/login (BFF), which sets the cookie and
 * returns { user }. The form then calls refresh() to update this context.
 *
 * logout() posts to POST /api/auth/logout (BFF) which expires the cookie.
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

export interface AuthUser {
  sub: string;
  email: string;
  role: "USER" | "ADMIN";
}

interface AuthContextValue {
  /** Decoded user from the server session, or null if unauthenticated. */
  user: AuthUser | null;
  /** True while the initial /api/auth/me fetch is in flight. */
  loading: boolean;
  /**
   * Re-fetch /api/auth/me and update user state.
   * Call this after a successful BFF login response.
   */
  refresh: () => Promise<void>;
  /**
   * Clear the server session (POST /api/auth/logout) and navigate to /.
   */
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Fetch the current session from the BFF.
 * Returns null on 401 or network error — never throws.
 */
async function fetchMe(): Promise<AuthUser | null> {
  try {
    const res = await fetch("/api/auth/me", { credentials: "same-origin" });
    if (!res.ok) return null;
    const { user } = (await res.json()) as { user: AuthUser };
    return user ?? null;
  } catch {
    return null;
  }
}

/**
 * AuthProvider — wraps the application and makes auth state available via
 * useAuth(). Initialises by calling GET /api/auth/me on mount.
 *
 * WHY loading starts as `true` via lazy initializer rather than being set
 * inside the effect body:
 *   Setting setState synchronously inside a useEffect body triggers cascading
 *   renders and trips the react-hooks/set-state-in-effect eslint rule. Using
 *   lazy useState init (function form) sets the initial value once at mount
 *   without an extra render cycle.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  // Lazy init: loading starts true so the UI doesn't flash unauthenticated
  // state before the /api/auth/me response arrives.
  const [loading, setLoading] = useState<boolean>(() => true);

  // On mount, hydrate user state from the server session.
  useEffect(() => {
    let cancelled = false;
    fetchMe().then((me) => {
      if (!cancelled) {
        setUser(me);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const refresh = useCallback(async () => {
    const me = await fetchMe();
    setUser(me);
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });
    } catch {
      // Swallow network errors — we still clear client state and navigate.
    }
    setUser(null);

    // Full navigation to clear React tree + ensure proxy re-evaluates.
    if (typeof window !== "undefined") {
      window.location.assign("/");
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, loading, refresh, logout }),
    [user, loading, refresh, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/**
 * useAuth — consume auth context.
 * Throws if used outside <AuthProvider> to catch wiring errors early.
 */
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside <AuthProvider>.");
  }
  return ctx;
}
