import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';

export type AppDatabase = BetterSQLite3Database;

export function createDatabase(
  databasePath = process.env.DATABASE_PATH ?? './data/quran-journey.sqlite',
): { client: Database.Database; db: AppDatabase } {
  const absolutePath = resolve(databasePath);
  mkdirSync(dirname(absolutePath), { recursive: true });

  const client = new Database(absolutePath);
  client.pragma('foreign_keys = ON');
  client.pragma('journal_mode = WAL');
  client.pragma('busy_timeout = 5000');

  return { client, db: drizzle(client) };
}
