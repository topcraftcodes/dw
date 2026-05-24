/**
 * Unit tests for JwtAuthGuard.
 *
 * Testing strategy:
 *   - canActivate: we test only the @Public() short-circuit path here because
 *     the non-public path delegates entirely to Passport's AuthGuard, which
 *     requires the full NestJS + Passport + JWT strategy wiring. That path is
 *     exercised by the auth.service.spec.ts integration layer and e2e tests.
 *   - handleRequest: called directly on the guard instance. We construct a
 *     minimal mock ExecutionContext with a mock Express Response so we can
 *     assert that the WWW-Authenticate header is set (Task 5 requirement).
 */

import { UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { JwtAuthGuard } from './jwt-auth.guard.js';

// ---------------------------------------------------------------------------
// Helpers — build a minimal mock ExecutionContext
// ---------------------------------------------------------------------------

interface MockResponse {
  headers: Record<string, string>;
  setHeader: jest.Mock;
}

function buildContext(overrides: {
  isPublic?: boolean;
  responseOverride?: MockResponse;
}): { ctx: ExecutionContext; mockRes: MockResponse } {
  const mockRes: MockResponse = overrides.responseOverride ?? {
    headers: {},
    setHeader: jest.fn().mockImplementation(function (
      this: MockResponse,
      key: string,
      value: string,
    ) {
      this.headers[key] = value;
    }),
  };

  // Bind setHeader so `this` inside the mock fn refers to mockRes
  mockRes.setHeader = jest.fn().mockImplementation((key: string, value: string) => {
    mockRes.headers[key] = value;
  });

  const ctx = {
    getHandler: jest.fn().mockReturnValue({}),
    getClass: jest.fn().mockReturnValue({}),
    switchToHttp: jest.fn().mockReturnValue({
      getResponse: jest.fn().mockReturnValue(mockRes),
      getRequest: jest.fn().mockReturnValue({}),
    }),
  } as unknown as ExecutionContext;

  return { ctx, mockRes };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('JwtAuthGuard', () => {
  let reflector: Reflector;

  beforeEach(() => {
    reflector = new Reflector();
  });

  // -------------------------------------------------------------------------
  // canActivate — @Public() short-circuit
  // -------------------------------------------------------------------------

  describe('canActivate', () => {
    it('returns true immediately for a @Public() route (no token required)', () => {
      // Stub the reflector so it returns true for the IS_PUBLIC_KEY check.
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(true);

      const guard = new JwtAuthGuard(reflector);
      const { ctx } = buildContext({ isPublic: true });

      // canActivate must return true synchronously — no super.canActivate() called.
      const result = guard.canActivate(ctx);

      expect(result).toBe(true);
    });

    it('delegates to super.canActivate() for non-public routes', () => {
      // Stub reflector to return false (not public).
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);

      const guard = new JwtAuthGuard(reflector);

      // Spy on the parent class canActivate. We just need to confirm it's
      // called — the parent behaviour itself is Passport internals.
      const superSpy = jest
        .spyOn(Object.getPrototypeOf(JwtAuthGuard.prototype), 'canActivate')
        .mockReturnValue(true);

      const { ctx } = buildContext({ isPublic: false });
      guard.canActivate(ctx);

      expect(superSpy).toHaveBeenCalledWith(ctx);
      superSpy.mockRestore();
    });
  });

  // -------------------------------------------------------------------------
  // handleRequest — 401 + WWW-Authenticate header
  // -------------------------------------------------------------------------

  describe('handleRequest', () => {
    it('returns the user when both err and user are valid', () => {
      const guard = new JwtAuthGuard(reflector);
      const { ctx } = buildContext({});
      const user = { sub: 'uuid', email: 'u@e.com', role: 'USER' };

      const result = guard.handleRequest(null, user, null, ctx);

      expect(result).toBe(user);
    });

    it('throws UnauthorizedException when user is falsy (no token supplied)', () => {
      const guard = new JwtAuthGuard(reflector);
      const { ctx } = buildContext({});

      expect(() => guard.handleRequest(null, null, null, ctx)).toThrow(
        UnauthorizedException,
      );
    });

    it('throws UnauthorizedException when err is present', () => {
      const guard = new JwtAuthGuard(reflector);
      const { ctx } = buildContext({});

      expect(() =>
        guard.handleRequest(new Error('some passport error'), null, null, ctx),
      ).toThrow(UnauthorizedException);
    });

    it('sets WWW-Authenticate: Bearer realm="dw-api" (no error param) when passport-jwt signals no token (info.message === "No auth token")', () => {
      // passport-jwt passes `new Error("No auth token")` when the
      // Authorization header is absent entirely.
      const guard = new JwtAuthGuard(reflector);
      const { ctx, mockRes } = buildContext({});
      const noTokenInfo = new Error('No auth token');

      expect(() => guard.handleRequest(null, null, noTokenInfo, ctx)).toThrow(
        UnauthorizedException,
      );

      expect(mockRes.setHeader).toHaveBeenCalledWith(
        'WWW-Authenticate',
        'Bearer realm="dw-api"',
      );
    });

    it('sets WWW-Authenticate: Bearer realm="dw-api", error="invalid_token" when info is null (unknown failure, defaults to invalid_token)', () => {
      // When info is null we cannot confirm a "No auth token" signal, so the
      // guard conservatively treats it as an invalid-token failure.
      // In practice passport-jwt never passes null as info on a guard failure,
      // but the code path is tested for completeness.
      const guard = new JwtAuthGuard(reflector);
      const { ctx, mockRes } = buildContext({});

      expect(() => guard.handleRequest(null, null, null, ctx)).toThrow(
        UnauthorizedException,
      );

      expect(mockRes.setHeader).toHaveBeenCalledWith(
        'WWW-Authenticate',
        'Bearer realm="dw-api", error="invalid_token"',
      );
    });

    it('sets WWW-Authenticate: Bearer realm="dw-api", error="invalid_token" when token present but invalid (info is Error with non-"No auth token" message)', () => {
      const guard = new JwtAuthGuard(reflector);
      const { ctx, mockRes } = buildContext({});
      const tokenError = new Error('invalid signature');

      expect(() => guard.handleRequest(null, null, tokenError, ctx)).toThrow(
        UnauthorizedException,
      );

      expect(mockRes.setHeader).toHaveBeenCalledWith(
        'WWW-Authenticate',
        'Bearer realm="dw-api", error="invalid_token"',
      );
    });

    it('sets WWW-Authenticate: ...error="invalid_token" when info is a TokenExpiredError', () => {
      const guard = new JwtAuthGuard(reflector);
      const { ctx, mockRes } = buildContext({});
      const expiredError = new Error('jwt expired'); // mirrors jsonwebtoken's TokenExpiredError

      expect(() =>
        guard.handleRequest(null, null, expiredError, ctx),
      ).toThrow(UnauthorizedException);

      expect(mockRes.setHeader).toHaveBeenCalledWith(
        'WWW-Authenticate',
        'Bearer realm="dw-api", error="invalid_token"',
      );
    });

    it('does NOT set the WWW-Authenticate header when the request succeeds', () => {
      const guard = new JwtAuthGuard(reflector);
      const { ctx, mockRes } = buildContext({});
      const user = { sub: 'uuid', email: 'u@e.com', role: 'ADMIN' };

      guard.handleRequest(null, user, null, ctx);

      expect(mockRes.setHeader).not.toHaveBeenCalled();
    });
  });
});
