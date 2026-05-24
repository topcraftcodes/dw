import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';

/** Shape of the decoded JWT payload. */
export interface JwtPayload {
  sub: string;   // user UUID
  email: string;
  role: string;  // "USER" | "ADMIN" — role name string from Role.name
}

/**
 * JwtStrategy validates Bearer tokens on every guarded request.
 * The validated payload is attached to req.user by Passport.
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env['JWT_SECRET']!,
    });
  }

  /**
   * Called after token signature is verified. Return value becomes req.user.
   * We pass through the full payload so guards can read sub, email, and role.
   */
  validate(payload: JwtPayload): JwtPayload {
    return payload;
  }
}
