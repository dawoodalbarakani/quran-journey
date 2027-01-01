import type { SQLiteDatabase } from 'expo-sqlite';

interface OutboxRow { id: string; operationType: string; payloadJson: string; attempts: number; }
interface SyncResponse { applied: string[]; duplicates: string[]; rejected: Array<{ operationId: string; message: string }>; }

const API_URL = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');

export async function syncPendingReadingChanges(database: SQLiteDatabase): Promise<{ synced: number; rejected: number; pending: number }> {
  if (!API_URL) return { synced: 0, rejected: 0, pending: await countPending(database) };
  const rows = await database.getAllAsync<OutboxRow>(`SELECT id, operation_type AS operationType, payload_json AS payloadJson, attempts
    FROM sync_outbox WHERE status='pending' ORDER BY created_at ASC, rowid ASC LIMIT 50`);
  if (rows.length === 0) return { synced: 0, rejected: 0, pending: 0 };
  const operations = rows.map((row) => ({ operationId: row.id, type: row.operationType, payload: JSON.parse(row.payloadJson) as Record<string, unknown> }));
  try {
    const response = await fetch(`${API_URL}/v1/reading/sync/batch`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-profile-id': 'local' },
      body: JSON.stringify({ operations }),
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
    return { synced: acknowledged.length, rejected: result.rejected.length, pending: await countPending(database) };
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

async function countPending(database: SQLiteDatabase): Promise<number> {
  const row = await database.getFirstAsync<{ count: number }>("SELECT COUNT(*) AS count FROM sync_outbox WHERE status='pending'");
  return row?.count ?? 0;
}
