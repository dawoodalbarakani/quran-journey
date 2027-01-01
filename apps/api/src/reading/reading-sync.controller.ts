import { Body, Controller, Get, Headers, Post, Query } from '@nestjs/common';
import { ReadingSyncService } from './reading-sync.service';

@Controller('reading/sync')
export class ReadingSyncController {
  constructor(private readonly sync: ReadingSyncService) {}
  @Post('batch')
  applyBatch(@Headers('x-profile-id') profileId = 'default', @Body() body: { operations: unknown[] }) {
    return this.sync.applyBatch(profileId, body?.operations);
  }

  @Get('changes')
  getChanges(
    @Headers('x-profile-id') profileId = 'default',
    @Query('after') after = '0',
    @Query('limit') limit = '50',
  ) {
    return this.sync.getChanges(profileId, Number(after), Number(limit));
  }
}
