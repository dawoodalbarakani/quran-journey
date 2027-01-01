import {
  Body, Controller, Delete, Get, Headers, HttpCode, HttpStatus, Param, Post, Put,
} from '@nestjs/common';
import { ReadingService } from './reading.service';
import type { AddBookmarkInput, SaveProgressInput } from './reading.types';

@Controller('reading')
export class ReadingController {
  constructor(private readonly reading: ReadingService) {}

  @Get('bookmarks')
  listBookmarks(@Headers('x-profile-id') profileId = 'default') {
    return this.reading.listBookmarks(profileId);
  }

  @Post('bookmarks')
  createBookmark(
    @Headers('x-profile-id') profileId = 'default',
    @Body() body: Omit<AddBookmarkInput, 'profileId'>,
  ) {
    return this.reading.addBookmark({ ...body, profileId });
  }

  @Delete('bookmarks/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeBookmark(@Headers('x-profile-id') profileId = 'default', @Param('id') id: string): void {
    this.reading.removeBookmark(profileId, id);
  }

  @Get('progress/:editionId')
  getProgress(
    @Headers('x-profile-id') profileId = 'default',
    @Param('editionId') editionId: string,
  ) {
    return this.reading.getProgress(profileId, editionId);
  }

  @Put('progress/:editionId')
  saveProgress(
    @Headers('x-profile-id') profileId = 'default',
    @Param('editionId') editionId: string,
    @Body() body: Omit<SaveProgressInput, 'profileId' | 'editionId'>,
  ) {
    return this.reading.saveProgress({ ...body, profileId, editionId });
  }
}
