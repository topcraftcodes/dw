import { ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import type { Response } from 'express';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';

/**
 * JwtAuthGuard is applied globally in AppModule.
 *
 * Routes decorated with @Public() are skipped — no Bearer token required.
 * All other routes require a valid JWT; an absent or invalid token returns 401.
 *
 * RFC 7235 §3.1 requires that a 401 response MUST include a
 * WWW-Authenticate header identifying the challenge scheme.
 * RFC 6750 §3 further specifies the Bearer scheme parameters:
 *   - No token present   → WWW-Authenticate: Bearer realm="dw-api"
 *   - Token invalid/expired → WWW-Authenticate: Bearer realm="dw-api", error="invalid_token"
 *
 * Implementation choice: set the header directly inside handleRequest via the
 * ExecutionContext (4th arg in @nestjs/passport v11) rather than a separate
 * exception filter. This keeps all 401 logic co-located in the guard, and
 * avoids adding a filter that must be careful not to interfere with the
 * 400/409 responses from other parts of the app.
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext) {
    // Check @Public() on handler first, then on class
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    return super.canActivate(context);
  }

  /**
   * @nestjs/passport v11 signature: handleRequest(err, user, info, context, status)
   *
   * `info` is the error/reason from the JWT strategy (e.g. TokenExpiredError,
   * JsonWebTokenError, or undefined when no token was provided at all).
   * We use it to distinguish "no token" from "bad/expired token" so we can
   * emit the most informative WWW-Authenticate challenge.
   */
  handleRequest<TUser>(
    err: Error | null,
    user: TUser,
    info: Error | string | null | undefined,
    context: ExecutionContext,
  ): TUser {
    if (err || !user) {
      // passport-jwt passes `new Error("No auth token")` when the
      // Authorization header is absent, and a JsonWebTokenError /
      // TokenExpiredError when a token is present but invalid.
      // Use that to emit the most informative RFC 6750 challenge:
      //   absent token  → Bearer realm="dw-api"
      //   invalid token → Bearer realm="dw-api", error="invalid_token"
      const noTokenMessage = 'No auth token';
      const tokenWasAbsent =
        info instanceof Error && info.message === noTokenMessage;

      const wwwValue = tokenWasAbsent
        ? 'Bearer realm="dw-api"'
        : 'Bearer realm="dw-api", error="invalid_token"';

      // Set the header before throwing so Express includes it in the 401 response.
      const res = context.switchToHttp().getResponse<Response>();
      res.setHeader('WWW-Authenticate', wwwValue);

      throw new UnauthorizedException('Invalid or missing token');
    }
    return user;
  }
}
