/**
 * BFF: DELETE /api/admin/concerts/[id] → dw-api DELETE /concerts/:id (ADMIN only)
 *
 * Returns 204 No Content on success. The dw-api returns 204 with an empty body,
 * so we mirror that here.
 */

import { cookies } from "next/headers";
import { serverApiFetch, readApiErrorMessage } from "@/lib/server-api";
import { SESSION_COOKIE } from "@/lib/session.server";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params;

  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) {
    return Response.json({ message: "Unauthorized" }, { status: 401 });
  }

  const apiRes = await serverApiFetch(`/concerts/${id}`, {
    method: "DELETE",
    token,
  });

  if (!apiRes.ok) {
    const message = await readApiErrorMessage(apiRes, "Failed to delete concert");
    return Response.json({ message }, { status: apiRes.status });
  }

  // Mirror 204 No Content
  return new Response(null, { status: 204 });
}
