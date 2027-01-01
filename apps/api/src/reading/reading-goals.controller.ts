import { Body, Controller, Get, Headers, Put } from '@nestjs/common';
import { ReadingGoalsService } from './reading-goals.service';

@Controller('reading/goals')
export class ReadingGoalsController {
  constructor(private readonly goals: ReadingGoalsService) {}
  @Get() get(@Headers('x-profile-id') profileId = 'default') { return this.goals.get(profileId); }
  @Put() save(@Headers('x-profile-id') profileId = 'default', @Body() body: { targetPages: number; targetMinutes: number }) {
    return this.goals.save(profileId, body);
  }
}
