import { Injectable } from '@nestjs/common';
import {
  ReservationAction,
  ReservationEvent,
  ReservationStatus,
} from '../../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

/**
 * View type for the admin history endpoint.
 * A subset of ReservationEvent — only the fields rendered in the history table.
 */
export interface ReservationEventView {
  id: string;
  action: ReservationAction;
  createdAt: Date;
  userEmail: string;
  concertName: string;
}

/**
 * Response type for GET /admin/stats (drives the dashboard cards).
 */
export interface AdminStats {
  totalSeats: number;
  reserveCount: number;
  cancelCount: number;
}

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Returns the full audit event log ordered newest-first.
   *
   * Each row is immutable and denormalized — userEmail and concertName were
   * captured at write time so the history survives user/concert mutations.
   * A single concert may appear as both a RESERVE and a CANCEL row.
   */
  async getReservationHistory(): Promise<ReservationEventView[]> {
    const events: ReservationEvent[] = await this.prisma.reservationEvent.findMany({
      orderBy: { createdAt: 'desc' },
    });

    return events.map((e) => ({
      id: e.id,
      action: e.action,
      createdAt: e.createdAt,
      userEmail: e.userEmail,
      concertName: e.concertName,
    }));
  }

  /**
   * Returns aggregate statistics for the admin dashboard cards.
   *
   * totalSeats: SUM of concert.totalSeats across all concerts (capacity).
   * reserveCount: current ACTIVE reservations only — a cancelled reservation
   *   does NOT count (reflects real reserved users right now).
   * cancelCount: total CANCEL events ever written (cumulative — counts every
   *   cancel action over time, regardless of later re-reservation).
   */
  async getStats(): Promise<AdminStats> {
    const [seatAggregate, reserveCount, cancelCount] = await Promise.all([
      this.prisma.concert.aggregate({ _sum: { totalSeats: true } }),
      this.prisma.reservation.count({ where: { status: ReservationStatus.ACTIVE } }),
      this.prisma.reservationEvent.count({ where: { action: ReservationAction.CANCEL } }),
    ]);

    return {
      totalSeats: seatAggregate._sum.totalSeats ?? 0,
      reserveCount,
      cancelCount,
    };
  }
}
