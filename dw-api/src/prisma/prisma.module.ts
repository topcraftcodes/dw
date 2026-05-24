import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';

/**
 * PrismaModule is marked @Global so PrismaService is available in every other
 * module without needing to be re-imported. Import PrismaModule once in
 * AppModule and every feature module gets injection for free.
 */
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
