import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Concert,
  Prisma,
  Reservation,
  ReservationAction,
  ReservationEvent,
  ReservationStatus,
} from '../../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateReservationDto } from './dto/create-reservation.dto.js';

/** Type-guard for Prisma known-request errors by error code. */
function isPrismaError(err: unknown, code: string): err is { code: string } {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code: unknown }).code === code
  );
}

/**
 * Shape returned by GET /reservations/me — each reservation with concert snapshot.
 */
export interface ReservationWithConcert extends Reservation {
  concert: Pick<Concert, 'id' | 'name' | 'totalSeats'>;
}

@Injectable()
export class ReservationsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Reserve one seat for userId on concertId.
   *
   * ATOMICITY: the entire operation (seat decrement, reservation upsert, audit event)
   * runs inside a single interactive $transaction. All three commit or all three roll back.
   *
   * RESERVE PROTOCOL (in order, inside the transaction):
   *   1. Check if user already has an ACTIVE reservation → 409 (avoids leaking a seat).
   *   2. Atomic conditional decrement: updateMany WHERE availableSeats > 0.
   *      If count === 0: the concert either doesn't exist or is sold out — look up and
   *      throw 404 or 409 accordingly.
   *   3. Find the existing reservation (userId, concertId):
   *      a. If ACTIVE: throw 409 (race-condition safety net — should have been caught in step 1).
   *      b. If CANCELLED: update back to ACTIVE (reactivation).
   *      c. If none: create ACTIVE.
   *   4. Write a RESERVE audit event (denormalized userEmail + concertName).
   *   Catch P2002 as the final safety net → 409.
   */
  async create(
    userId: string,
    userEmail: string,
    dto: CreateReservationDto,
  ): Promise<Reservation> {
    const { concertId } = dto;

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // STEP 1: Reject only if the user ALREADY has an ACTIVE reservation here.
      // Done before touching the counter so we never leak a decrement.
      // (We don't care whether a non-active row is CANCELLED — see STEP 3.)
      const existing = await tx.reservation.findUnique({
        where: {
          userId_concertId: { userId, concertId },
        },
      });
      if (existing?.status === ReservationStatus.ACTIVE) {
        throw new ConflictException('You already have a reservation for this concert');
      }

      // STEP 2: Atomic conditional decrement — fails silently if seats = 0 or concert missing.
      const decrementResult = await tx.concert.updateMany({
        where: { id: concertId, availableSeats: { gt: 0 } },
        data: { availableSeats: { decrement: 1 } },
      });

      if (decrementResult.count === 0) {
        // No rows updated: either concert doesn't exist or sold out. Distinguish them.
        const concert = await tx.concert.findUnique({ where: { id: concertId } });
        if (!concert) {
          throw new NotFoundException(`Concert ${concertId} not found`);
        }
        throw new ConflictException('Concert is sold out');
      }

      // STEP 2b: Read the concert name for the denormalized audit event.
      // Existence is already guaranteed by the successful decrement in STEP 2;
      // updateMany only succeeds when a matching row is found and availableSeats > 0.
      // findUniqueOrThrow documents that invariant and satisfies TS without a null check.
      // select: { name: true } avoids fetching unneeded columns.
      const concert = await tx.concert.findUniqueOrThrow({
        where: { id: concertId },
        select: { name: true },
      });

      // STEP 3: Make the reservation ACTIVE. A row here is guaranteed NOT
      // active (STEP 1 already threw on ACTIVE), so:
      //   - row exists (cancelled) → reactivate it (the @@unique slot is taken)
      //   - no row                → create it
      let reservation: Reservation;
      if (existing) {
        reservation = await tx.reservation.update({
          where: { userId_concertId: { userId, concertId } },
          data: { status: ReservationStatus.ACTIVE },
        });
      } else {
        // No prior reservation — create a fresh one.
        try {
          reservation = await tx.reservation.create({
            data: { userId, concertId, status: ReservationStatus.ACTIVE },
          });
        } catch (err: unknown) {
          if (isPrismaError(err, 'P2002')) {
            // Race-condition safety net: two concurrent requests both passed step 1.
            throw new ConflictException('You already have a reservation for this concert');
          }
          throw err;
        }
      }

      // STEP 4: Write the immutable RESERVE audit event.
      await tx.reservationEvent.create({
        data: {
          userId,
          userEmail,
          concertId,
          concertName: concert.name,
          action: ReservationAction.RESERVE,
        },
      });

      return reservation;
    });
  }

  /**
   * Cancel an ACTIVE reservation (owner only).
   *
   * ATOMICITY: ALL three writes (seat increment + reservation update + audit event)
   * run inside ONE interactive $transaction using the same tx client.
   * The validation reads (findUnique with concert include) also run inside the txn
   * so that the read snapshot is consistent with the writes — no TOCTOU window.
   *
   * CANCEL PROTOCOL (all inside the single $transaction):
   *   1. Fetch reservation with concert name → 404 if missing.
   *   2. Ownership check → 403 if userId doesn't match.
   *   3. Already-cancelled check → 409.
   *   4a. Atomic increment availableSeats — DB CHECK (availableSeats <= totalSeats) is backstop.
   *   4b. Update reservation status to CANCELLED.
   *   4c. Write the immutable CANCEL audit event.
   * All three writes commit or roll back together.
   */
  async cancel(
    userId: string,
    userEmail: string,
    reservationId: string,
  ): Promise<Reservation> {
    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // STEP 1: Fetch reservation with concert name inside the txn for consistent snapshot.
      const reservation = await tx.reservation.findUnique({
        where: { id: reservationId },
        include: { concert: { select: { id: true, name: true } } },
      });

      if (!reservation) {
        throw new NotFoundException(`Reservation ${reservationId} not found`);
      }
      // STEP 2: Ownership check — must be the authenticated user's own reservation.
      if (reservation.userId !== userId) {
        throw new ForbiddenException('You do not own this reservation');
      }
      // STEP 3: Idempotency guard — cannot cancel an already-cancelled reservation.
      if (reservation.status === ReservationStatus.CANCELLED) {
        throw new ConflictException('Reservation already cancelled');
      }

      const concertId = reservation.concertId;
      const concertName = reservation.concert.name;

      // STEP 4a: Restore the seat counter atomically (increment by 1).
      // DB CHECK (availableSeats <= totalSeats) is the backstop against over-increment.
      await tx.concert.update({
        where: { id: concertId },
        data: { availableSeats: { increment: 1 } },
      });

      // STEP 4b: Mark the reservation CANCELLED.
      const updated = await tx.reservation.update({
        where: { id: reservationId },
        data: { status: ReservationStatus.CANCELLED },
      });

      // STEP 4c: Write the immutable CANCEL audit event — same tx, rolls back with the rest.
      await tx.reservationEvent.create({
        data: {
          userId,
          userEmail,
          concertId,
          concertName,
          action: ReservationAction.CANCEL,
        },
      });

      return updated;
    });
  }

  /**
   * Return all reservations (ACTIVE + CANCELLED) for the given user,
   * including the concert snapshot { id, name, totalSeats }.
   */
  async findMyReservations(userId: string): Promise<ReservationWithConcert[]> {
    return this.prisma.reservation.findMany({
      where: { userId },
      include: {
        concert: { select: { id: true, name: true, totalSeats: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
