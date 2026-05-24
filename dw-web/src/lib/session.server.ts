/**
 * session.server.ts
 *
 * Server-only helpers for verifying the HttpOnly session cookie and decoding
 * the JWT payload. Runs on Node.js (route handlers, proxy.ts) — never shipped
 * to the browser.
 *
 * The cookie stores the raw JWT issued by dw-api. We re-verify the signature
 * here with `jose` (Web-Crypto based, works in both Node.js and Edge runtimes)
 * so the browser never sees or decodes the token.
 */

import { jwtVerify } from "jose";

/** Cookie name used throughout the BFF auth flow. */
export const SESSION_COOKIE = "dw_session";

/** Fallback session TTL when the token carries no `exp` claim (7 days). */
const FALLBACK_TTL_SECONDS = 7 * 24 * 60 * 60;

export interface SessionUser {
  sub: string;
  email: string;
  role: "USER" | "ADMIN";
}

/**
 * Returns the encoded JWT secret key expected by `jose`.
 * Throws at startup if JWT_SECRET is not set (fail-fast).
 */
function getSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET environment variable is not set.");
  }
  return new TextEncoder().encode(secret);
}

/**
 * Verify `token` against the shared JWT_SECRET.
 * Returns the decoded payload on success, null if the token is missing,
 * malformed, expired, or has an invalid signature.
 */
export async function verifySessionToken(
  token: string | undefined,
): Promise<SessionUser | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      algorithms: ["HS256"],
    });

    const { sub, email, role } = payload as Record<string, unknown>;
    if (
      typeof sub !== "string" ||
      typeof email !== "string" ||
      (role !== "USER" && role !== "ADMIN")
    ) {
      return null;
    }
    return { sub, email, role };
  } catch {
    // Catches JWTExpired, JWTInvalid, etc.
    return null;
  }
}

/**
 * Calculate the Max-Age (seconds) for the session cookie.
 * Uses the token's `exp` claim when available; falls back to FALLBACK_TTL_SECONDS.
 *
 * We deliberately derive this from the token rather than hard-coding it so that
 * the cookie lifetime stays in sync with the JWT lifetime configured in dw-api.
 */
export function cookieMaxAge(token: string): number {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return FALLBACK_TTL_SECONDS;
    const base64 = parts[1]
      .replace(/-/g, "+")
      .replace(/_/g, "/")
      .padEnd(Math.ceil(parts[1].length / 4) * 4, "=");
    const payload = JSON.parse(Buffer.from(base64, "base64").toString("utf8")) as {
      exp?: number;
    };
    if (typeof payload.exp === "number") {
      const secondsRemaining = payload.exp - Math.floor(Date.now() / 1000);
      return secondsRemaining > 0 ? secondsRemaining : FALLBACK_TTL_SECONDS;
    }
  } catch {
    /* ignore parse errors */
  }
  return FALLBACK_TTL_SECONDS;
}

/**
 * Build the Set-Cookie options shared by all auth route handlers.
 * `Secure` defaults to on in production, but can be forced off via
 * `COOKIE_SECURE=false`. This is required when running the production build
 * over plain HTTP (e.g. docker compose on http://localhost:3000): browsers
 * refuse to store a `Secure` cookie on a non-HTTPS origin, so without this
 * override login would silently fail to persist. For a real HTTPS deployment,
 * leave COOKIE_SECURE unset (or set it to "true").
 */
export function sessionCookieOptions(maxAge: number): {
  httpOnly: boolean;
  sameSite: "lax";
  secure: boolean;
  path: string;
  maxAge: number;
} {
  const secure =
    process.env.COOKIE_SECURE !== undefined
      ? process.env.COOKIE_SECURE === "true"
      : process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge,
  };
}
