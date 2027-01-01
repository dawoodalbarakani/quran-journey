import { Body, Controller, Get, Headers, Param, Post, Query } from '@nestjs/common';
import { ReadingSessionsService } from './reading-sessions.service';

const numberQuery = (value: string | undefined, fallback: number) => value === undefined ? fallback : Number(value);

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
  @Get('daily') daily(
    @Headers('x-profile-id') profileId = 'default',
    @Query('date') date?: string,
    @Query('timezoneOffsetMinutes') offset?: string,
  ) { return this.sessions.daily(profileId, date, numberQuery(offset, 0)); }
  @Get('history') history(
    @Headers('x-profile-id') profileId = 'default',
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('timezoneOffsetMinutes') offset?: string,
    @Query('limit') limit?: string,
  ) {
    return this.sessions.history(profileId, from ?? '', to ?? '', numberQuery(offset, 0), numberQuery(limit, 50));
  }
  @Get('summary') summary(
    @Headers('x-profile-id') profileId = 'default',
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('timezoneOffsetMinutes') offset?: string,
  ) {
    return this.sessions.summary(profileId, from ?? '', to ?? '', numberQuery(offset, 0));
  }
  @Get(':id') detail(@Headers('x-profile-id') profileId = 'default', @Param('id') id: string) {
    return this.sessions.getById(id, profileId);
  }
}
