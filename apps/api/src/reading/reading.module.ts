import { Module } from '@nestjs/common';
import { DATABASE } from '../database/database.module';
import type { DatabaseHandle } from '../database/database.provider';
import { ReadingController } from './reading.controller';
import { ReadingService } from './reading.service';
import { ReadingSessionsController } from './reading-sessions.controller';
import { ReadingSessionsService } from './reading-sessions.service';
import { ReadingGoalsController } from './reading-goals.controller';
import { ReadingGoalsService } from './reading-goals.service';

@Module({
  controllers: [ReadingController, ReadingSessionsController, ReadingGoalsController],
  providers: [
    { provide: ReadingService, inject: [DATABASE], useFactory: (database: DatabaseHandle) => new ReadingService(database.client) },
    { provide: ReadingSessionsService, inject: [DATABASE], useFactory: (database: DatabaseHandle) => new ReadingSessionsService(database.client) },
    { provide: ReadingGoalsService, inject: [DATABASE], useFactory: (database: DatabaseHandle) => new ReadingGoalsService(database.client) },
  ],
  exports: [ReadingService, ReadingSessionsService, ReadingGoalsService],
})
export class ReadingModule {}
