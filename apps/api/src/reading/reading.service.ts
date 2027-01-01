import { BadRequestException, Injectable } from '@nestjs/common';
import Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';
import { publishReadingChange } from './reading-change-feed';
import type { AddBookmarkInput, ReadingBookmark, ReadingProgress, SaveProgressInput } from './reading.types';

function requiredText(value: string, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0 || value.length > 128) {
    throw new BadRequestException(`${field} must be a non-empty string up to 128 characters.`);
  }
  return value.trim();
}
function integerInRange(value: number, min: number, max: number, field: string): number {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new BadRequestException(`${field} must be an integer between ${min} and ${max}.`);
  }
  return value;
}

@Injectable()
export class ReadingService {
  constructor(private readonly client: Database.Database) {}

  addBookmark(input: AddBookmarkInput): ReadingBookmark {
    const profileId = requiredText(input.profileId, 'profileId');
    const editionId = requiredText(input.editionId, 'editionId');
    const surah = integerInRange(input.surah, 1, 114, 'surah');
    const ayah = integerInRange(input.ayah, 1, 286, 'ayah');
    const existing = this.client.prepare(`SELECT id, profile_id AS profileId, edition_id AS editionId,
      surah, ayah, created_at AS createdAt FROM reading_bookmarks
      WHERE profile_id=? AND edition_id=? AND surah=? AND ayah=?`)
      .get(profileId, editionId, surah, ayah) as ReadingBookmark | undefined;
    if (existing) return existing;
    const bookmark: ReadingBookmark = {
      id: randomUUID(), profileId, editionId, surah, ayah, createdAt: new Date().toISOString(),
    };
    this.client.transaction(() => {
      this.client.prepare(`INSERT INTO reading_bookmarks(id,profile_id,edition_id,surah,ayah,created_at)
        VALUES(@id,@profileId,@editionId,@surah,@ayah,@createdAt)`).run(bookmark);
      publishReadingChange(this.client, profileId, 'bookmark.upsert', {
        id: bookmark.id, editionId, surah, ayah, createdAt: bookmark.createdAt,
      });
    })();
    return bookmark;
  }

  listBookmarks(profileInput: string): ReadingBookmark[] {
    const profileId = requiredText(profileInput, 'profileId');
    return this.client.prepare(`SELECT id, profile_id AS profileId, edition_id AS editionId,
      surah, ayah, created_at AS createdAt FROM reading_bookmarks WHERE profile_id=?
      ORDER BY created_at DESC,id DESC`).all(profileId) as ReadingBookmark[];
  }

  removeBookmark(profileInput: string, idInput: string): boolean {
    const profileId = requiredText(profileInput, 'profileId');
    const id = requiredText(idInput, 'id');
    return this.client.transaction(() => {
      const bookmark = this.client.prepare(`SELECT edition_id AS editionId,surah,ayah
        FROM reading_bookmarks WHERE profile_id=? AND id=?`)
        .get(profileId, id) as { editionId: string; surah: number; ayah: number } | undefined;
      if (!bookmark) return false;
      this.client.prepare('DELETE FROM reading_bookmarks WHERE profile_id=? AND id=?').run(profileId, id);
      publishReadingChange(this.client, profileId, 'bookmark.remove', bookmark);
      return true;
    })();
  }

  saveProgress(input: SaveProgressInput): ReadingProgress {
    const profileId = requiredText(input.profileId, 'profileId');
    const editionId = requiredText(input.editionId, 'editionId');
    const pageNumber = integerInRange(input.pageNumber, 1, 604, 'pageNumber');
    const surah = input.surah == null ? null : integerInRange(input.surah, 1, 114, 'surah');
    const ayah = input.ayah == null ? null : integerInRange(input.ayah, 1, 286, 'ayah');
    if ((surah === null) !== (ayah === null)) throw new BadRequestException('surah and ayah must be provided together.');
    const progress: ReadingProgress = {
      profileId, editionId, pageNumber, surah, ayah, updatedAt: new Date().toISOString(),
    };
    this.client.transaction(() => {
      this.client.prepare(`INSERT INTO reading_progress(profile_id,edition_id,page_number,surah,ayah,updated_at)
        VALUES(@profileId,@editionId,@pageNumber,@surah,@ayah,@updatedAt)
        ON CONFLICT(profile_id,edition_id) DO UPDATE SET page_number=excluded.page_number,
        surah=excluded.surah,ayah=excluded.ayah,updated_at=excluded.updated_at`).run(progress);
      publishReadingChange(this.client, profileId, 'progress.save', {
        editionId, pageNumber, surah, ayah, updatedAt: progress.updatedAt,
      });
    })();
    return progress;
  }

  getProgress(profileInput: string, editionInput: string): ReadingProgress | null {
    const profileId = requiredText(profileInput, 'profileId');
    const editionId = requiredText(editionInput, 'editionId');
    return (this.client.prepare(`SELECT profile_id AS profileId,edition_id AS editionId,
      page_number AS pageNumber,surah,ayah,updated_at AS updatedAt
      FROM reading_progress WHERE profile_id=? AND edition_id=?`)
      .get(profileId, editionId) as ReadingProgress | undefined) ?? null;
  }
}
