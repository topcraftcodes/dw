/**
 * POST /api/auth/login
 *
 * BFF login handler. Forwards credentials to dw-api, and on success:
 *   1. Sets an HttpOnly session cookie containing the raw JWT.
 *   2. Returns only { user: { email, role } } to the browser — the token
 *      itself is never sent to JavaScript.
 *
 * The JWT is verified server-side with jose so the client cannot forge the
 * user payload returned here.
 */

import { cookies } from "next/headers";
import { readApiErrorMessage, serverApiFetch } from "@/lib/server-api";
import { accessTokenResponseSchema, loginBodySchema } from "@/lib/auth-schemas";
import {
  SESSION_COOKIE,
  cookieMaxAge,
  sessionCookieOptions,
  verifySessionToken,
} from "@/lib/session.server";

export async function POST(request: Request): Promise<Response> {
  const parsed = loginBodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { message: "A valid email and password are required" },
      { status: 400 },
    );
  }
  const { email, password, portal } = parsed.data;

  // Which portal the form was submitted from. When present, we enforce strict
  // portal separation below: the account's real role must match the portal.
  const expectedRole = portal ?? null;

  // Forward credentials to dw-api (server-to-server — token stays on server).
  const apiRes = await serverApiFetch("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });

  if (!apiRes.ok) {
    const message = await readApiErrorMessage(apiRes, "Login failed");
    return Response.json({ message }, { status: apiRes.status });
  }

  const tokenParsed = accessTokenResponseSchema.safeParse(
    await apiRes.json().catch(() => null),
  );
  if (!tokenParsed.success) {
    return Response.json({ message: "Login failed" }, { status: 502 });
  }
  const { accessToken } = tokenParsed.data;

  // Verify + decode the token server-side — never expose it to the browser.
  const user = await verifySessionToken(accessToken);
  if (!user) {
    return Response.json({ message: "Token verification failed" }, { status: 500 });
  }

  // Strict portal separation: reject (without setting a cookie) when the
  // account's real role does not match the portal the form was submitted from.
  // The User portal accepts only USER accounts; the Admin portal only ADMIN.
  //
  // The response is deliberately generic and identical to a wrong-password
  // failure (401 "Invalid credentials"): we must NOT reveal that the account
  // exists or what role it has, which would enable user enumeration.
  if (expectedRole && user.role !== expectedRole) {
    return Response.json({ message: "Invalid credentials" }, { status: 401 });
  }

  // Set the HttpOnly session cookie.
  const maxAge = cookieMaxAge(accessToken);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, accessToken, sessionCookieOptions(maxAge));

  // Return only the safe user payload — no token in the response body.
  return Response.json({ user: { email: user.email, role: user.role } });
}
