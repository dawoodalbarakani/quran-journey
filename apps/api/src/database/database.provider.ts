import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';

export type AppDatabase = BetterSQLite3Database;
export interface DatabaseHandle { client: Database.Database; db: AppDatabase; }

const READING_MIGRATION = `
  CREATE TABLE IF NOT EXISTS reading_bookmarks (
    id TEXT PRIMARY KEY NOT NULL, profile_id TEXT NOT NULL, edition_id TEXT NOT NULL,
    surah INTEGER NOT NULL CHECK (surah BETWEEN 1 AND 114),
    ayah INTEGER NOT NULL CHECK (ayah BETWEEN 1 AND 286), created_at TEXT NOT NULL,
    UNIQUE (profile_id, edition_id, surah, ayah)
  );
  CREATE INDEX IF NOT EXISTS reading_bookmarks_profile_created ON reading_bookmarks(profile_id, created_at DESC);
  CREATE TABLE IF NOT EXISTS reading_progress (
    profile_id TEXT NOT NULL, edition_id TEXT NOT NULL,
    page_number INTEGER NOT NULL CHECK (page_number BETWEEN 1 AND 604),
    surah INTEGER CHECK (surah BETWEEN 1 AND 114), ayah INTEGER CHECK (ayah BETWEEN 1 AND 286),
    updated_at TEXT NOT NULL, PRIMARY KEY (profile_id, edition_id),
    CHECK ((surah IS NULL AND ayah IS NULL) OR (surah IS NOT NULL AND ayah IS NOT NULL))
  );
`;
const SESSIONS_MIGRATION = `
  CREATE TABLE IF NOT EXISTS reading_sessions (
    id TEXT PRIMARY KEY NOT NULL, profile_id TEXT NOT NULL, edition_id TEXT NOT NULL,
    started_at TEXT NOT NULL, ended_at TEXT, start_page INTEGER NOT NULL CHECK(start_page BETWEEN 1 AND 604),
    end_page INTEGER NOT NULL CHECK(end_page BETWEEN 1 AND 604)
  );
  CREATE INDEX IF NOT EXISTS reading_sessions_profile_started ON reading_sessions(profile_id, started_at DESC);
  CREATE TABLE IF NOT EXISTS reading_session_pages (
    session_id TEXT NOT NULL REFERENCES reading_sessions(id) ON DELETE CASCADE,
    page_number INTEGER NOT NULL CHECK(page_number BETWEEN 1 AND 604),
    visited_at TEXT NOT NULL, PRIMARY KEY(session_id, page_number)
  );
`;
const SYNC_MIGRATION = `
  CREATE TABLE IF NOT EXISTS sync_operations (
    id TEXT PRIMARY KEY NOT NULL, profile_id TEXT NOT NULL, operation_id TEXT NOT NULL,
    operation_type TEXT NOT NULL, applied_at TEXT NOT NULL,
    UNIQUE(profile_id, operation_id)
  );
  CREATE INDEX IF NOT EXISTS sync_operations_profile_applied ON sync_operations(profile_id, applied_at DESC);
`;
const SYNC_CHANGES_MIGRATION = `
  CREATE TABLE IF NOT EXISTS reading_sync_changes (
    cursor INTEGER PRIMARY KEY AUTOINCREMENT, profile_id TEXT NOT NULL,
    operation_id TEXT NOT NULL, operation_type TEXT NOT NULL, payload_json TEXT NOT NULL,
    created_at TEXT NOT NULL, UNIQUE(profile_id, operation_id)
  );
  CREATE INDEX IF NOT EXISTS reading_sync_changes_profile_cursor ON reading_sync_changes(profile_id, cursor);
`;
const GOALS_MIGRATION = `
  CREATE TABLE IF NOT EXISTS reading_goals (
    profile_id TEXT PRIMARY KEY NOT NULL,
    target_pages INTEGER NOT NULL DEFAULT 5 CHECK(target_pages BETWEEN 1 AND 604),
    target_minutes INTEGER NOT NULL DEFAULT 15 CHECK(target_minutes BETWEEN 1 AND 1440),
    updated_at TEXT NOT NULL
  );
`;
const AUTH_MIGRATION = `
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY NOT NULL, email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    display_name TEXT NOT NULL, password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS auth_refresh_tokens (
    id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE, expires_at TEXT NOT NULL, created_at TEXT NOT NULL,
    revoked_at TEXT, replaced_by TEXT
  );
  CREATE INDEX IF NOT EXISTS auth_refresh_tokens_user ON auth_refresh_tokens(user_id, expires_at);
  CREATE TABLE IF NOT EXISTS user_devices (
    id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    device_name TEXT NOT NULL, platform TEXT NOT NULL, created_at TEXT NOT NULL,
    last_seen_at TEXT NOT NULL, revoked_at TEXT
  );
  CREATE INDEX IF NOT EXISTS user_devices_user ON user_devices(user_id, last_seen_at DESC);
`;

const AUTH_DEVICE_LINK_MIGRATION = `\n  ALTER TABLE auth_refresh_tokens ADD COLUMN device_id TEXT REFERENCES user_devices(id) ON DELETE SET NULL;\n  CREATE INDEX IF NOT EXISTS auth_refresh_tokens_device ON auth_refresh_tokens(device_id, revoked_at);\n`;\n\nfunction migrate(client: Database.Database): void {
  client.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, applied_at INTEGER NOT NULL
  );`);
  const apply = (name: string, sql: string) => {
    if (!client.prepare('SELECT 1 FROM schema_migrations WHERE name = ?').get(name)) {
      client.transaction(() => {
        client.exec(sql);
        client.prepare('INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)').run(name, Date.now());
      })();
    }
  };
  apply('0001_reading_library', READING_MIGRATION);
  apply('0002_reading_sessions', SESSIONS_MIGRATION);
  apply('0003_reading_goals', GOALS_MIGRATION);
  apply('0004_reading_sync', SYNC_MIGRATION);
  apply('0005_reading_sync_changes', SYNC_CHANGES_MIGRATION);
  apply('0006_accounts_and_devices', AUTH_MIGRATION);\n  apply('0007_auth_refresh_device_binding', AUTH_DEVICE_LINK_MIGRATION);
}

export function createDatabase(databasePath = process.env.DATABASE_PATH ?? './data/quran-journey.sqlite'): DatabaseHandle {
  const absolutePath = databasePath === ':memory:' ? ':memory:' : resolve(databasePath);
  if (absolutePath !== ':memory:') mkdirSync(dirname(absolutePath), { recursive: true });
  const client = new Database(absolutePath);
  client.pragma('foreign_keys = ON');
  client.pragma('journal_mode = WAL');
  client.pragma('busy_timeout = 5000');
  migrate(client);
  return { client, db: drizzle(client) };
}
