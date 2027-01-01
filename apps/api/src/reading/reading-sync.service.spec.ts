import { createDatabase } from '../database/database.provider';
import { ReadingSyncService } from './reading-sync.service';

describe('ReadingSyncService', () => {
  let handle: ReturnType<typeof createDatabase>;
  let service: ReadingSyncService;
  beforeEach(() => { handle = createDatabase(':memory:'); service = new ReadingSyncService(handle.client); });
  afterEach(() => handle.client.close());

  it('applies bookmark and progress operations idempotently', () => {
    const operations = [
      { operationId: 'op-bookmark', type: 'bookmark.upsert', payload: { id: 'b1', editionId: 'hafs', surah: 1, ayah: 1, createdAt: '2027-01-01T00:00:00.000Z' } },
      { operationId: 'op-progress', type: 'progress.save', payload: { editionId: 'hafs', pageNumber: 2, updatedAt: '2027-01-01T00:00:00.000Z' } },
    ] as const;
    expect(service.applyBatch('profile-a', [...operations])).toMatchObject({ applied: ['op-bookmark', 'op-progress'], duplicates: [], rejected: [] });
    expect(service.applyBatch('profile-a', [...operations])).toMatchObject({ applied: [], duplicates: ['op-bookmark', 'op-progress'], rejected: [] });
    expect(handle.client.prepare('SELECT COUNT(*) AS count FROM reading_bookmarks').get()).toMatchObject({ count: 1 });
    expect(handle.client.prepare('SELECT page_number AS pageNumber FROM reading_progress WHERE profile_id=?').get('profile-a')).toMatchObject({ pageNumber: 2 });
  });

  it('isolates idempotency keys and records by profile', () => {
    const operation = { operationId: 'same-id', type: 'progress.save', payload: { editionId: 'hafs', pageNumber: 7, updatedAt: '2027-01-01T00:00:00.000Z' } };
    service.applyBatch('profile-a', [operation]);
    expect(service.applyBatch('profile-b', [operation]).applied).toEqual(['same-id']);
    expect(handle.client.prepare('SELECT COUNT(*) AS count FROM reading_progress').get()).toMatchObject({ count: 2 });
  });

  it('rejects invalid operations without storing an idempotency receipt', () => {
    expect(service.applyBatch('profile-a', [{ operationId: 'bad', type: 'progress.save', payload: { editionId: 'hafs', pageNumber: 605, updatedAt: '2027-01-01T00:00:00.000Z' } }]).rejected).toHaveLength(1);
    expect(service.applyBatch('profile-a', [{ operationId: 'bad', type: 'progress.save', payload: { editionId: 'hafs', pageNumber: 1, updatedAt: '2027-01-01T00:00:00.000Z' } }]).applied).toEqual(['bad']);
  });
});
