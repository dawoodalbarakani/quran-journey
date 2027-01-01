import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  @Get()
  getHealth(): { status: 'ok'; service: 'quran-journey-api' } {
    return { status: 'ok', service: 'quran-journey-api' };
  }
}
