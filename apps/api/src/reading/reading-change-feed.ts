import Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';

export type ReadingChangeType = 'bookmark.upsert' | 'bookmark.remove' | 'progress.save' | 'goals.save' | 'session.start' | 'session.page' | 'session.finish';

/** Publish a mutation to the profile-scoped feed in the caller's SQLite transaction. */
export function publishReadingChange(
  client: Database.Database,
  profileId: string,
  type: ReadingChangeType,
  payload: Record<string, unknown>,
): void {
  client.prepare(`INSERT INTO reading_sync_changes(profile_id,operation_id,operation_type,payload_json,created_at)
    VALUES(?,?,?,?,?)`).run(profileId, randomUUID(), type, JSON.stringify(payload), new Date().toISOString());
}
