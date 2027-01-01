import type { SQLiteDatabase } from 'expo-sqlite';
import { authenticatedFetch, getStoredAuthSession, isReadingSyncEnabled } from '../auth/auth-service';

interface OutboxRow { id: string; operationType: string; payloadJson: string; attempts: number; }
interface SyncResponse { applied: string[]; duplicates: string[]; rejected: Array<{ operationId: string; message: string }>; }
interface RemoteChange {
  cursor: number;
  operationId: string;
  type: string;
  payload: Record<string, unknown>;
  createdAt: string;
}
interface ChangesResponse { changes: RemoteChange[]; nextCursor: number; }
export interface ReadingSyncResult { synced: number; rejected: number; pending: number; pulled: number; cursor: number; }
export interface FailedReadingSyncOperation { id: string; operationType: string; lastError: string | null; attempts: number; createdAt: string; }
export interface ReadingSyncStatus {
  pending: number;
  failed: number;
  cursor: number;
  lastSuccessAt: string | null;
  failedOperations: FailedReadingSyncOperation[];
}

const API_URL = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
export const isReadingSyncConfigured = Boolean(API_URL);

export async function syncPendingReadingChanges(database: SQLiteDatabase): Promise<ReadingSyncResult> {
  if (!API_URL || !(await isReadingSyncEnabled())) {
    return { synced: 0, rejected: 0, pending: await countPending(database), pulled: 0, cursor: await readCursor(database) };
  }
  const session = await getStoredAuthSession();
  if (!session) throw new Error('يلزم تسجيل الدخول قبل مزامنة القراءة.');
  await bindSyncToAccount(database, session.user.id);
  let synced = 0;
  let rejected = 0;
  const rows = await database.getAllAsync<OutboxRow>(`SELECT id, operation_type AS operationType, payload_json AS payloadJson, attempts
    FROM sync_outbox WHERE status='pending' ORDER BY created_at ASC, rowid ASC LIMIT 50`);
  if (rows.length > 0) {
    const operations = rows.map((row) => ({ operationId: row.id, type: row.operationType, payload: JSON.parse(row.payloadJson) as Record<string, unknown> }));
    try {
      const response = await authenticatedFetch('/v1/reading/sync/batch', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ operations }),
      });
      if (!response.ok) throw new Error(`Sync request failed with HTTP ${response.status}.`);
      const result = await response.json() as SyncResponse;
      if (!Array.isArray(result.applied) || !Array.isArray(result.duplicates) || !Array.isArray(result.rejected)) throw new Error('Invalid sync response.');
      const acknowledged = [...result.applied, ...result.duplicates];
      await database.withTransactionAsync(async () => {
        for (const id of acknowledged) await database.runAsync('DELETE FROM sync_outbox WHERE id=?', id);
        for (const item of result.rejected) await database.runAsync(
          "UPDATE sync_outbox SET status='failed',last_error=?,attempts=attempts+1 WHERE id=?",
          item.message.slice(0, 500), item.operationId,
        );
      });
      synced = acknowledged.length;
      rejected = result.rejected.length;
    } catch (error) {
      await database.withTransactionAsync(async () => {
        for (const row of rows) await database.runAsync(
          'UPDATE sync_outbox SET attempts=attempts+1,last_error=? WHERE id=?',
          error instanceof Error ? error.message.slice(0, 500) : 'Network error', row.id,
        );
      });
      throw error;
    }
  }

  let pulled = 0;
  let cursor = await readCursor(database);
  while (true) {
    const response = await authenticatedFetch(`/v1/reading/sync/changes?after=${cursor}&limit=100`);
    if (!response.ok) throw new Error(`Pull sync request failed with HTTP ${response.status}.`);
    const result = await response.json() as ChangesResponse;
    if (!Array.isArray(result.changes) || !Number.isSafeInteger(result.nextCursor) || result.nextCursor < cursor) {
      throw new Error('Invalid reading sync changes response.');
    }
    if (result.changes.length === 0) {
      if (result.nextCursor !== cursor) throw new Error('Sync cursor advanced without changes.');
      break;
    }
    const lastCursor = result.changes[result.changes.length - 1].cursor;
    if (result.nextCursor !== lastCursor || result.changes.some((change, index) =>
      !Number.isSafeInteger(change.cursor) || change.cursor <= cursor
      || (index > 0 && change.cursor <= result.changes[index - 1].cursor)
      || typeof change.operationId !== 'string' || typeof change.type !== 'string'
      || !change.payload || typeof change.payload !== 'object' || Array.isArray(change.payload))) {
      throw new Error('Invalid or unordered reading sync changes.');
    }
    await applyRemoteChanges(database, result.changes, result.nextCursor);
    pulled += result.changes.length;
    cursor = result.nextCursor;
    if (result.changes.length < 100) break;
  }
  const lastSuccessAt = new Date().toISOString();
  await database.runAsync(`INSERT INTO app_metadata(key,value) VALUES('reading_sync_last_success_at',?)
    ON CONFLICT(key) DO UPDATE SET value=excluded.value`, lastSuccessAt);
  return { synced, rejected, pending: await countPending(database), pulled, cursor };
}

async function bindSyncToAccount(database: SQLiteDatabase, accountId: string): Promise<void> {
  await database.withTransactionAsync(async () => {
    const current = await database.getFirstAsync<{ value: string }>(
      "SELECT value FROM app_metadata WHERE key='reading_sync_account_id'",
    );
    if (current && current.value !== accountId) {
      throw new Error('بيانات القراءة المحلية مرتبطة بحساب آخر. أوقف المزامنة لهذا الحساب قبل تبديل الحساب؛ لن تُرفع البيانات إلى الحساب الجديد تلقائياً.');
    }
    if (!current) {
      await database.runAsync(
        "INSERT INTO app_metadata(key,value) VALUES('reading_sync_account_id',?)",
        accountId,
      );
    }
  });
}

