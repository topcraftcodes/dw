/**
 * proxy.ts  (Next.js 16 — formerly middleware.ts)
 *
 * Server-side route protection and role-based redirects.
 * Runs on Node.js runtime before every matched route is rendered.
 *
 * Security model:
 *   - The HttpOnly `dw_session` cookie is verified with `jose` (Web-Crypto,
 *     no Node crypto module needed, works in both Node and Edge).
 *   - The JWT signature is checked against JWT_SECRET; no trust is placed in
 *     the cookie value without verification.
 *   - This is an optimistic check — the dw-api RolesGuard remains the real
 *     authorization boundary for any data mutation.
 *
 * Routing rules (consistent with existing "lenient redirect-by-role" policy):
 *   - No valid session on /concerts or /admin/concerts  → redirect /login
 *   - Authed USER   on /           → /concerts
 *   - Authed USER   on /login      → /concerts
 *   - Authed ADMIN  on /           → /admin/concerts
 *   - Authed ADMIN  on /login      → /admin/concerts
 *   - Authed USER   on /admin/login → /concerts     (lenient, not hard-blocked)
 *   - Authed ADMIN  on /admin/login → /admin/concerts
 *   - Authed USER   on /admin/concerts → /concerts  (wrong role, lenient)
 *   - Authed ADMIN  on /concerts    → /admin/concerts (wrong role, lenient)
 *
 * API routes (/api/*) and static assets are excluded from matching.
 */

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";

/** Must match SESSION_COOKIE in lib/session.server.ts */
const SESSION_COOKIE = "dw_session";

// ---------------------------------------------------------------------------
// Route classification
// ---------------------------------------------------------------------------
const PROTECTED_USER_ROUTES = ["/concerts"];
const PROTECTED_ADMIN_ROUTES = ["/admin/concerts"];
const PUBLIC_REDIRECT_ROUTES = ["/", "/login", "/admin/login"];

function roleHome(role: "USER" | "ADMIN"): string {
  return role === "ADMIN" ? "/admin/concerts" : "/concerts";
}

// ---------------------------------------------------------------------------
// JWT verification (jose — Web-Crypto, works in Node.js runtime)
// ---------------------------------------------------------------------------
interface JwtPayload {
  sub: string;
  email: string;
  role: "USER" | "ADMIN";
}

async function getSession(request: NextRequest): Promise<JwtPayload | null> {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const secret = process.env.JWT_SECRET;
  if (!secret) return null;

  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret), {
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
    return null;
  }
}

// ---------------------------------------------------------------------------
// Proxy function
// ---------------------------------------------------------------------------
export async function proxy(request: NextRequest): Promise<NextResponse | undefined> {
  const { pathname } = request.nextUrl;

  const isProtectedUser = PROTECTED_USER_ROUTES.some(
    (r) => pathname === r || pathname.startsWith(r + "/"),
  );
  const isProtectedAdmin = PROTECTED_ADMIN_ROUTES.some(
    (r) => pathname === r || pathname.startsWith(r + "/"),
  );
  const isPublicRedirect = PUBLIC_REDIRECT_ROUTES.includes(pathname);

  // Fast-path: no auth logic needed for unmatched routes.
  if (!isProtectedUser && !isProtectedAdmin && !isPublicRedirect) {
    return NextResponse.next();
  }

  const session = await getSession(request);

  // --- Protected routes: no valid session → /login ---
  if ((isProtectedUser || isProtectedAdmin) && !session) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // --- Protected routes: valid session, wrong role → lenient redirect ---
  if (session) {
    if (isProtectedUser && session.role !== "USER") {
      return NextResponse.redirect(new URL(roleHome(session.role), request.url));
    }
    if (isProtectedAdmin && session.role !== "ADMIN") {
      return NextResponse.redirect(new URL(roleHome(session.role), request.url));
    }

    // --- Public/auth pages: already authenticated → send to role home ---
    if (isPublicRedirect) {
      return NextResponse.redirect(new URL(roleHome(session.role), request.url));
    }
  }

  return NextResponse.next();
}

// ---------------------------------------------------------------------------
// Matcher: run on page routes only; skip API routes and static assets.
// ---------------------------------------------------------------------------
export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|_next/data|favicon.ico|icons|images).*)",
  ],
};
