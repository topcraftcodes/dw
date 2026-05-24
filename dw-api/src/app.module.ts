import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { AuthModule } from './auth/auth.module.js';
import { ConcertsModule } from './concerts/concerts.module.js';
import { ReservationsModule } from './reservations/reservations.module.js';
import { AdminModule } from './admin/admin.module.js';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard.js';
import { RolesGuard } from './auth/guards/roles.guard.js';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    ConcertsModule,
    ReservationsModule,
    AdminModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // JwtAuthGuard applied globally — @Public() opts routes out.
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    // RolesGuard runs after JwtAuthGuard; @Roles('ADMIN') restricts further.
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
