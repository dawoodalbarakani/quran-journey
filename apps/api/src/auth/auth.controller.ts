import { Body, Controller, Get, Headers, Post, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}
  @Post('register') register(@Body() body: {email:string;password:string;displayName?:string}) { return this.auth.register(body); }
  @Post('login') login(@Body() body: {email:string;password:string}) { return this.auth.login(body); }
  @Post('refresh') refresh(@Body() body: {refreshToken:string}) { return this.auth.refresh(body?.refreshToken); }
  @Post('logout') logout(@Body() body: {refreshToken:string}) { return this.auth.logout(body?.refreshToken); }
  @Get('me') me(@Headers('authorization') authorization?: string) {
    const match = authorization?.match(/^Bearer\s+(.+)$/i);
    if (!match) throw new UnauthorizedException('Bearer access token is required.');
    return this.auth.verifyAccessToken(match[1]);
  }
}
