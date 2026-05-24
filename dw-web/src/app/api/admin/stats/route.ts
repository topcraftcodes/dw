/**
 * BFF: GET /api/admin/stats → dw-api GET /admin/stats (ADMIN only)
 *
 * Returns { totalSeats, reserveCount, cancelCount }.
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

  const apiRes = await serverApiFetch("/admin/stats", { token });

  if (!apiRes.ok) {
    const message = await readApiErrorMessage(apiRes, "Failed to load stats");
    return Response.json({ message }, { status: apiRes.status });
  }

  const data: unknown = await apiRes.json();
  return Response.json(data, { status: 200 });
}
