/**
 * server-api.ts
 *
 * Server-side helper for calling the NestJS dw-api from Next.js route handlers
 * (BFF pattern). The token is read from the HttpOnly session cookie and
 * attached as a Bearer header — the browser never handles the token directly.
 *
 * Usage (inside a route handler or server component):
 *
 *   import { serverApiFetch } from "@/lib/server-api";
 *
 *   // Authenticated GET
 *   const res = await serverApiFetch("/concerts", { token });
 *
 *   // Unauthenticated POST (e.g. login, register)
 *   const res = await serverApiFetch("/auth/login", {
 *     method: "POST",
 *     body: JSON.stringify({ email, password }),
 *   });
 *
 * ---- CSRF posture ----
 * All state-mutating calls to the BFF auth routes (login, logout, register)
 * are same-origin fetches from the browser (fetch('/api/auth/login', ...)).
 * SameSite=Lax prevents the session cookie from being sent on cross-site
 * top-level navigations that use non-safe methods (DELETE, PUT, PATCH).
 * POST requests from cross-origin pages are blocked by SameSite=Lax because
 * they are not top-level navigations (they are subresource requests).
 *
 * For additional defense-in-depth, any route handler that mutates state also
 * verifies that the Origin header (when present) matches the server's expected
 * origin. This is checked inline in those handlers rather than here.
 *
 * Future: if cross-site POST surfaces are ever needed, add an explicit
 * X-Requested-With or double-submit CSRF token here.
 */

import { apiErrorSchema } from "@/lib/auth-schemas";

/** Server-side base URL for dw-api (never exposed to the browser). */
const API_BASE_URL =
  process.env.API_BASE_URL ?? "http://localhost:3001";

/**
 * Read a dw-api error response into a single display string. dw-api (NestJS)
 * returns `{ message: string | string[] }`; class-validator failures arrive as
 * an array. Parsed with zod so no `unknown`/`any` reaches callers.
 */
export async function readApiErrorMessage(
  res: Response,
  fallback: string,
): Promise<string> {
  const parsed = apiErrorSchema.safeParse(await res.json().catch(() => null));
  const message = parsed.success ? parsed.data.message : undefined;
  if (Array.isArray(message)) return message.join(", ");
  return message ?? fallback;
}

export interface ServerApiFetchOptions extends Omit<RequestInit, "headers"> {
  /** If provided, attaches as `Authorization: Bearer <token>`. */
  token?: string;
  headers?: Record<string, string>;
}

/**
 * Thin fetch wrapper that calls the NestJS dw-api from the Next.js server.
 * Automatically sets Content-Type to application/json and attaches the
 * Bearer token when `token` is supplied.
 *
 * Returns the raw Response so callers can inspect status and parse body as
 * needed (different endpoints return different shapes).
 */
export async function serverApiFetch(
  path: string,
  options: ServerApiFetchOptions = {},
): Promise<Response> {
  const { token, headers = {}, ...rest } = options;

  const mergedHeaders: Record<string, string> = {
    "Content-Type": "application/json",
    ...headers,
  };

  if (token) {
    mergedHeaders["Authorization"] = `Bearer ${token}`;
  }

  const url = `${API_BASE_URL}${path}`;

  return fetch(url, {
    ...rest,
    headers: mergedHeaders,
  });
}
