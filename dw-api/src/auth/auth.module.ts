import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtStrategy } from './strategies/jwt.strategy.js';

/**
 * AuthModule wires together JWT issuance and Passport strategy.
 *
 * JWT_SECRET fail-fast: if the env var is absent at module load time we throw
 * immediately rather than signing with an undefined secret. This surfaces the
 * misconfiguration at startup, not at the first token request.
 *
 * JWT_EXPIRES_IN defaults to '7d' as per acceptance criteria. The docker-compose
 * value is updated to '7d' to match.
 */
@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      useFactory: () => {
        const secret = process.env['JWT_SECRET'];
        if (!secret) {
          throw new Error(
            'JWT_SECRET environment variable is not set. Cannot start the application.',
          );
        }
        return {
          secret,
          signOptions: {
            // Cast required: @nestjs/jwt types expiresIn as ms.StringValue (a
            // branded string), but process.env returns plain string. The value
            // is validated at runtime by the ms library — '7d' is a legal input.
            expiresIn: (process.env['JWT_EXPIRES_IN'] ?? '7d') as unknown as number,
          },
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy],
  exports: [JwtModule],
})
export class AuthModule {}
