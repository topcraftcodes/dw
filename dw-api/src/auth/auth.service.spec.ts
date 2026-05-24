/**
 * AuthService unit tests.
 *
 * PrismaService is mocked via jest.mock() with a factory function so Jest
 * never attempts to parse (or execute) the real prisma.service.ts, which
 * imports the generated Prisma client. The generated client is pure ESM and
 * uses import.meta.url — incompatible with Jest's CommonJS runner.
 *
 * The factory returns a class whose constructor initialises the same
 * mock methods used by AuthService (role.findUnique, user.create,
 * user.findUnique) plus no-op lifecycle methods.
 */

// jest.mock with a factory must precede all imports (Jest hoists them).
jest.mock('../prisma/prisma.service', () => {
  return {
    PrismaService: jest.fn().mockImplementation(() => ({
      role: {
        findUnique: jest.fn(),
      },
      user: {
        create: jest.fn(),
        findUnique: jest.fn(),
      },
      onModuleInit: jest.fn().mockResolvedValue(undefined),
      onModuleDestroy: jest.fn().mockResolvedValue(undefined),
      $connect: jest.fn().mockResolvedValue(undefined),
      $disconnect: jest.fn().mockResolvedValue(undefined),
    })),
  };
});

import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const USER_ROLE_ID = 'role-uuid-user';
const USER_ROLE_NAME = 'USER';
const ADMIN_ROLE_ID = 'role-uuid-admin';
const ADMIN_ROLE_NAME = 'ADMIN';

