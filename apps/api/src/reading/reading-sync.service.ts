import { BadRequestException, Injectable } from '@nestjs/common';
import Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';

type SyncOperation =
  | { operationId: string; type: 'bookmark.upsert'; payload: { id: string; editionId: string; surah: number; ayah: number; createdAt: string } }
  | { operationId: string; type: 'bookmark.remove'; payload: { id: string } }
  | { operationId: string; type: 'progress.save'; payload: { editionId: string; pageNumber: number; surah?: number | null; ayah?: number | null; updatedAt: string } };

const text = (value: unknown, field: string): string => {
  if (typeof value !== 'string' || !value.trim() || value.length > 128) throw new BadRequestException(`${field} is invalid.`);
  return value.trim();
};
const integer = (value: unknown, min: number, max: number, field: string): number => {
  if (!Number.isInteger(value) || (value as number) < min || (value as number) > max) throw new BadRequestException(`${field} is invalid.`);
  return value as number;
};

@Injectable()
export class ReadingSyncService {
  constructor(private readonly client: Database.Database) {}

  applyBatch(profileInput: string, operationsInput: unknown) {
    const profileId = text(profileInput, 'profileId');
    if (!Array.isArray(operationsInput) || operationsInput.length < 1 || operationsInput.length > 100) {
      throw new BadRequestException('operations must contain between 1 and 100 items.');
    }
    const operations = operationsInput as SyncOperation[];
    const applied: string[] = [];
    const duplicates: string[] = [];
    const rejected: Array<{ operationId: string; message: string }> = [];
    const run = this.client.transaction(() => {
      for (const operation of operations) {
        try {
          const operationId = text(operation?.operationId, 'operationId');
          const type = operation?.type;
          const payload = operation?.payload;
          if (this.client.prepare('SELECT 1 FROM sync_operations WHERE profile_id=? AND operation_id=?').get(profileId, operationId)) {
            duplicates.push(operationId);
            continue;
          }
          if (type === 'bookmark.upsert') {
            const id = text(payload?.id, 'bookmark.id');
            const editionId = text(payload?.editionId, 'bookmark.editionId');
            const surah = integer(payload?.surah, 1, 114, 'bookmark.surah');
            const ayah = integer(payload?.ayah, 1, 286, 'bookmark.ayah');
            const createdAt = text(payload?.createdAt, 'bookmark.createdAt');
            this.client.prepare(`INSERT INTO reading_bookmarks(id,profile_id,edition_id,surah,ayah,created_at)
              VALUES(?,?,?,?,?,?) ON CONFLICT(profile_id,edition_id,surah,ayah) DO NOTHING`)
              .run(id, profileId, editionId, surah, ayah, createdAt);
          } else if (type === 'bookmark.remove') {
            this.client.prepare('DELETE FROM reading_bookmarks WHERE profile_id=? AND id=?').run(profileId, text(payload?.id, 'bookmark.id'));
          } else if (type === 'progress.save') {
            const editionId = text(payload?.editionId, 'progress.editionId');
            const pageNumber = integer(payload?.pageNumber, 1, 604, 'progress.pageNumber');
            const surah = payload?.surah == null ? null : integer(payload.surah, 1, 114, 'progress.surah');
            const ayah = payload?.ayah == null ? null : integer(payload.ayah, 1, 286, 'progress.ayah');
            if ((surah === null) !== (ayah === null)) throw new BadRequestException('surah and ayah must be provided together.');
            const updatedAt = text(payload?.updatedAt, 'progress.updatedAt');
            this.client.prepare(`INSERT INTO reading_progress(profile_id,edition_id,page_number,surah,ayah,updated_at)
              VALUES(?,?,?,?,?,?) ON CONFLICT(profile_id,edition_id) DO UPDATE SET
              page_number=excluded.page_number,surah=excluded.surah,ayah=excluded.ayah,updated_at=excluded.updated_at
              WHERE excluded.updated_at >= reading_progress.updated_at`)
              .run(profileId, editionId, pageNumber, surah, ayah, updatedAt);
          } else {
            throw new BadRequestException('Unsupported sync operation type.');
          }
          this.client.prepare('INSERT INTO sync_operations(id,profile_id,operation_id,operation_type,applied_at) VALUES(?,?,?,?,?)')
            .run(randomUUID(), profileId, operationId, type, new Date().toISOString());
          applied.push(operationId);
        } catch (error) {
          if (error instanceof BadRequestException) {
            const id = typeof operation?.operationId === 'string' ? operation.operationId : 'unknown';
            rejected.push({ operationId: id, message: error.message });
            continue;
          }
          throw error;
        }
      }
    });
    run();
    return { applied, duplicates, rejected };
  }
}
