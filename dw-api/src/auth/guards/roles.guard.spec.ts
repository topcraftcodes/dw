/**
 * Unit tests for RolesGuard.
 *
 * RolesGuard has no external dependencies other than Reflector, which we
 * control directly. No NestJS TestingModule required — instantiate the guard
 * directly and feed it mock ExecutionContexts.
 *
 * Scenarios covered:
 *   1. No @Roles() metadata → pass any authenticated user
 *   2. Required role matches req.user.role → allow
 *   3. Required role does NOT match → throws ForbiddenException (403)
 *   4. USER token on ADMIN-only route → 403
 *   5. ADMIN token on USER-only route → 403 (exact-match, no role promotion)
 *   6. No user on request (guard runs before authentication somehow) → 403
 */

import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import type { JwtPayload } from '../strategies/jwt.strategy.js';
import { RolesGuard } from './roles.guard.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function buildContext(options: {
  requiredRoles?: string[] | undefined;
  user?: Partial<JwtPayload> | null;
}): ExecutionContext {
  const { requiredRoles, user } = options;

  return {
    getHandler: jest.fn().mockReturnValue({}),
    getClass: jest.fn().mockReturnValue({}),
    switchToHttp: jest.fn().mockReturnValue({
      getRequest: jest.fn().mockReturnValue({ user: user ?? undefined }),
    }),
    // Expose requiredRoles for Reflector spy via a custom property
    _requiredRoles: requiredRoles,
  } as unknown as ExecutionContext;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('RolesGuard', () => {
  let reflector: Reflector;
  let guard: RolesGuard;

  beforeEach(() => {
    reflector = new Reflector();
    guard = new RolesGuard(reflector);
  });

  function stubRoles(ctx: ExecutionContext, roles: string[] | undefined) {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(roles);
  }

  // -------------------------------------------------------------------------
  // No @Roles() metadata
  // -------------------------------------------------------------------------

  it('allows any authenticated user when no @Roles() decorator is present', () => {
    const ctx = buildContext({ user: { sub: 'u1', email: 'u@e.com', role: 'USER' } });
    stubRoles(ctx, undefined);

    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('allows when @Roles() is an empty array', () => {
    const ctx = buildContext({ user: { sub: 'u1', email: 'u@e.com', role: 'USER' } });
    stubRoles(ctx, []);

    expect(guard.canActivate(ctx)).toBe(true);
  });

  // -------------------------------------------------------------------------
  // Role matches
  // -------------------------------------------------------------------------

  it('allows when required role matches req.user.role (USER on USER route)', () => {
    const ctx = buildContext({ user: { sub: 'u1', email: 'u@e.com', role: 'USER' } });
    stubRoles(ctx, ['USER']);

    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('allows when required role matches req.user.role (ADMIN on ADMIN route)', () => {
    const ctx = buildContext({ user: { sub: 'a1', email: 'a@e.com', role: 'ADMIN' } });
    stubRoles(ctx, ['ADMIN']);

    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('allows when the user role is one of multiple required roles', () => {
    const ctx = buildContext({ user: { sub: 'u1', email: 'u@e.com', role: 'USER' } });
    stubRoles(ctx, ['USER', 'ADMIN']);

    expect(guard.canActivate(ctx)).toBe(true);
  });

  // -------------------------------------------------------------------------
  // Role mismatch → ForbiddenException (403)
  // -------------------------------------------------------------------------

  it('throws ForbiddenException (403) when required role does NOT match', () => {
    const ctx = buildContext({ user: { sub: 'u1', email: 'u@e.com', role: 'USER' } });
    stubRoles(ctx, ['SUPERUSER']); // some other role

    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('USER token on ADMIN-only route → throws ForbiddenException (403)', () => {
    const ctx = buildContext({ user: { sub: 'u1', email: 'u@e.com', role: 'USER' } });
    stubRoles(ctx, ['ADMIN']);

    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('ADMIN token on USER-only route → throws ForbiddenException (403) (exact-match, no role promotion)', () => {
    // ADMIN does NOT automatically satisfy a USER-only requirement —
    // role enforcement is exact-match. If a route is @Roles('USER') it means
    // "only USER role", not "any role at least as privileged as USER".
    const ctx = buildContext({ user: { sub: 'a1', email: 'a@e.com', role: 'ADMIN' } });
    stubRoles(ctx, ['USER']);

    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('no user on request → throws ForbiddenException (403)', () => {
    const ctx = buildContext({ user: null });
    stubRoles(ctx, ['USER']);

    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('ForbiddenException carries HTTP status 403', () => {
    const ctx = buildContext({ user: { sub: 'u1', email: 'u@e.com', role: 'USER' } });
    stubRoles(ctx, ['ADMIN']);

    try {
      guard.canActivate(ctx);
      fail('Expected ForbiddenException to be thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(ForbiddenException);
      expect((err as ForbiddenException).getStatus()).toBe(403);
    }
  });
});
