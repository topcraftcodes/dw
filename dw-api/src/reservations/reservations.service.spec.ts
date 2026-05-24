/**
 * ReservationsService unit tests.
 *
 * PrismaService is mocked via jest.mock() factory (same pattern as auth.service.spec.ts)
 * so Jest never imports the generated Prisma client (pure-ESM, import.meta incompatible).
 *
 * The generated client is also mocked at the module level so that the value import of
 * ReservationStatus/ReservationAction (which would transitively load client.ts) is
 * replaced with plain string constants in a compatible CJS form.
 *
 * $transaction is mocked to invoke the callback synchronously with a fresh tx stub,
 * allowing the full transactional logic of create/cancel to be unit-tested.
 */

// Mock the generated Prisma client before any imports that reference it.
// The service imports ReservationStatus/ReservationAction as values; we must
// mock the module so Jest never attempts to parse client.ts (import.meta.url).
jest.mock('../../generated/prisma/client', () => {
  return {
    ReservationStatus: { ACTIVE: 'ACTIVE', CANCELLED: 'CANCELLED' },
    ReservationAction: { RESERVE: 'RESERVE', CANCEL: 'CANCEL' },
    Prisma: {},
    Concert: {},
    Reservation: {},
    ReservationEvent: {},
  };
});

jest.mock('../prisma/prisma.service', () => {
  return {
    PrismaService: jest.fn().mockImplementation(() => ({
      reservation: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      concert: {
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        updateMany: jest.fn(),
        update: jest.fn(),
      },
      reservationEvent: {
        create: jest.fn(),
      },
      $transaction: jest.fn(),
      onModuleInit: jest.fn().mockResolvedValue(undefined),
      onModuleDestroy: jest.fn().mockResolvedValue(undefined),
      $connect: jest.fn().mockResolvedValue(undefined),
      $disconnect: jest.fn().mockResolvedValue(undefined),
    })),
  };
});

import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ReservationsService } from './reservations.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

// Status constants — mirrors the Prisma enum values (strings) without importing client.ts.
const ACTIVE = 'ACTIVE' as const;
const CANCELLED = 'CANCELLED' as const;

// ---------------------------------------------------------------------------
// Mock tx shape (passed to $transaction callback)
// ---------------------------------------------------------------------------

