import Database from 'better-sqlite3';
import { ReadingService } from './reading.service';

describe('ReadingService', () => {
  let client: Database.Database;
  let service: ReadingService;

  beforeEach(() => {
    client = new Database(':memory:');
    client.exec(`
      CREATE TABLE reading_bookmarks (
        id TEXT PRIMARY KEY NOT NULL, profile_id TEXT NOT NULL, edition_id TEXT NOT NULL,
        surah INTEGER NOT NULL CHECK (surah BETWEEN 1 AND 114),
        ayah INTEGER NOT NULL CHECK (ayah BETWEEN 1 AND 286), created_at TEXT NOT NULL,
        UNIQUE(profile_id, edition_id, surah, ayah)
      );
      CREATE TABLE reading_progress (
        profile_id TEXT NOT NULL, edition_id TEXT NOT NULL,
        page_number INTEGER NOT NULL CHECK (page_number BETWEEN 1 AND 604),
        surah INTEGER, ayah INTEGER, updated_at TEXT NOT NULL,
        PRIMARY KEY(profile_id, edition_id)
      );
    `);
    service = new ReadingService(client);
  });

  afterEach(() => client.close());

  it('creates an ayah bookmark and makes repeated saves idempotent', () => {
    const input = { profileId: 'device-a', editionId: 'hafs-kfgqpc-1441', surah: 2, ayah: 255 };
    const first = service.addBookmark(input);
    expect(service.addBookmark(input).id).toBe(first.id);
    expect(service.listBookmarks('device-a')).toHaveLength(1);
  });

  it('isolates bookmarks by local profile', () => {
    const saved = service.addBookmark({ profileId: 'device-a', editionId: 'hafs-kfgqpc-1441', surah: 1, ayah: 1 });
    expect(service.listBookmarks('device-b')).toHaveLength(0);
    expect(service.removeBookmark('device-b', saved.id)).toBe(false);
    expect(service.removeBookmark('device-a', saved.id)).toBe(true);
  });

  it('upserts reading progress per profile and edition', () => {
    service.saveProgress({ profileId: 'device-a', editionId: 'hafs-kfgqpc-1441', pageNumber: 12, surah: 2, ayah: 20 });
    const saved = service.saveProgress({ profileId: 'device-a', editionId: 'hafs-kfgqpc-1441', pageNumber: 13, surah: 2, ayah: 21 });
    expect(saved).toMatchObject({ pageNumber: 13, surah: 2, ayah: 21 });
    expect(service.getProgress('device-a', 'hafs-kfgqpc-1441')).toMatchObject({ pageNumber: 13 });
  });

  it('rejects out-of-range pages and incomplete ayah references', () => {
    expect(() => service.saveProgress({ profileId: 'device-a', editionId: 'hafs-kfgqpc-1441', pageNumber: 605 })).toThrow('pageNumber');
    expect(() => service.saveProgress({ profileId: 'device-a', editionId: 'hafs-kfgqpc-1441', pageNumber: 1, surah: 1 })).toThrow('provided together');
  });
});
