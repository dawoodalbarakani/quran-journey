import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DATABASE } from '../database/database.module';
import type { DatabaseHandle } from '../database/database.provider';
import { ReadingController } from './reading.controller';
import { ReadingService } from './reading.service';
import { ReadingSessionsController } from './reading-sessions.controller';
import { ReadingSessionsService } from './reading-sessions.service';
import { ReadingGoalsController } from './reading-goals.controller';
import { ReadingGoalsService } from './reading-goals.service';
import { ReadingSyncController } from './reading-sync.controller';
import { ReadingSyncService } from './reading-sync.service';

@Module({
  imports: [AuthModule],
  controllers: [ReadingController, ReadingSessionsController, ReadingGoalsController, ReadingSyncController],
  providers: [
    { provide: ReadingService, inject: [DATABASE], useFactory: (database: DatabaseHandle) => new ReadingService(database.client) },
    { provide: ReadingSessionsService, inject: [DATABASE], useFactory: (database: DatabaseHandle) => new ReadingSessionsService(database.client) },
    { provide: ReadingGoalsService, inject: [DATABASE], useFactory: (database: DatabaseHandle) => new ReadingGoalsService(database.client) },
    { provide: ReadingSyncService, inject: [DATABASE], useFactory: (database: DatabaseHandle) => new ReadingSyncService(database.client) },
  ],
  exports: [ReadingService, ReadingSessionsService, ReadingGoalsService, ReadingSyncService],
})
export class ReadingModule {}
