import type { SQLiteDatabase } from 'expo-sqlite';

export const LOCAL_DATABASE_SCHEMA_VERSION = 5;

export async function initializeLocalDatabase(database: SQLiteDatabase): Promise<void> {
  await database.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS app_metadata (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
  `);
  await database.withTransactionAsync(async () => {
    await database.execAsync(`
      CREATE TABLE IF NOT EXISTS reading_bookmarks (
        id TEXT PRIMARY KEY NOT NULL, profile_id TEXT NOT NULL, edition_id TEXT NOT NULL,
        surah INTEGER NOT NULL CHECK (surah BETWEEN 1 AND 114),
        ayah INTEGER NOT NULL CHECK (ayah BETWEEN 1 AND 286), created_at TEXT NOT NULL,
        UNIQUE(profile_id, edition_id, surah, ayah)
      );
      CREATE INDEX IF NOT EXISTS reading_bookmarks_profile_created ON reading_bookmarks(profile_id, created_at DESC);
      CREATE TABLE IF NOT EXISTS reading_progress (
        profile_id TEXT NOT NULL, edition_id TEXT NOT NULL,
        page_number INTEGER NOT NULL CHECK (page_number BETWEEN 1 AND 604),
        surah INTEGER CHECK (surah BETWEEN 1 AND 114), ayah INTEGER CHECK (ayah BETWEEN 1 AND 286),
        updated_at TEXT NOT NULL, PRIMARY KEY(profile_id, edition_id),
        CHECK ((surah IS NULL AND ayah IS NULL) OR (surah IS NOT NULL AND ayah IS NOT NULL))
      );
      CREATE TABLE IF NOT EXISTS reading_sessions (
        id TEXT PRIMARY KEY NOT NULL, profile_id TEXT NOT NULL, edition_id TEXT NOT NULL,
        started_at TEXT NOT NULL, ended_at TEXT,
        start_page INTEGER NOT NULL CHECK(start_page BETWEEN 1 AND 604),
        end_page INTEGER NOT NULL CHECK(end_page BETWEEN 1 AND 604)
      );
      CREATE INDEX IF NOT EXISTS reading_sessions_profile_started ON reading_sessions(profile_id, started_at DESC);
      CREATE TABLE IF NOT EXISTS reading_session_pages (
        session_id TEXT NOT NULL REFERENCES reading_sessions(id) ON DELETE CASCADE,
        page_number INTEGER NOT NULL CHECK(page_number BETWEEN 1 AND 604),
        visited_at TEXT NOT NULL, PRIMARY KEY(session_id, page_number)
      );
      CREATE TABLE IF NOT EXISTS reading_goals (
        profile_id TEXT PRIMARY KEY NOT NULL,
        target_pages INTEGER NOT NULL DEFAULT 5 CHECK(target_pages BETWEEN 1 AND 604),
        target_minutes INTEGER NOT NULL DEFAULT 15 CHECK(target_minutes BETWEEN 1 AND 1440),
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS sync_outbox (
        id TEXT PRIMARY KEY NOT NULL, operation_type TEXT NOT NULL, payload_json TEXT NOT NULL,
        created_at TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','failed')),
        attempts INTEGER NOT NULL DEFAULT 0, last_error TEXT
      );
      CREATE INDEX IF NOT EXISTS sync_outbox_pending_created ON sync_outbox(status,created_at);
      INSERT INTO app_metadata(key,value) VALUES('reading_sync_cursor','0')
      ON CONFLICT(key) DO NOTHING;
      INSERT INTO app_metadata(key,value) VALUES('reading_schema_version','5')
      ON CONFLICT(key) DO UPDATE SET value=excluded.value;
    `);
  });
  const syncProfile = await database.getFirstAsync<{ value: string }>(
    "SELECT value FROM app_metadata WHERE key='sync_profile_id'",
  );
  if (!syncProfile?.value) {
    const profileId = `device-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    await database.runAsync("INSERT OR IGNORE INTO app_metadata(key,value) VALUES('sync_profile_id',?)", profileId);
  }
}