async function applyRemoteChanges(database: SQLiteDatabase, changes: RemoteChange[], nextCursor: number): Promise<void> {
  await database.withTransactionAsync(async () => {
    for (const change of changes) {
      const p = change.payload;
      if (change.type === 'bookmark.upsert') {
        await database.runAsync(`INSERT INTO reading_bookmarks(id,profile_id,edition_id,surah,ayah,created_at)
          VALUES(?,?,?,?,?,?) ON CONFLICT(profile_id,edition_id,surah,ayah) DO NOTHING`,
          String(p.id), 'local', String(p.editionId), Number(p.surah), Number(p.ayah), String(p.createdAt));
      } else if (change.type === 'bookmark.remove') {
        await database.runAsync('DELETE FROM reading_bookmarks WHERE profile_id=? AND edition_id=? AND surah=? AND ayah=?',
          'local', String(p.editionId), Number(p.surah), Number(p.ayah));
      } else if (change.type === 'progress.save') {
        await database.runAsync(`INSERT INTO reading_progress(profile_id,edition_id,page_number,surah,ayah,updated_at)
          VALUES(?,?,?,?,?,?) ON CONFLICT(profile_id,edition_id) DO UPDATE SET page_number=excluded.page_number,
          surah=excluded.surah,ayah=excluded.ayah,updated_at=excluded.updated_at
          WHERE excluded.updated_at >= reading_progress.updated_at`,
          'local', String(p.editionId), Number(p.pageNumber), p.surah == null ? null : Number(p.surah),
          p.ayah == null ? null : Number(p.ayah), String(p.updatedAt));
      } else if (change.type === 'goals.save') {
        await database.runAsync(`INSERT INTO reading_goals(profile_id,target_pages,target_minutes,updated_at)
          VALUES(?,?,?,?) ON CONFLICT(profile_id) DO UPDATE SET target_pages=excluded.target_pages,
          target_minutes=excluded.target_minutes,updated_at=excluded.updated_at
          WHERE excluded.updated_at >= reading_goals.updated_at`,
          'local', Number(p.targetPages), Number(p.targetMinutes), String(p.updatedAt));
      } else if (change.type === 'session.start') {
        await database.runAsync(`INSERT OR IGNORE INTO reading_sessions(id,profile_id,edition_id,started_at,ended_at,start_page,end_page)
          VALUES(?,?,?,?,NULL,?,?)`, String(p.id), 'local', String(p.editionId), String(p.startedAt),
          Number(p.startPage), Number(p.startPage));
      } else if (change.type === 'session.page') {
        await database.runAsync(`INSERT INTO reading_session_pages(session_id,page_number,visited_at) VALUES(?,?,?)
          ON CONFLICT(session_id,page_number) DO UPDATE SET visited_at=excluded.visited_at`,
          String(p.sessionId), Number(p.pageNumber), String(p.visitedAt));
        await database.runAsync('UPDATE reading_sessions SET end_page=? WHERE id=? AND profile_id=?',
          Number(p.pageNumber), String(p.sessionId), 'local');
      } else if (change.type === 'session.finish') {
        await database.runAsync('UPDATE reading_sessions SET ended_at=? WHERE id=? AND profile_id=? AND ended_at IS NULL',
          String(p.endedAt), String(p.sessionId), 'local');
      } else {
        throw new Error(`Unsupported remote reading operation: ${change.type}`);
      }
    }
    await database.runAsync(`INSERT INTO app_metadata(key,value) VALUES('reading_sync_cursor',?)
      ON CONFLICT(key) DO UPDATE SET value=excluded.value`, String(nextCursor));
  });
}

export async function getReadingSyncStatus(database: SQLiteDatabase): Promise<ReadingSyncStatus> {
  const [pending, failedRow, cursor, lastSuccess, failedOperations] = await Promise.all([
    countPending(database),
    database.getFirstAsync<{ count: number }>("SELECT COUNT(*) AS count FROM sync_outbox WHERE status='failed'"),
    readCursor(database),
    database.getFirstAsync<{ value: string }>("SELECT value FROM app_metadata WHERE key='reading_sync_last_success_at'"),
    database.getAllAsync<FailedReadingSyncOperation>(`SELECT id,operation_type AS operationType,last_error AS lastError,
      attempts,created_at AS createdAt FROM sync_outbox WHERE status='failed' ORDER BY created_at DESC LIMIT 20`),
  ]);
  return { pending, failed: failedRow?.count ?? 0, cursor, lastSuccessAt: lastSuccess?.value ?? null, failedOperations };
}

export async function retryFailedReadingChanges(database: SQLiteDatabase): Promise<number> {
  const result = await database.runAsync(
    "UPDATE sync_outbox SET status='pending',last_error=NULL WHERE status='failed'",
  );
  return result.changes;
}

async function readCursor(database: SQLiteDatabase): Promise<number> {
  const row = await database.getFirstAsync<{ value: string }>(
    "SELECT value FROM app_metadata WHERE key='reading_sync_cursor'",
  );
  const cursor = Number(row?.value ?? 0);
  if (!Number.isSafeInteger(cursor) || cursor < 0) throw new Error('Stored reading sync cursor is invalid.');
  return cursor;
}

async function countPending(database: SQLiteDatabase): Promise<number> {
  const row = await database.getFirstAsync<{ count: number }>("SELECT COUNT(*) AS count FROM sync_outbox WHERE status='pending'");
  return row?.count ?? 0;
}
