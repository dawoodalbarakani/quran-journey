import { Module } from '@nestjs/common';
import { DATABASE } from '../database/database.module';
import type { DatabaseHandle } from '../database/database.provider';
import { ReadingController } from './reading.controller';
import { ReadingService } from './reading.service';
import { ReadingSessionsController } from './reading-sessions.controller';
import { ReadingSessionsService } from './reading-sessions.service';

@Module({
  controllers: [ReadingController, ReadingSessionsController],
  providers: [
    { provide: ReadingService, inject: [DATABASE], useFactory: (database: DatabaseHandle) => new ReadingService(database.client) },
    { provide: ReadingSessionsService, inject: [DATABASE], useFactory: (database: DatabaseHandle) => new ReadingSessionsService(database.client) },
  ],
  exports: [ReadingService, ReadingSessionsService],
})
export class ReadingModule {}
