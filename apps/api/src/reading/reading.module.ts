import { Module } from '@nestjs/common';
import { DATABASE } from '../database/database.module';
import type { DatabaseHandle } from '../database/database.provider';
import { ReadingController } from './reading.controller';
import { ReadingService } from './reading.service';

@Module({
  controllers: [ReadingController],
  providers: [{
    provide: ReadingService,
    inject: [DATABASE],
    useFactory: (database: DatabaseHandle) => new ReadingService(database.client),
  }],
  exports: [ReadingService],
})
export class ReadingModule {}
