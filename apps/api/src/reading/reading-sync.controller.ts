import { Body, Controller, Headers, Post } from '@nestjs/common';
import { ReadingSyncService } from './reading-sync.service';

@Controller('reading/sync')
export class ReadingSyncController {
  constructor(private readonly sync: ReadingSyncService) {}
  @Post('batch')
  applyBatch(@Headers('x-profile-id') profileId = 'default', @Body() body: { operations: unknown[] }) {
    return this.sync.applyBatch(profileId, body?.operations);
  }
}
