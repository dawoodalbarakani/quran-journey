import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AuthGuard, type AuthenticatedRequest } from '../auth/auth.guard';
import { ReadingSyncService } from './reading-sync.service';

@Controller('reading/sync')
@UseGuards(AuthGuard)
export class ReadingSyncController {
  constructor(private readonly sync: ReadingSyncService) {}
  @Post('batch')
  applyBatch(@Req() request: AuthenticatedRequest, @Body() body: { operations: unknown[] }) {
    return this.sync.applyBatch(request.user.sub, body?.operations);
  }

  @Get('changes')
  getChanges(
    @Req() request: AuthenticatedRequest,
    @Query('after') after = '0',
    @Query('limit') limit = '50',
  ) {
    return this.sync.getChanges(request.user.sub, Number(after), Number(limit));
  }
}
