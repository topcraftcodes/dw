import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client.js';
import { buildDatabaseUrl, getDbConfig } from '../config/database.js';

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
 * WHY discrete Pool fields instead of a connectionString?
 *   pg.Pool accepts { host, port, user, password, database } natively.
 *   Passing discrete fields avoids URL-parsing round-trips and encoding
 *   edge-cases (passwords with special characters must be percent-encoded in
 *   a URL but not in discrete fields). If DATABASE_URL is set as an override,
 *   we fall back to passing the full connection string.
 *
 * The Pool is created here (not imported from elsewhere) so its lifecycle
 * matches the NestJS module lifecycle: created on init, drained on destroy.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly pool: Pool;

  constructor() {
    // Use discrete pg Pool fields when DB_* vars are the source of truth.
    // Fall back to a connectionString when DATABASE_URL is explicitly set
    // (override path) so both configurations work without branching logic
    // in every caller.
    let pool: Pool;
    if (process.env['DATABASE_URL']) {
      // Explicit override — parse was already done by whoever set DATABASE_URL.
      pool = new Pool({ connectionString: buildDatabaseUrl() });
    } else {
      const { host, port, user, password, database } = getDbConfig();
      // schema is not a pg.Pool option; Prisma handles it via the datasource config.
      pool = new Pool({ host, port, user, password, database });
    }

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
