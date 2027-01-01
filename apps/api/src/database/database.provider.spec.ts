import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDatabase } from './database.provider';

describe('createDatabase', () => {
  it('runs the reading migration once and supports in-memory databases', () => {
    const directory = mkdtempSync(join(tmpdir(), 'quran-journey-'));
    const path = join(directory, 'test.sqlite');
    const { client } = createDatabase(path);
    try {
      expect(client.pragma('foreign_keys', { simple: true })).toBe(1);
      expect(client.pragma('journal_mode', { simple: true })).toBe('wal');
      expect(client.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'reading_bookmarks'").get()).toBeTruthy();
      expect(client.prepare("SELECT count(*) AS count FROM schema_migrations WHERE name = '0001_reading_library'").get()).toMatchObject({ count: 1 });
    } finally {
      client.close();
    }

    const reopened = createDatabase(path);
    try {
      expect(reopened.client.prepare("SELECT count(*) AS count FROM schema_migrations WHERE name = '0001_reading_library'").get()).toMatchObject({ count: 1 });
    } finally {
      reopened.client.close();
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it('creates the sync operation receipt table and records its migration', () => {
    const { client } = createDatabase(':memory:');
    try {
      expect(client.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'sync_operations'").get()).toBeTruthy();
      expect(client.prepare("SELECT count(*) AS count FROM schema_migrations WHERE name = '0004_reading_sync'").get()).toMatchObject({ count: 1 });
    } finally { client.close(); }
  });

  it('creates the ordered sync changes feed and records its migration', () => {
    const { client } = createDatabase(':memory:');
    try {
      expect(client.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'reading_sync_changes'").get()).toBeTruthy();
      expect(client.prepare("SELECT count(*) AS count FROM schema_migrations WHERE name = '0005_reading_sync_changes'").get()).toMatchObject({ count: 1 });
    } finally { client.close(); }
  });

  it('binds refresh tokens to devices in migration 0007', () => {
    const { client } = createDatabase(':memory:');
    try {
      const columns = client.prepare('PRAGMA table_info(auth_refresh_tokens)').all() as Array<{name:string}>;
      expect(columns.some((column) => column.name === 'device_id')).toBe(true);
      expect(client.prepare("SELECT count(*) AS count FROM schema_migrations WHERE name = '0007_auth_refresh_device_binding'").get()).toMatchObject({ count: 1 });
    } finally { client.close(); }
  });

  it('supports isolated in-memory databases', () => {
    const { client } = createDatabase(':memory:');
    try {
      expect(client.prepare('SELECT count(*) AS count FROM reading_bookmarks').get()).toMatchObject({ count: 0 });
    } finally {
      client.close();
    }
  });
  it('creates the reading goals table and records its migration', () => {
    const { client } = createDatabase(':memory:');
    try {
      expect(client.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'reading_goals'").get()).toBeTruthy();
      expect(client.prepare("SELECT count(*) AS count FROM schema_migrations WHERE name = '0003_reading_goals'").get()).toMatchObject({ count: 1 });
    } finally {
      client.close();
    }
  });

});
