import { Body, Controller, Delete, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard, type AuthenticatedRequest } from './auth.guard';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}
  @Post('register') register(@Body() body: {email:string;password:string;displayName?:string;deviceId?:string;deviceName?:string;platform?:string}) {
    return this.auth.register(body);
  }
  @Post('login') login(@Body() body: {email:string;password:string;deviceId?:string;deviceName?:string;platform?:string}) {
    return this.auth.login(body);
  }
  @Post('refresh') refresh(@Body() body: {refreshToken:string}) { return this.auth.refresh(body?.refreshToken); }
  @Post('logout') logout(@Body() body: {refreshToken:string}) { return this.auth.logout(body?.refreshToken); }

  @UseGuards(AuthGuard)
  @Get('me') me(@Req() request: AuthenticatedRequest) {
    return { id: request.user.sub, email: request.user.email, deviceId: request.user.deviceId };
  }

  @UseGuards(AuthGuard)
  @Get('devices') devices(@Req() request: AuthenticatedRequest) {
    return this.auth.listDevices(request.user.sub, request.user.deviceId);
  }

  @UseGuards(AuthGuard)
  @Delete('devices/:id') revokeDevice(@Req() request: AuthenticatedRequest, @Param('id') id: string) {
    return this.auth.revokeDevice(request.user.sub, id);
  }
}
