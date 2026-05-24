/**
 * POST /api/auth/register
 *
 * BFF proxy for user registration. Forwards { email, password } to
 * dw-api POST /auth/register. Registration does NOT auto-login — the
 * client navigates to /login after success (same as before).
 */

import { serverApiFetch } from "@/lib/server-api";

export async function POST(request: Request): Promise<Response> {
  let body: { email?: unknown; password?: unknown };
  try {
    body = (await request.json()) as { email?: unknown; password?: unknown };
  } catch {
    return Response.json({ message: "Invalid request body" }, { status: 400 });
  }

  const { email, password } = body;
  if (typeof email !== "string" || typeof password !== "string") {
    return Response.json({ message: "email and password are required" }, { status: 400 });
  }

  const apiRes = await serverApiFetch("/auth/register", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });

  if (!apiRes.ok) {
    const errData = (await apiRes.json().catch(() => ({}))) as {
      message?: string | string[];
    };
    const message = Array.isArray(errData.message)
      ? errData.message.join(", ")
      : (errData.message ?? "Registration failed");
    return Response.json({ message }, { status: apiRes.status });
  }

  // dw-api returns { id, email, role } — proxy it as-is (no sensitive data).
  const data = await apiRes.json();
  return Response.json(data, { status: 201 });
}
