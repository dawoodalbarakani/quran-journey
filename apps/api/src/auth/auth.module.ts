import { Module } from '@nestjs/common';
import { DATABASE } from '../database/database.module';
import type { DatabaseHandle } from '../database/database.provider';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

@Module({
  controllers: [AuthController],
  providers: [{ provide: AuthService, inject: [DATABASE], useFactory: (database: DatabaseHandle) => new AuthService(database.client) }],
  exports: [AuthService],
})
export class AuthModule {}
