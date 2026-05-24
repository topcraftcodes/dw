import { Module } from '@nestjs/common';
import { ConcertsController } from './concerts.controller.js';
import { ConcertsService } from './concerts.service.js';

@Module({
  controllers: [ConcertsController],
  providers: [ConcertsService],
  exports: [ConcertsService],
})
export class ConcertsModule {}
