import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import { ConcertsService } from './concerts.service.js';
import { CreateConcertDto } from './dto/create-concert.dto.js';
import { Roles } from '../auth/decorators/roles.decorator.js';

/**
 * ConcertsController
 *
 * All routes are JWT-guarded (global JwtAuthGuard + RolesGuard).
 * - POST/DELETE: restricted to ADMIN via @Roles('ADMIN').
 * - GET routes: open to any authenticated user (no @Roles — RolesGuard passes through).
 */
@Controller('concerts')
export class ConcertsController {
  constructor(private readonly concertsService: ConcertsService) {}

  /**
   * POST /concerts — ADMIN only.
   * Creates a concert; sets availableSeats = totalSeats atomically on the service layer.
   * Returns 201 with the created record.
   */
  @Roles('ADMIN')
  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body() dto: CreateConcertDto) {
    return this.concertsService.create(dto);
  }

  /**
   * GET /concerts — any authenticated user.
   * Returns all concerts including sold-out. availableSeats is the stored counter.
   */
  @Get()
  findAll() {
    return this.concertsService.findAll();
  }

  /**
   * GET /concerts/:id — any authenticated user.
   * Returns 404 if the concert does not exist.
   */
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.concertsService.findOne(id);
  }

  /**
   * DELETE /concerts/:id — ADMIN only.
   * Returns 204 No Content; 404 if not found.
   */
  @Roles('ADMIN')
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id') id: string) {
    return this.concertsService.remove(id);
  }
}
