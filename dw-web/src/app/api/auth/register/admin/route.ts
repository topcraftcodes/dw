/**
 * POST /api/auth/register/admin
 *
 * BFF proxy for admin registration. Forwards { email, password } to
 * dw-api POST /auth/register/admin. Registration does NOT auto-login — the
 * client navigates to /admin/login after success.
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

  const apiRes = await serverApiFetch("/auth/register/admin", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });

  if (!apiRes.ok) {
    const message = await readApiErrorMessage(apiRes, "Admin registration failed");
    return Response.json({ message }, { status: apiRes.status });
  }

  // Registration does NOT auto-login — never forward the token to the browser.
  return Response.json({ ok: true }, { status: 201 });
}
