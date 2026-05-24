/**
 * BFF: GET /api/admin/concerts → dw-api GET /concerts (ADMIN sees same list)
 *      POST /api/admin/concerts → dw-api POST /concerts (ADMIN only)
 *
 * Both forward the session cookie as a Bearer token. dw-api enforces
 * @Roles('ADMIN') on POST — a non-admin token will receive 403 from the API.
 */

import { cookies } from "next/headers";
import { serverApiFetch, readApiErrorMessage } from "@/lib/server-api";
import { SESSION_COOKIE } from "@/lib/session.server";

export async function GET(): Promise<Response> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) {
    return Response.json({ message: "Unauthorized" }, { status: 401 });
  }

  const apiRes = await serverApiFetch("/concerts", { token });

  if (!apiRes.ok) {
    const message = await readApiErrorMessage(apiRes, "Failed to load concerts");
    return Response.json({ message }, { status: apiRes.status });
  }

  const data: unknown = await apiRes.json();
  return Response.json(data, { status: 200 });
}

export async function POST(request: Request): Promise<Response> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) {
    return Response.json({ message: "Unauthorized" }, { status: 401 });
  }

  const body: unknown = await request.json().catch(() => null);
  if (!body) {
    return Response.json({ message: "Request body is required" }, { status: 400 });
  }

  const apiRes = await serverApiFetch("/concerts", {
    method: "POST",
    token,
    body: JSON.stringify(body),
  });

  if (!apiRes.ok) {
    const message = await readApiErrorMessage(apiRes, "Failed to create concert");
    return Response.json({ message }, { status: apiRes.status });
  }

  const data: unknown = await apiRes.json();
  return Response.json(data, { status: 201 });
}
