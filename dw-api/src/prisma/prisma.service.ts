import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client.js';

/**
 * PrismaService wraps PrismaClient with the @prisma/adapter-pg driver adapter.
 *
 * WHY adapter-pg and NOT zero-arg PrismaClient?
 *   Prisma 7 generates a pure-ESM client at `generated/prisma`. It requires an
 *   explicit driver adapter — calling `new PrismaClient()` with no adapter
 *   throws at runtime. We use PrismaPg over a pg.Pool so the same connection
 *   pool is reused across all requests, avoiding one new TCP connection per
 *   Prisma operation.
 *
 * The Pool is created here (not imported from elsewhere) so its lifecycle
 * matches the NestJS module lifecycle: created on init, drained on destroy.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly pool: Pool;

  constructor() {
    const pool = new Pool({ connectionString: process.env['DATABASE_URL'] });
    const adapter = new PrismaPg(pool);
    super({ adapter } as ConstructorParameters<typeof PrismaClient>[0]);
    this.pool = pool;
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
    await this.pool.end();
  }
}
