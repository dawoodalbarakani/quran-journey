import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDatabase } from './database.provider';

describe('createDatabase', () => {
  it('creates a SQLite database with foreign keys and WAL enabled', () => {
    const directory = mkdtempSync(join(tmpdir(), 'quran-journey-'));
    const path = join(directory, 'test.sqlite');
    const { client } = createDatabase(path);

    try {
      expect(client.pragma('foreign_keys', { simple: true })).toBe(1);
      expect(client.pragma('journal_mode', { simple: true })).toBe('wal');
    } finally {
      client.close();
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
