import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { ReservationsService } from './reservations.service.js';
import { CreateReservationDto } from './dto/create-reservation.dto.js';
import type { JwtPayload } from '../auth/strategies/jwt.strategy.js';

/**
 * ReservationsController
 *
 * All routes require a valid JWT (global JwtAuthGuard).
 * userId is always sourced from req.user.sub — NEVER the request body.
 *
 * IMPORTANT: GET /reservations/me is declared BEFORE GET /reservations/:id
 * so NestJS does not route the literal string "me" as an :id param.
 */
@Controller('reservations')
export class ReservationsController {
  constructor(private readonly reservationsService: ReservationsService) {}

  /**
   * GET /reservations/me — any authenticated user.
   * Returns the caller's reservations (ACTIVE + CANCELLED) with concert snapshot.
   * Declared before :id route to avoid routing ambiguity.
   */
  @Get('me')
  findMine(@Req() req: Request) {
    const user = req.user as JwtPayload;
    return this.reservationsService.findMyReservations(user.sub);
  }

  /**
   * POST /reservations — any authenticated user.
   * Atomic reserve: conditional seat decrement + reservation upsert + audit event
   * all in one $transaction. Returns 201 with the reservation record.
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body() dto: CreateReservationDto, @Req() req: Request) {
    const user = req.user as JwtPayload;
    return this.reservationsService.create(user.sub, user.email, dto);
  }

  /**
   * PATCH /reservations/:id/cancel — any authenticated user.
   * Owner-only cancel. Returns the updated reservation.
   * 403 if caller does not own it; 404 if not found; 409 if already cancelled.
   */
  @Patch(':id/cancel')
  cancel(@Param('id') id: string, @Req() req: Request) {
    const user = req.user as JwtPayload;
    return this.reservationsService.cancel(user.sub, user.email, id);
  }
}
