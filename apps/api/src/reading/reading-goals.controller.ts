import { Body, Controller, Get, Put, Req, UseGuards } from '@nestjs/common';
import { AuthGuard, type AuthenticatedRequest } from '../auth/auth.guard';
import { ReadingGoalsService } from './reading-goals.service';

@Controller('reading/goals')
@UseGuards(AuthGuard)
export class ReadingGoalsController {
  constructor(private readonly goals: ReadingGoalsService) {}
  @Get() get(@Req() request: AuthenticatedRequest) { return this.goals.get(request.user.sub); }
  @Put() save(@Req() request: AuthenticatedRequest, @Body() body: { targetPages: number; targetMinutes: number }) {
    return this.goals.save(request.user.sub, body);
  }
}
