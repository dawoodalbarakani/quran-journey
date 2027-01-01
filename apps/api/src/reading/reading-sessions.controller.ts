import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AuthGuard, type AuthenticatedRequest } from '../auth/auth.guard';
import { ReadingSessionsService } from './reading-sessions.service';

const numberQuery = (value: string | undefined, fallback: number) => value === undefined ? fallback : Number(value);

@Controller('reading/sessions')
@UseGuards(AuthGuard)
export class ReadingSessionsController {
  constructor(private readonly sessions: ReadingSessionsService) {}
  @Post() start(@Req() request: AuthenticatedRequest, @Body() body: { editionId: string; pageNumber: number }) {
    return this.sessions.start(request.user.sub, body.editionId, body.pageNumber);
  }
  @Post(':id/pages') visit(@Req() request: AuthenticatedRequest, @Param('id') id: string, @Body() body: { pageNumber: number }) {
    return this.sessions.visit(id, body.pageNumber, request.user.sub);
  }
  @Post(':id/finish') finish(@Req() request: AuthenticatedRequest, @Param('id') id: string) { return this.sessions.finish(id, request.user.sub); }
  @Get('daily') daily(
    @Req() request: AuthenticatedRequest,
    @Query('date') date?: string,
    @Query('timezoneOffsetMinutes') offset?: string,
  ) { return this.sessions.daily(request.user.sub, date, numberQuery(offset, 0)); }
  @Get('history') history(
    @Req() request: AuthenticatedRequest,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('timezoneOffsetMinutes') offset?: string,
    @Query('limit') limit?: string,
  ) {
    return this.sessions.history(request.user.sub, from ?? '', to ?? '', numberQuery(offset, 0), numberQuery(limit, 50));
  }
  @Get('summary') summary(
    @Req() request: AuthenticatedRequest,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('timezoneOffsetMinutes') offset?: string,
  ) {
    return this.sessions.summary(request.user.sub, from ?? '', to ?? '', numberQuery(offset, 0));
  }
  @Get(':id') detail(@Req() request: AuthenticatedRequest, @Param('id') id: string) {
    return this.sessions.getById(id, request.user.sub);
  }
}
