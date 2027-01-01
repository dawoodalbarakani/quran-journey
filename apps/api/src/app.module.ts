import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { DatabaseModule } from './database/database.module';
import { HealthController } from './health.controller';
import { QuranEngineController } from './quran-engine.controller';
import { ReadingModule } from './reading/reading.module';

@Module({
  imports: [DatabaseModule, AuthModule, ReadingModule],
  controllers: [HealthController, QuranEngineController],
})
export class AppModule {}
