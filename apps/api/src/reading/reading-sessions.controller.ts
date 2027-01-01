import { Body, Controller, Get, Headers, Param, Post, Query } from '@nestjs/common';
import { ReadingSessionsService } from './reading-sessions.service';

@Controller('reading/sessions')
export class ReadingSessionsController {
  constructor(private readonly sessions: ReadingSessionsService) {}
  @Post() start(@Headers('x-profile-id') profileId = 'default', @Body() body: { editionId: string; pageNumber: number }) {
    return this.sessions.start(profileId, body.editionId, body.pageNumber);
  }
  @Post(':id/pages') visit(@Headers('x-profile-id') profileId = 'default', @Param('id') id: string, @Body() body: { pageNumber: number }) {
    return this.sessions.visit(id, body.pageNumber, profileId);
  }
  @Post(':id/finish') finish(@Headers('x-profile-id') profileId = 'default', @Param('id') id: string) { return this.sessions.finish(id, profileId); }
  @Get('daily') daily(@Headers('x-profile-id') profileId = 'default', @Query('date') date?: string) {
    return this.sessions.daily(profileId, date);
  }
}
