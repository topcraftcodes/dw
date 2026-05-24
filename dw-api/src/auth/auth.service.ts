import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service.js';
import type { RegisterDto } from './dto/register.dto.js';
import type { LoginDto } from './dto/login.dto.js';

const BCRYPT_ROUNDS = 10;

export interface AuthResponse {
  accessToken: string;
}

@Injectable()
export class AuthService implements OnModuleInit {
  /** Cached roleId for the USER role — looked up once on startup. */
  private userRoleId!: string;
  /** Cached roleId for the ADMIN role — looked up once on startup. */
  private adminRoleId!: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  /**
   * Resolve and cache both USER and ADMIN role ids on module init.
   * Fail fast with a clear message if the seed hasn't been run.
   */
  async onModuleInit(): Promise<void> {
    const [userRole, adminRole] = await Promise.all([
      this.prisma.role.findUnique({ where: { name: 'USER' } }),
      this.prisma.role.findUnique({ where: { name: 'ADMIN' } }),
    ]);

    if (!userRole) {
      throw new InternalServerErrorException(
        'Database seed missing: Role "USER" not found. Run `npx prisma db seed`.',
      );
    }
    if (!adminRole) {
      throw new InternalServerErrorException(
        'Database seed missing: Role "ADMIN" not found. Run `npx prisma db seed`.',
      );
    }

    this.userRoleId = userRole.id;
    this.adminRoleId = adminRole.id;
  }

  /**
   * Register a new user with the USER role.
   *
   * Role reconciliation: because Role is a table (not an enum), we look up
   * the USER Role row id (cached in onModuleInit) and set user.roleId to it.
   * We include the role relation in the created user so the JWT payload can
   * carry role.name without a second query.
   *
   * Duplicate email → P2002 unique constraint → 409 ConflictException.
   */
  async register(dto: RegisterDto): Promise<AuthResponse> {
    const hashed = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);

    let user: { id: string; email: string; role: { name: string } };
    try {
      user = await this.prisma.user.create({
        data: {
          email: dto.email,
          password: hashed,
          roleId: this.userRoleId,
        },
        select: {
          id: true,
          email: true,
          role: { select: { name: true } },
          // password deliberately omitted from select
        },
      });
    } catch (err: unknown) {
      if (isPrismaError(err, 'P2002')) {
        throw new ConflictException('Email already registered');
      }
      throw err;
    }

    return { accessToken: this.signToken(user.id, user.email, user.role.name) };
  }

  /**
   * Register a new user with the ADMIN role.
   *
   * Intentionally a separate method (not a param on `register`) so that the
   * endpoint boundary is the only gate — there is no shared code path that
   * could accidentally be called with an arbitrary role string.
   *
   * Same invariants as `register`: bcrypt(rounds=10), duplicate email → 409,
   * password never returned, JWT carries role: "ADMIN".
   */
  async registerAdmin(dto: RegisterDto): Promise<AuthResponse> {
    const hashed = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);

    let user: { id: string; email: string; role: { name: string } };
    try {
      user = await this.prisma.user.create({
        data: {
          email: dto.email,
          password: hashed,
          roleId: this.adminRoleId,
        },
        select: {
          id: true,
          email: true,
          role: { select: { name: true } },
          // password deliberately omitted from select
        },
      });
    } catch (err: unknown) {
      if (isPrismaError(err, 'P2002')) {
        throw new ConflictException('Email already registered');
      }
      throw err;
    }

    return { accessToken: this.signToken(user.id, user.email, user.role.name) };
  }

  /**
   * Validate credentials and return a JWT.
   * Returns 401 for both unknown email and wrong password — intentionally
   * indistinct to avoid user enumeration.
   */
  async login(dto: LoginDto): Promise<AuthResponse> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: {
        id: true,
        email: true,
        password: true,
        role: { select: { name: true } },
      },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const passwordMatch = await bcrypt.compare(dto.password, user.password);
    if (!passwordMatch) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return { accessToken: this.signToken(user.id, user.email, user.role.name) };
  }

  private signToken(sub: string, email: string, role: string): string {
    return this.jwtService.sign({ sub, email, role });
  }
}

/** Type-guard for Prisma known-request errors by error code. */
function isPrismaError(err: unknown, code: string): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code: unknown }).code === code
  );
}
