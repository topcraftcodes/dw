/**
 * BFF: PATCH /api/reservations/[id]/cancel → dw-api PATCH /reservations/:id/cancel
 *
 * Owner-only cancel. Returns the updated Reservation.
 * params.id is awaited (Next.js 15+ async context).
 */

import { cookies } from "next/headers";
import { serverApiFetch, readApiErrorMessage } from "@/lib/server-api";
import { SESSION_COOKIE } from "@/lib/session.server";

export async function PATCH(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params;

  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) {
    return Response.json({ message: "Unauthorized" }, { status: 401 });
  }

  const apiRes = await serverApiFetch(`/reservations/${id}/cancel`, {
    method: "PATCH",
    token,
  });

  if (!apiRes.ok) {
    const message = await readApiErrorMessage(apiRes, "Failed to cancel reservation");
    return Response.json({ message }, { status: apiRes.status });
  }

  const data: unknown = await apiRes.json();
  return Response.json(data, { status: 200 });
}
