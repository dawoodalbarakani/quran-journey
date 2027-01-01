import { BadRequestException, Injectable } from '@nestjs/common';
import Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';
type SyncOperation = { operationId: string; type: string; payload: Record<string, unknown> };
const text = (v: unknown, f: string): string => { if (typeof v !== 'string' || !v.trim() || v.length > 128) throw new BadRequestException(`${f} is invalid.`); return v.trim(); };
const integer = (v: unknown, min: number, max: number, f: string): number => { if (!Number.isInteger(v) || (v as number) < min || (v as number) > max) throw new BadRequestException(`${f} is invalid.`); return v as number; };
@Injectable()
export class ReadingSyncService {
 constructor(private readonly client: Database.Database) {}
 applyBatch(profileInput: string, input: unknown) {
  const profile = text(profileInput, 'profileId');
  if (!Array.isArray(input) || input.length < 1 || input.length > 100) throw new BadRequestException('operations must contain between 1 and 100 items.');
  const applied: string[] = [], duplicates: string[] = [], rejected: Array<{operationId:string;message:string}> = [];
  this.client.transaction(() => {
   for (const op of input as SyncOperation[]) {
    try {
     const opId = text(op?.operationId, 'operationId'), type = text(op?.type, 'type'), p = op?.payload;
     if (!p || typeof p !== 'object' || Array.isArray(p)) throw new BadRequestException('payload is invalid.');
     if (this.client.prepare('SELECT 1 FROM sync_operations WHERE profile_id=? AND operation_id=?').get(profile, opId)) { duplicates.push(opId); continue; }
     if (type === 'bookmark.upsert') {
      this.client.prepare('INSERT INTO reading_bookmarks(id,profile_id,edition_id,surah,ayah,created_at) VALUES(?,?,?,?,?,?) ON CONFLICT(profile_id,edition_id,surah,ayah) DO NOTHING')
       .run(text(p.id,'bookmark.id'),profile,text(p.editionId,'bookmark.editionId'),integer(p.surah,1,114,'bookmark.surah'),integer(p.ayah,1,286,'bookmark.ayah'),text(p.createdAt,'bookmark.createdAt'));
     } else if (type === 'bookmark.remove') {
      this.client.prepare('DELETE FROM reading_bookmarks WHERE profile_id=? AND edition_id=? AND surah=? AND ayah=?').run(profile,text(p.editionId,'bookmark.editionId'),integer(p.surah,1,114,'bookmark.surah'),integer(p.ayah,1,286,'bookmark.ayah'));
     } else if (type === 'progress.save') {
      const surah = p.surah == null ? null : integer(p.surah,1,114,'progress.surah'), ayah = p.ayah == null ? null : integer(p.ayah,1,286,'progress.ayah');
      if ((surah === null) !== (ayah === null)) throw new BadRequestException('surah and ayah must be provided together.');
      this.client.prepare(`INSERT INTO reading_progress(profile_id,edition_id,page_number,surah,ayah,updated_at) VALUES(?,?,?,?,?,?)
       ON CONFLICT(profile_id,edition_id) DO UPDATE SET page_number=excluded.page_number,surah=excluded.surah,ayah=excluded.ayah,updated_at=excluded.updated_at WHERE excluded.updated_at >= reading_progress.updated_at`)
       .run(profile,text(p.editionId,'progress.editionId'),integer(p.pageNumber,1,604,'progress.pageNumber'),surah,ayah,text(p.updatedAt,'progress.updatedAt'));
     } else if (type === 'goals.save') {
      const pages = integer(p.targetPages,1,604,'goals.targetPages'), minutes = integer(p.targetMinutes,1,1440,'goals.targetMinutes'), updatedAt = text(p.updatedAt,'goals.updatedAt');
      this.client.prepare(`INSERT INTO reading_goals(profile_id,target_pages,target_minutes,updated_at) VALUES(?,?,?,?)
       ON CONFLICT(profile_id) DO UPDATE SET target_pages=excluded.target_pages,target_minutes=excluded.target_minutes,updated_at=excluded.updated_at
       WHERE excluded.updated_at >= reading_goals.updated_at`).run(profile,pages,minutes,updatedAt);
     } else if (type === 'session.start') {
      this.client.prepare('INSERT INTO reading_sessions(id,profile_id,edition_id,started_at,start_page,end_page) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING')
       .run(text(p.id,'session.id'),profile,text(p.editionId,'session.editionId'),text(p.startedAt,'session.startedAt'),integer(p.startPage,1,604,'session.startPage'),integer(p.startPage,1,604,'session.startPage'));
     } else if (type === 'session.page') {
      const id = text(p.sessionId,'session.id'), page = integer(p.pageNumber,1,604,'session.pageNumber');
      if (!this.client.prepare('SELECT 1 FROM reading_sessions WHERE id=? AND profile_id=?').get(id,profile)) throw new BadRequestException('Session does not exist for this profile.');
      this.client.prepare('INSERT INTO reading_session_pages(session_id,page_number,visited_at) VALUES(?,?,?) ON CONFLICT(session_id,page_number) DO UPDATE SET visited_at=excluded.visited_at').run(id,page,text(p.visitedAt,'session.visitedAt'));
      this.client.prepare('UPDATE reading_sessions SET end_page=? WHERE id=? AND profile_id=?').run(page,id,profile);
     } else if (type === 'session.finish') {
      this.client.prepare('UPDATE reading_sessions SET ended_at=? WHERE id=? AND profile_id=? AND ended_at IS NULL').run(text(p.endedAt,'session.endedAt'),text(p.sessionId,'session.id'),profile);
     } else throw new BadRequestException('Unsupported sync operation type.');
     const appliedAt = new Date().toISOString();
     this.client.prepare('INSERT INTO sync_operations(id,profile_id,operation_id,operation_type,applied_at) VALUES(?,?,?,?,?)').run(randomUUID(),profile,opId,type,appliedAt);
     this.client.prepare('INSERT INTO reading_sync_changes(profile_id,operation_id,operation_type,payload_json,created_at) VALUES(?,?,?,?,?)')
      .run(profile,opId,type,JSON.stringify(p),appliedAt);
     applied.push(opId);
    } catch (error) {
     if (error instanceof BadRequestException) { rejected.push({operationId:typeof op?.operationId === 'string' ? op.operationId : 'unknown',message:error.message}); continue; }
     throw error;
    }
   }
  })();
  return {applied,duplicates,rejected};
 }

 getChanges(profileInput: string, afterInput: number, limitInput = 50) {
  const profile = text(profileInput, 'profileId');
  if (!Number.isSafeInteger(afterInput) || afterInput < 0) throw new BadRequestException('after must be a non-negative safe integer.');
  if (!Number.isInteger(limitInput) || limitInput < 1 || limitInput > 100) throw new BadRequestException('limit must be between 1 and 100.');
  const rows = this.client.prepare(`SELECT cursor, operation_id AS operationId, operation_type AS type,
    payload_json AS payloadJson, created_at AS createdAt FROM reading_sync_changes
    WHERE profile_id=? AND cursor>? ORDER BY cursor ASC LIMIT ?`).all(profile,afterInput,limitInput) as Array<{
      cursor:number; operationId:string; type:string; payloadJson:string; createdAt:string;
    }>;
  return {
   changes: rows.map(row => ({cursor:row.cursor,operationId:row.operationId,type:row.type,payload:JSON.parse(row.payloadJson) as Record<string,unknown>,createdAt:row.createdAt})),
   nextCursor: rows.length ? rows[rows.length - 1].cursor : afterInput,
  };
 }
}