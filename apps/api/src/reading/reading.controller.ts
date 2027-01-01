import {
  Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, Req, UseGuards,
} from '@nestjs/common';
import { AuthGuard, type AuthenticatedRequest } from '../auth/auth.guard';
import { ReadingService } from './reading.service';
import type { AddBookmarkInput, SaveProgressInput } from './reading.types';

@Controller('reading')
@UseGuards(AuthGuard)
export class ReadingController {
  constructor(private readonly reading: ReadingService) {}

  @Get('bookmarks')
  listBookmarks(@Req() request: AuthenticatedRequest) {
    return this.reading.listBookmarks(request.user.sub);
  }

  @Post('bookmarks')
  createBookmark(
    @Req() request: AuthenticatedRequest,
    @Body() body: Omit<AddBookmarkInput, 'profileId'>,
  ) {
    return this.reading.addBookmark({ ...body, profileId: request.user.sub });
  }

  @Delete('bookmarks/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeBookmark(@Req() request: AuthenticatedRequest, @Param('id') id: string): void {
    this.reading.removeBookmark(request.user.sub, id);
  }

  @Get('progress/:editionId')
  getProgress(
    @Req() request: AuthenticatedRequest,
    @Param('editionId') editionId: string,
  ) {
    return this.reading.getProgress(request.user.sub, editionId);
  }

  @Put('progress/:editionId')
  saveProgress(
    @Req() request: AuthenticatedRequest,
    @Param('editionId') editionId: string,
    @Body() body: Omit<SaveProgressInput, 'profileId' | 'editionId'>,
  ) {
    return this.reading.saveProgress({ ...body, profileId: request.user.sub, editionId });
  }
}
