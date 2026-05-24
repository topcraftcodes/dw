/**
 * GET /api/auth/me
 *
 * BFF session-check endpoint. Reads the HttpOnly session cookie, verifies the
 * JWT server-side, and returns the user payload.
 *
 * Used by AuthContext on mount to hydrate the client-side user state without
 * ever exposing the token to JavaScript.
 *
 * Returns:
 *   200 { user: { sub, email, role } }  — valid session
 *   401 { message: "Unauthorized" }     — no cookie or invalid/expired token
 */

import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session.server";

export async function GET(): Promise<Response> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  const user = await verifySessionToken(token);
  if (!user) {
    return Response.json({ message: "Unauthorized" }, { status: 401 });
  }

  return Response.json({ user });
}
