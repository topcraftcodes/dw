/**
 * BFF: POST /api/concerts/reserve → dw-api POST /reservations
 *
 * Body: { concertId: string }
 * Returns 201 with the created Reservation on success.
 */

import { cookies } from "next/headers";
import { serverApiFetch, readApiErrorMessage } from "@/lib/server-api";
import { SESSION_COOKIE } from "@/lib/session.server";
import { z } from "zod";

const bodySchema = z.object({
  concertId: z.string().min(1),
});

export async function POST(request: Request): Promise<Response> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) {
    return Response.json({ message: "Unauthorized" }, { status: 401 });
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ message: "concertId is required" }, { status: 400 });
  }

  const apiRes = await serverApiFetch("/reservations", {
    method: "POST",
    token,
    body: JSON.stringify({ concertId: parsed.data.concertId }),
  });

  if (!apiRes.ok) {
    const message = await readApiErrorMessage(apiRes, "Failed to reserve");
    return Response.json({ message }, { status: apiRes.status });
  }

  const data: unknown = await apiRes.json();
  return Response.json(data, { status: 201 });
}