const mockJwtService = {
  sign: jest.fn().mockReturnValue('signed-token'),
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeUserRow(overrides: Partial<{
  id: string; email: string; password: string; role: { name: string };
}> = {}) {
  return {
    id: 'user-uuid-1',
    email: 'test@example.com',
    password: 'hashed-password',
    role: { name: USER_ROLE_NAME },
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('AuthService', () => {
  let service: AuthService;
  let prisma: {
    role: { findUnique: jest.Mock };
    user: { create: jest.Mock; findUnique: jest.Mock };
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useClass: PrismaService },
        { provide: JwtService, useValue: mockJwtService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    prisma = module.get<PrismaService>(PrismaService) as unknown as typeof prisma;

    // Seed both USER and ADMIN role mocks so onModuleInit (Promise.all) resolves correctly.
    // onModuleInit calls role.findUnique twice in parallel; mockResolvedValueOnce queues
    // responses in call order: first call → USER, second call → ADMIN.
    prisma.role.findUnique
      .mockResolvedValueOnce({ id: USER_ROLE_ID, name: USER_ROLE_NAME })
      .mockResolvedValueOnce({ id: ADMIN_ROLE_ID, name: ADMIN_ROLE_NAME });

    await service.onModuleInit();
  });

  // -------------------------------------------------------------------------
  // register
  // -------------------------------------------------------------------------

  describe('register', () => {
    it('creates user with bcrypt-hashed password and USER roleId, returns accessToken', async () => {
      const dto = { email: 'user@example.com', password: 'secret123' };
      const createdUser = makeUserRow({ email: dto.email });
      prisma.user.create.mockResolvedValue(createdUser);

      const result = await service.register(dto);

      expect(result).toEqual({ accessToken: 'signed-token' });

      const createCall = prisma.user.create.mock.calls[0][0] as {
        data: { email: string; password: string; roleId: string };
        select: object;
      };

      expect(createCall.data.email).toBe(dto.email);
      expect(createCall.data.roleId).toBe(USER_ROLE_ID);

      // Password must be a bcrypt hash, not the plaintext
      const storedHash = createCall.data.password;
      expect(storedHash).not.toBe(dto.password);
      const hashMatches = await bcrypt.compare(dto.password, storedHash);
      expect(hashMatches).toBe(true);

      // JWT signed with correct payload shape
      expect(mockJwtService.sign).toHaveBeenCalledWith({
        sub: createdUser.id,
        email: createdUser.email,
        role: USER_ROLE_NAME,
      });
    });

    it('throws ConflictException (409) on duplicate email — Prisma P2002', async () => {
      const p2002 = Object.assign(new Error('Unique constraint violation'), { code: 'P2002' });
      prisma.user.create.mockRejectedValue(p2002);

      await expect(
        service.register({ email: 'dupe@example.com', password: 'secret123' }),
      ).rejects.toThrow(ConflictException);
    });

    it('re-throws unknown errors from prisma.user.create', async () => {
      const unknownErr = new Error('Unexpected DB error');
      prisma.user.create.mockRejectedValue(unknownErr);

      await expect(
        service.register({ email: 'x@example.com', password: 'secret123' }),
      ).rejects.toThrow('Unexpected DB error');
    });
  });

  // -------------------------------------------------------------------------
  // registerAdmin
  // -------------------------------------------------------------------------

  describe('registerAdmin', () => {
    it('creates user with bcrypt-hashed password and ADMIN roleId, returns accessToken', async () => {
      const dto = { email: 'admin@example.com', password: 'secret123' };
      const createdUser = makeUserRow({ email: dto.email, role: { name: ADMIN_ROLE_NAME } });
      prisma.user.create.mockResolvedValue(createdUser);

      const result = await service.registerAdmin(dto);

      expect(result).toEqual({ accessToken: 'signed-token' });

      const createCall = prisma.user.create.mock.calls[0][0] as {
        data: { email: string; password: string; roleId: string };
        select: object;
      };

      expect(createCall.data.email).toBe(dto.email);
      // Must use the ADMIN roleId, not USER
      expect(createCall.data.roleId).toBe(ADMIN_ROLE_ID);

      // Password must be a bcrypt hash, not plaintext
      const storedHash = createCall.data.password;
      expect(storedHash).not.toBe(dto.password);
      const hashMatches = await bcrypt.compare(dto.password, storedHash);
      expect(hashMatches).toBe(true);

      // JWT signed with role: ADMIN
      expect(mockJwtService.sign).toHaveBeenCalledWith({
        sub: createdUser.id,
        email: createdUser.email,
        role: ADMIN_ROLE_NAME,
      });
    });

    it('throws ConflictException (409) on duplicate email — Prisma P2002', async () => {
      const p2002 = Object.assign(new Error('Unique constraint violation'), { code: 'P2002' });
      prisma.user.create.mockRejectedValue(p2002);

      await expect(
        service.registerAdmin({ email: 'dupe@example.com', password: 'secret123' }),
      ).rejects.toThrow(ConflictException);
    });

    it('re-throws unknown errors from prisma.user.create', async () => {
      const unknownErr = new Error('Unexpected DB error');
      prisma.user.create.mockRejectedValue(unknownErr);

      await expect(
        service.registerAdmin({ email: 'x@example.com', password: 'secret123' }),
      ).rejects.toThrow('Unexpected DB error');
    });
  });

  // -------------------------------------------------------------------------
  // login
  // -------------------------------------------------------------------------

  describe('login', () => {
    it('returns accessToken when credentials are valid', async () => {
      const plainPassword = 'secret123';
      const hashed = await bcrypt.hash(plainPassword, 10);
      const user = makeUserRow({ password: hashed });
      prisma.user.findUnique.mockResolvedValue(user);

      const result = await service.login({ email: user.email, password: plainPassword });

      expect(result).toEqual({ accessToken: 'signed-token' });
      expect(mockJwtService.sign).toHaveBeenCalledWith({
        sub: user.id,
        email: user.email,
        role: USER_ROLE_NAME,
      });
    });

    it('throws UnauthorizedException when email is not found', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.login({ email: 'nobody@example.com', password: 'secret123' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException when password is wrong', async () => {
      const hashed = await bcrypt.hash('correct-password', 10);
      const user = makeUserRow({ password: hashed });
      prisma.user.findUnique.mockResolvedValue(user);

      await expect(
        service.login({ email: user.email, password: 'wrong-password' }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });
});
