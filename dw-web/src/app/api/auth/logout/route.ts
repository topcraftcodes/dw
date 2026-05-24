/**
 * POST /api/auth/logout
 *
 * BFF logout handler. Expires the HttpOnly session cookie so the browser
 * discards it. The dw-api JWT is stateless; there is no server-side revocation
 * needed — removing the cookie is sufficient to prevent future authenticated
 * requests.
 */

import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/session.server";

export async function POST(): Promise<Response> {
  const cookieStore = await cookies();
  // Set maxAge=0 to immediately expire (delete) the cookie.
  cookieStore.set(SESSION_COOKIE, "", { maxAge: 0, path: "/" });
  return Response.json({ ok: true });
}
