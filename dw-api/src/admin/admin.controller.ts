import { Controller, Get } from '@nestjs/common';
import { AdminService } from './admin.service.js';
import { Roles } from '../auth/decorators/roles.decorator.js';

/**
 * AdminController — ADMIN-only management endpoints.
 *
 * @Roles('ADMIN') at the class level restricts ALL routes here to ADMIN role.
 * The global RolesGuard (wired via APP_GUARD in AppModule) enforces this.
 */
@Roles('ADMIN')
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  /**
   * GET /admin/reservations — ADMIN only.
   * Returns the full audit event log: all RESERVE and CANCEL events across all
   * users and concerts, ordered newest-first. Denormalized — survives deletion.
   */
  @Get('reservations')
  getReservationHistory() {
    return this.adminService.getReservationHistory();
  }

  /**
   * GET /admin/stats — ADMIN only.
   * Returns aggregate counts for the dashboard cards:
   *   totalSeats: SUM of all concert capacities.
   *   reserveCount: total RESERVE events ever written.
   *   cancelCount: total CANCEL events ever written.
   */
  @Get('stats')
  getStats() {
    return this.adminService.getStats();
  }
}
