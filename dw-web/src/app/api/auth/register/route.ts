/**
 * POST /api/auth/register
 *
 * BFF proxy for user registration. Forwards { email, password } to
 * dw-api POST /auth/register. Registration does NOT auto-login — the
 * client navigates to /login after success (same as before).
 */

import { readApiErrorMessage, serverApiFetch } from "@/lib/server-api";
import { registerBodySchema } from "@/lib/auth-schemas";

export async function POST(request: Request): Promise<Response> {
  const parsed = registerBodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { message: "A valid email and password are required" },
      { status: 400 },
    );
  }
  const { email, password } = parsed.data;

  const apiRes = await serverApiFetch("/auth/register", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });

  if (!apiRes.ok) {
    const message = await readApiErrorMessage(apiRes, "Registration failed");
    return Response.json({ message }, { status: apiRes.status });
  }

  // Registration does NOT auto-login. dw-api returns a token, but we must NOT
  // forward it to the browser (it would land in JS). The client navigates to
  // /login after success — return only a status flag.
  return Response.json({ ok: true }, { status: 201 });
}
