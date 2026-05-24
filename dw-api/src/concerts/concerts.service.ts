import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Concert, Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateConcertDto } from './dto/create-concert.dto.js';

/** Type-guard for Prisma known-request errors by error code. */
function isPrismaError(err: unknown, code: string): err is { code: string } {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code: unknown }).code === code
  );
}

@Injectable()
export class ConcertsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Create a concert. availableSeats is set to totalSeats at creation time —
   * it is a stored atomic counter, NOT derived from reservation counts.
   *
   * The schema and migration CHECK constraints document this invariant:
   *   CHECK (availableSeats >= 0) — oversell guard
   *   CHECK (availableSeats <= totalSeats) — over-cancel guard
   */
  async create(dto: CreateConcertDto): Promise<Concert> {
    return this.prisma.concert.create({
      data: {
        name: dto.name,
        description: dto.description,
        totalSeats: dto.totalSeats,
        // IMPORTANT: set availableSeats = totalSeats on creation.
        // Never derive this from reservation counts — it is the authoritative counter.
        availableSeats: dto.totalSeats,
      },
    });
  }

  /**
   * Return all concerts including sold-out ones.
   * availableSeats is the stored counter — no aggregation needed.
   */
  async findAll(): Promise<Concert[]> {
    return this.prisma.concert.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Return a single concert by id.
   * Throws NotFoundException (404) if the concert does not exist.
   */
  async findOne(id: string): Promise<Concert> {
    const concert = await this.prisma.concert.findUnique({ where: { id } });
    if (!concert) {
      throw new NotFoundException(`Concert ${id} not found`);
    }
    return concert;
  }

  /**
   * Delete a concert by id.
   * Cascade delete is handled at DB level (Reservation.onDelete: Cascade).
   * Throws NotFoundException (404) via P2025 catch if the concert does not exist.
   *
   * NOTE: ReservationEvent rows reference concertId as a nullable field with no
   * FK constraint — audit history intentionally survives concert deletion.
   */
  async remove(id: string): Promise<void> {
    try {
      await this.prisma.concert.delete({ where: { id } });
    } catch (err: unknown) {
      if (isPrismaError(err, 'P2025')) {
        throw new NotFoundException(`Concert ${id} not found`);
      }
      throw err;
    }
  }
}
