"use client";

import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import { getStoredToken, setStoredToken } from "@/lib/api";
import { decodeJwt, type JwtPayload } from "@/lib/decode-jwt";

/** The user object exposed by the auth context — decoded directly from the JWT. */
export type AuthUser = Pick<JwtPayload, "sub" | "email" | "role">;

interface AuthContextValue {
  /** Decoded user object from the stored JWT, or null if not authenticated. */
  user: AuthUser | null;
  /** Raw JWT string from localStorage, or null. */
  token: string | null;
  /**
   * Store a token (called after a successful API login/register response).
   * Decodes the token, updates user state, and persists to localStorage.
   */
  login: (rawToken: string) => void;
  /**
   * Clear the stored token and user state. Does NOT call the API — the JWT
   * is stateless; logout is purely a client-side token removal.
   */
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// ---------------------------------------------------------------------------
// Lazy initializers — read from localStorage synchronously at first render.
// Using lazy init (function form of useState) avoids calling setState inside
// a useEffect, which triggers extra renders and trips the
// react-hooks/set-state-in-effect eslint rule.
// ---------------------------------------------------------------------------

function initToken(): string | null {
  const stored = getStoredToken();
  if (!stored) return null;
  const payload = decodeJwt(stored);
  if (!payload) {
    // Token in storage is malformed — discard it eagerly.
    setStoredToken(null);
    return null;
  }
  return stored;
}

function initUser(): AuthUser | null {
  const stored = getStoredToken();
  if (!stored) return null;
  const payload = decodeJwt(stored);
  if (!payload) return null;
  return { sub: payload.sub, email: payload.email, role: payload.role };
}

/**
 * AuthProvider wraps the application and provides auth state to all children.
 * Initialises from localStorage via lazy useState initialisers so there is no
 * extra render and no eslint set-state-in-effect violation.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Lazy initializers run once on mount (client-side only; SSR returns null).
  const [token, setToken] = useState<string | null>(initToken);
  const [user, setUser] = useState<AuthUser | null>(initUser);

  const login = useCallback((newToken: string) => {
    const payload = decodeJwt(newToken);
    if (!payload) {
      // Should never happen — the API returned a malformed token. Bail cleanly.
      console.error("[auth-context] login() received a malformed JWT; ignoring.");
      return;
    }
    setStoredToken(newToken);
    setToken(newToken);
    setUser({ sub: payload.sub, email: payload.email, role: payload.role });
  }, []);

  const logout = useCallback(() => {
    setStoredToken(null);
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, token, login, logout }),
    [user, token, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/**
 * useAuth — consume the auth context.
 * Throws if used outside of <AuthProvider> to catch wiring mistakes early.
 */
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside <AuthProvider>.");
  }
  return ctx;
}
