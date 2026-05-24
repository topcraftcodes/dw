/**
 * BFF: GET /api/admin/reservations → dw-api GET /admin/reservations (ADMIN only)
 *
 * Returns the full reservation event history ordered newest-first.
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

  const apiRes = await serverApiFetch("/admin/reservations", { token });

  if (!apiRes.ok) {
    const message = await readApiErrorMessage(apiRes, "Failed to load reservation history");
    return Response.json({ message }, { status: apiRes.status });
  }

  const data: unknown = await apiRes.json();
  return Response.json(data, { status: 200 });
}
