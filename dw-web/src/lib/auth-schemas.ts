/**
 * auth-schemas.ts
 *
 * Single source of truth for the auth-domain shapes shared across the BFF
 * route handlers, the session verifier, and the proxy (middleware). Using zod
 * to parse untyped wire/JWT data gives us precise, validated types with NO
 * `unknown`/`any` leaking into application code.
 *
 * `Role` mirrors the database `Role.name` values exactly ("USER" | "ADMIN").
 */

import { z } from "zod";

/** The roles in the system — identical to the DB Role.name values. */
export const ROLES = ["USER", "ADMIN"] as const;
export type Role = (typeof ROLES)[number];

/** Body of POST /api/auth/login. `portal` drives strict portal separation. */
export const loginBodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  portal: z.enum(ROLES).optional(),
});
export type LoginBody = z.infer<typeof loginBodySchema>;

/** Body of POST /api/auth/register and /api/auth/register/admin. */
export const registerBodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});
export type RegisterBody = z.infer<typeof registerBodySchema>;

/**
 * The subset of the verified JWT payload the app relies on. `sub`/`email`/
 * `role` map directly to the claims dw-api signs (see its JwtStrategy).
 */
export const sessionPayloadSchema = z.object({
  sub: z.string(),
  email: z.string(),
  role: z.enum(ROLES),
});
export type SessionUser = z.infer<typeof sessionPayloadSchema>;

/** Success body of dw-api POST /auth/login — the raw JWT (stays server-side). */
export const accessTokenResponseSchema = z.object({
  accessToken: z.string(),
});
export type AccessTokenResponse = z.infer<typeof accessTokenResponseSchema>;

/** Error body shape returned by dw-api (NestJS). `message` is string | string[]. */
export const apiErrorSchema = z.object({
  message: z.union([z.string(), z.array(z.string())]).optional(),
});
export type ApiErrorBody = z.infer<typeof apiErrorSchema>;