type TxMock = {
  reservation: {
    findUnique: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
  };
  concert: {
    findUnique: jest.Mock;
    findUniqueOrThrow: jest.Mock;
    updateMany: jest.Mock;
    update: jest.Mock;
  };
  reservationEvent: {
    create: jest.Mock;
  };
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyFn = (tx: TxMock) => Promise<any>;

function makeTx(): TxMock {
  return {
    reservation: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    concert: {
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      updateMany: jest.fn(),
      update: jest.fn(),
    },
    reservationEvent: {
      create: jest.fn(),
    },
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeConcert(overrides: Record<string, unknown> = {}) {
  return {
    id: 'concert-uuid-1',
    name: 'Rock Night',
    description: 'An evening of rock',
    totalSeats: 100,
    availableSeats: 50,
    createdAt: new Date('2026-05-24T00:00:00Z'),
    ...overrides,
  };
}

function makeReservation(overrides: Record<string, unknown> = {}) {
  return {
    id: 'res-uuid-1',
    userId: 'user-uuid-1',
    concertId: 'concert-uuid-1',
    status: ACTIVE,
    createdAt: new Date('2026-05-24T00:00:00Z'),
    ...overrides,
  };
}

const USER_ID = 'user-uuid-1';
const USER_EMAIL = 'user@example.com';
const CONCERT_ID = 'concert-uuid-1';
const RES_ID = 'res-uuid-1';

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('ReservationsService', () => {
  let service: ReservationsService;
  let prisma: {
    reservation: { findUnique: jest.Mock; findMany: jest.Mock; create: jest.Mock; update: jest.Mock };
    concert: { findUnique: jest.Mock; findUniqueOrThrow: jest.Mock; updateMany: jest.Mock; update: jest.Mock };
    reservationEvent: { create: jest.Mock };
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReservationsService,
        { provide: PrismaService, useClass: PrismaService },
      ],
    }).compile();

    service = module.get<ReservationsService>(ReservationsService);
    prisma = module.get<PrismaService>(PrismaService) as unknown as typeof prisma;

    // Default $transaction: invoke callback with a fresh tx mock and return the result.
    prisma.$transaction.mockImplementation(async (cb: AnyFn) => {
      const tx = makeTx();
      tx.reservation.findUnique.mockResolvedValue(null);
      tx.concert.updateMany.mockResolvedValue({ count: 1 });
      tx.concert.findUniqueOrThrow.mockResolvedValue(makeConcert());
      tx.reservationEvent.create.mockResolvedValue(undefined);
      return cb(tx);
    });
  });

  // -------------------------------------------------------------------------
  // create
  // -------------------------------------------------------------------------

  describe('create', () => {
    it('creates a new reservation when seat is available', async () => {
      const newReservation = makeReservation();

      prisma.$transaction.mockImplementation(async (cb: AnyFn) => {
        const tx = makeTx();
        tx.reservation.findUnique.mockResolvedValue(null);
        tx.concert.updateMany.mockResolvedValue({ count: 1 });
        tx.concert.findUniqueOrThrow.mockResolvedValue(makeConcert());
        tx.reservation.create.mockResolvedValue(newReservation);
        tx.reservationEvent.create.mockResolvedValue(undefined);
        return cb(tx);
      });

      const result = await service.create(USER_ID, USER_EMAIL, { concertId: CONCERT_ID });

      expect(result).toEqual(newReservation);
    });

    it('reactivates a CANCELLED reservation instead of creating a new row', async () => {
      const cancelled = makeReservation({ status: CANCELLED });
      const reactivated = makeReservation({ status: ACTIVE });

      prisma.$transaction.mockImplementation(async (cb: AnyFn) => {
        const tx = makeTx();
        tx.reservation.findUnique.mockResolvedValue(cancelled);
        tx.concert.updateMany.mockResolvedValue({ count: 1 });
        tx.concert.findUniqueOrThrow.mockResolvedValue(makeConcert());
        tx.reservation.update.mockResolvedValue(reactivated);
        tx.reservationEvent.create.mockResolvedValue(undefined);
        return cb(tx);
      });

      const result = await service.create(USER_ID, USER_EMAIL, { concertId: CONCERT_ID });

      expect(result.status).toBe(ACTIVE);
    });

    it('throws ConflictException (409) when user already has ACTIVE reservation', async () => {
      const active = makeReservation({ status: ACTIVE });

      prisma.$transaction.mockImplementation(async (cb: AnyFn) => {
        const tx = makeTx();
        tx.reservation.findUnique.mockResolvedValue(active);
        return cb(tx);
      });

      await expect(
        service.create(USER_ID, USER_EMAIL, { concertId: CONCERT_ID }),
      ).rejects.toThrow(ConflictException);
    });

    it('throws ConflictException (409) when concert is sold out (availableSeats = 0)', async () => {
      const soldOutConcert = makeConcert({ availableSeats: 0 });

      prisma.$transaction.mockImplementation(async (cb: AnyFn) => {
        const tx = makeTx();
        tx.reservation.findUnique.mockResolvedValue(null);
        tx.concert.updateMany.mockResolvedValue({ count: 0 });
        tx.concert.findUnique.mockResolvedValue(soldOutConcert); // exists but sold out
        return cb(tx);
      });

      await expect(
        service.create(USER_ID, USER_EMAIL, { concertId: CONCERT_ID }),
      ).rejects.toThrow(ConflictException);
    });

    it('throws NotFoundException (404) when concert does not exist', async () => {
      prisma.$transaction.mockImplementation(async (cb: AnyFn) => {
        const tx = makeTx();
        tx.reservation.findUnique.mockResolvedValue(null);
        tx.concert.updateMany.mockResolvedValue({ count: 0 });
        tx.concert.findUnique.mockResolvedValue(null); // not found
        return cb(tx);
      });

      await expect(
        service.create(USER_ID, USER_EMAIL, { concertId: 'nonexistent-uuid' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws ConflictException (409) on P2002 race-condition safety net', async () => {
      const p2002 = Object.assign(new Error('Unique constraint'), { code: 'P2002' });

      prisma.$transaction.mockImplementation(async (cb: AnyFn) => {
        const tx = makeTx();
        tx.reservation.findUnique.mockResolvedValue(null);
        tx.concert.updateMany.mockResolvedValue({ count: 1 });
        tx.concert.findUniqueOrThrow.mockResolvedValue(makeConcert());
        tx.reservation.create.mockRejectedValue(p2002);
        return cb(tx);
      });

      await expect(
        service.create(USER_ID, USER_EMAIL, { concertId: CONCERT_ID }),
      ).rejects.toThrow(ConflictException);
    });
  });

  // -------------------------------------------------------------------------
  // cancel
  // -------------------------------------------------------------------------

  describe('cancel', () => {
    it('cancels an ACTIVE reservation and returns the updated record', async () => {
      const active = makeReservation({ status: ACTIVE });
      const cancelled = makeReservation({ status: CANCELLED });

      // cancel() reads reservation INSIDE the txn (on tx), then does all three writes.
      prisma.$transaction.mockImplementation(async (cb: AnyFn) => {
        const tx = makeTx();
        tx.reservation.findUnique.mockResolvedValue({
          ...active,
          concert: { id: CONCERT_ID, name: 'Rock Night' },
        });
        tx.concert.update.mockResolvedValue(makeConcert({ availableSeats: 51 }));
        tx.reservation.update.mockResolvedValue(cancelled);
        tx.reservationEvent.create.mockResolvedValue(undefined);
        return cb(tx);
      });

      const result = await service.cancel(USER_ID, USER_EMAIL, RES_ID);

      expect(result.status).toBe(CANCELLED);
    });

    it('throws NotFoundException (404) when reservation does not exist', async () => {
      // tx.reservation.findUnique returns null inside the txn
      prisma.$transaction.mockImplementation(async (cb: AnyFn) => {
        const tx = makeTx();
        tx.reservation.findUnique.mockResolvedValue(null);
        return cb(tx);
      });

      await expect(service.cancel(USER_ID, USER_EMAIL, 'nonexistent-uuid')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('throws ForbiddenException (403) when user does not own the reservation', async () => {
      prisma.$transaction.mockImplementation(async (cb: AnyFn) => {
        const tx = makeTx();
        tx.reservation.findUnique.mockResolvedValue({
          ...makeReservation({ userId: 'other-user-uuid' }),
          concert: { id: CONCERT_ID, name: 'Rock Night' },
        });
        return cb(tx);
      });

      await expect(service.cancel(USER_ID, USER_EMAIL, RES_ID)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('throws ConflictException (409) when reservation is already cancelled', async () => {
      prisma.$transaction.mockImplementation(async (cb: AnyFn) => {
        const tx = makeTx();
        tx.reservation.findUnique.mockResolvedValue({
          ...makeReservation({ status: CANCELLED }),
          concert: { id: CONCERT_ID, name: 'Rock Night' },
        });
        return cb(tx);
      });

      await expect(service.cancel(USER_ID, USER_EMAIL, RES_ID)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  // -------------------------------------------------------------------------
  // findMyReservations
  // -------------------------------------------------------------------------

  describe('findMyReservations', () => {
    it('returns all reservations (ACTIVE + CANCELLED) for the user', async () => {
      const reservations = [
        { ...makeReservation(), concert: { id: CONCERT_ID, name: 'Rock Night', totalSeats: 100 } },
        {
          ...makeReservation({ id: 'res-uuid-2', status: CANCELLED }),
          concert: { id: 'concert-uuid-2', name: 'Jazz Evening', totalSeats: 50 },
        },
      ];
      prisma.reservation.findMany.mockResolvedValue(reservations);

      const result = await service.findMyReservations(USER_ID);

      expect(result).toHaveLength(2);
      expect(result[0].status).toBe(ACTIVE);
      expect(result[1].status).toBe(CANCELLED);
    });
  });
});
