import { Module } from '@nestjs/common';
import { DatabaseModule } from './database/database.module';
import { HealthController } from './health.controller';
import { QuranEngineController } from './quran-engine.controller';

@Module({
  imports: [DatabaseModule],
  controllers: [HealthController, QuranEngineController],
})
export class AppModule {}
