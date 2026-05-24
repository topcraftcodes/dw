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
 * Routing rules:
 *   - No valid session on a protected route → redirect to landing "/"
 *   - Authed user on an AUTH/landing page (/, /login, /admin/login) → role home
 *   - WRONG-ROLE on a protected route → 404 "This page could not be found"
 *     (NOT a redirect): a USER hitting /admin/* and an ADMIN hitting the user
 *     pages get the not-found page, so the existence of pages outside their
 *     permission is never revealed (anti-enumeration). dw-api RolesGuard
 *     remains the real authorization boundary for data.
 *
 * API routes (/api/*) and static assets are excluded from matching.
 */

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { sessionPayloadSchema, type Role, type SessionUser } from "@/lib/auth-schemas";

/** Must match SESSION_COOKIE in lib/session.server.ts */
const SESSION_COOKIE = "dw_session";

// ---------------------------------------------------------------------------
// Route classification
// ---------------------------------------------------------------------------
const PROTECTED_USER_ROUTES = ["/concerts", "/my-reservations"];
const PROTECTED_ADMIN_ROUTES = ["/admin/concerts", "/admin/history"];
const PUBLIC_REDIRECT_ROUTES = ["/", "/login", "/admin/login"];

function roleHome(role: Role): string {
  return role === "ADMIN" ? "/admin/concerts" : "/concerts";
}

// ---------------------------------------------------------------------------
// JWT verification (jose — Web-Crypto, works in Node.js runtime)
// ---------------------------------------------------------------------------
async function getSession(request: NextRequest): Promise<SessionUser | null> {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const secret = process.env.JWT_SECRET;
  if (!secret) return null;

  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret), {
      algorithms: ["HS256"],
    });
    // Parse the verified claims into a precise SessionUser — no `unknown`.
    const parsed = sessionPayloadSchema.safeParse(payload);
    return parsed.success ? parsed.data : null;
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

  // --- Protected routes: no valid session → landing "/" ---
  // Send unauthenticated visitors to the landing page (the entry point with
  // both the User and Admin portals), not /login. This also makes the browser
  // Back button land on "/" after a logout / "Switch role" (the previous
  // protected page redirects here), instead of dumping them on /login.
  if ((isProtectedUser || isProtectedAdmin) && !session) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  if (session) {
    // --- Protected routes: valid session, WRONG role → 404 (hide existence) ---
    // Rewrite to the not-found page so the user sees "This page could not be
    // found" with a 404 status — never a redirect that would reveal the page
    // exists for another role.
    if (
      (isProtectedUser && session.role !== "USER") ||
      (isProtectedAdmin && session.role !== "ADMIN")
    ) {
      return NextResponse.rewrite(new URL("/_not-found", request.url), {
        status: 404,
      });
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
