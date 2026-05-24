/**
 * ConcertsService unit tests.
 *
 * PrismaService is mocked via jest.mock() factory (same pattern as auth.service.spec.ts)
 * so Jest never imports the generated Prisma client (pure-ESM, import.meta incompatible).
 *
 * The generated client is also mocked so that the service's value imports from client.ts
 * (Concert, Prisma namespace) do not cause Jest to try to execute import.meta.url.
 */

jest.mock('../../generated/prisma/client', () => {
  return {
    Concert: {},
    Prisma: {},
  };
});

jest.mock('../prisma/prisma.service', () => {
  return {
    PrismaService: jest.fn().mockImplementation(() => ({
      concert: {
        create: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        delete: jest.fn(),
      },
      onModuleInit: jest.fn().mockResolvedValue(undefined),
      onModuleDestroy: jest.fn().mockResolvedValue(undefined),
      $connect: jest.fn().mockResolvedValue(undefined),
      $disconnect: jest.fn().mockResolvedValue(undefined),
    })),
  };
});

import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ConcertsService } from './concerts.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

// ---------------------------------------------------------------------------
// Helpers — plain objects matching Concert model shape
// ---------------------------------------------------------------------------

function makeConcert(overrides: Record<string, unknown> = {}) {
  return {
    id: 'concert-uuid-1',
    name: 'Rock Night',
    description: 'An evening of rock',
    totalSeats: 100,
    availableSeats: 100,
    createdAt: new Date('2026-05-24T00:00:00Z'),
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('ConcertsService', () => {
  let service: ConcertsService;
  let prisma: {
    concert: {
      create: jest.Mock;
      findMany: jest.Mock;
      findUnique: jest.Mock;
      delete: jest.Mock;
    };
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConcertsService,
        { provide: PrismaService, useClass: PrismaService },
      ],
    }).compile();

    service = module.get<ConcertsService>(ConcertsService);
    prisma = module.get<PrismaService>(PrismaService) as unknown as typeof prisma;
  });

  // -------------------------------------------------------------------------
  // create
  // -------------------------------------------------------------------------

  describe('create', () => {
    it('creates a concert with availableSeats set to totalSeats', async () => {
      const dto = { name: 'Rock Night', description: 'An evening of rock', totalSeats: 100 };
      const expected = makeConcert();
      prisma.concert.create.mockResolvedValue(expected);

      const result = await service.create(dto);

      expect(result).toEqual(expected);

      const createCall = prisma.concert.create.mock.calls[0][0] as {
        data: { name: string; description: string; totalSeats: number; availableSeats: number };
      };
      expect(createCall.data.name).toBe(dto.name);
      expect(createCall.data.description).toBe(dto.description);
      expect(createCall.data.totalSeats).toBe(dto.totalSeats);
      // CRITICAL: availableSeats must be initialised to totalSeats, not 0 or omitted
      expect(createCall.data.availableSeats).toBe(dto.totalSeats);
    });
  });

  // -------------------------------------------------------------------------
  // findAll
  // -------------------------------------------------------------------------

  describe('findAll', () => {
    it('returns the stored availableSeats counter directly (not computed)', async () => {
      const concerts = [
        makeConcert({ availableSeats: 73 }),
        makeConcert({ id: 'concert-uuid-2', availableSeats: 0, name: 'Sold Out Show' }),
      ];
      prisma.concert.findMany.mockResolvedValue(concerts);

      const result = await service.findAll();

      expect(result).toHaveLength(2);
      // availableSeats is the stored counter — must be returned as-is, not recomputed
      expect(result[0].availableSeats).toBe(73);
      expect(result[1].availableSeats).toBe(0);
    });

    it('returns sold-out concerts (availableSeats = 0) in the list', async () => {
      const concerts = [makeConcert({ availableSeats: 0 })];
      prisma.concert.findMany.mockResolvedValue(concerts);

      const result = await service.findAll();

      expect(result).toHaveLength(1);
      expect(result[0].availableSeats).toBe(0);
    });
  });

  // -------------------------------------------------------------------------
  // findOne
  // -------------------------------------------------------------------------

  describe('findOne', () => {
    it('returns the concert when found', async () => {
      const concert = makeConcert();
      prisma.concert.findUnique.mockResolvedValue(concert);

      const result = await service.findOne('concert-uuid-1');

      expect(result).toEqual(concert);
    });

    it('throws NotFoundException (404) when concert does not exist', async () => {
      prisma.concert.findUnique.mockResolvedValue(null);

      await expect(service.findOne('missing-uuid')).rejects.toThrow(NotFoundException);
    });
  });

  // -------------------------------------------------------------------------
  // remove
  // -------------------------------------------------------------------------

  describe('remove', () => {
    it('deletes a concert successfully', async () => {
      prisma.concert.delete.mockResolvedValue(makeConcert());

      await expect(service.remove('concert-uuid-1')).resolves.toBeUndefined();

      expect(prisma.concert.delete).toHaveBeenCalledWith({
        where: { id: 'concert-uuid-1' },
      });
    });

    it('throws NotFoundException (404) when concert does not exist — P2025', async () => {
      const p2025 = Object.assign(new Error('Record not found'), { code: 'P2025' });
      prisma.concert.delete.mockRejectedValue(p2025);

      await expect(service.remove('missing-uuid')).rejects.toThrow(NotFoundException);
    });

    it('re-throws unknown errors from prisma.concert.delete', async () => {
      const unknownErr = new Error('Unexpected DB error');
      prisma.concert.delete.mockRejectedValue(unknownErr);

      await expect(service.remove('concert-uuid-1')).rejects.toThrow('Unexpected DB error');
    });
  });
});
