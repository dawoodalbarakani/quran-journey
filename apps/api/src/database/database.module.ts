import { Global, Module } from '@nestjs/common';
import { createDatabase } from './database.provider';

export const DATABASE = Symbol('DATABASE');

@Global()
@Module({
  providers: [
    {
      provide: DATABASE,
      useFactory: () => createDatabase(),
    },
  ],
  exports: [DATABASE],
})
export class DatabaseModule {}
