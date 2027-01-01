import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';

export type AppDatabase = BetterSQLite3Database;
export interface DatabaseHandle {
  client: Database.Database;
  db: AppDatabase;
}

const READING_MIGRATION = `
  CREATE TABLE IF NOT EXISTS reading_bookmarks (
    id TEXT PRIMARY KEY NOT NULL,
    profile_id TEXT NOT NULL,
    edition_id TEXT NOT NULL,
    surah INTEGER NOT NULL CHECK (surah BETWEEN 1 AND 114),
    ayah INTEGER NOT NULL CHECK (ayah BETWEEN 1 AND 286),
    created_at TEXT NOT NULL,
    UNIQUE (profile_id, edition_id, surah, ayah)
  );
  CREATE INDEX IF NOT EXISTS reading_bookmarks_profile_created
    ON reading_bookmarks(profile_id, created_at DESC);
  CREATE TABLE IF NOT EXISTS reading_progress (
    profile_id TEXT NOT NULL,
    edition_id TEXT NOT NULL,
    page_number INTEGER NOT NULL CHECK (page_number BETWEEN 1 AND 604),
    surah INTEGER CHECK (surah BETWEEN 1 AND 114),
    ayah INTEGER CHECK (ayah BETWEEN 1 AND 286),
    updated_at TEXT NOT NULL,
    PRIMARY KEY (profile_id, edition_id),
    CHECK ((surah IS NULL AND ayah IS NULL) OR (surah IS NOT NULL AND ayah IS NOT NULL))
  );
`;

function migrate(client: Database.Database): void {
  client.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      applied_at INTEGER NOT NULL
    );
  `);

  const name = '0001_reading_library';
  const exists = client.prepare('SELECT 1 FROM schema_migrations WHERE name = ?').get(name);
  if (!exists) {
    client.transaction(() => {
      client.exec(READING_MIGRATION);
      client.prepare('INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)').run(name, Date.now());
    })();
  }
}

export function createDatabase(
  databasePath = process.env.DATABASE_PATH ?? './data/quran-journey.sqlite',
): DatabaseHandle {
  const absolutePath = databasePath === ':memory:' ? ':memory:' : resolve(databasePath);
  if (absolutePath !== ':memory:') mkdirSync(dirname(absolutePath), { recursive: true });

  const client = new Database(absolutePath);
  client.pragma('foreign_keys = ON');
  client.pragma('journal_mode = WAL');
  client.pragma('busy_timeout = 5000');
  migrate(client);

  return { client, db: drizzle(client) };
}
