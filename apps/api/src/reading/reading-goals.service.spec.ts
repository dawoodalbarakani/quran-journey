import { createDatabase } from '../database/database.provider';
import { ReadingGoalsService } from './reading-goals.service';

describe('ReadingGoalsService', () => {
  let handle: ReturnType<typeof createDatabase>;
  let service: ReadingGoalsService;
  beforeEach(() => { handle = createDatabase(':memory:'); service = new ReadingGoalsService(handle.client); });
  afterEach(() => handle.client.close());

  it('returns defaults for a new profile and persists updated goals', () => {
    expect(service.get('profile-a')).toMatchObject({ targetPages: 5, targetMinutes: 15 });
    expect(service.save('profile-a', { targetPages: 12, targetMinutes: 30 })).toMatchObject({ profileId: 'profile-a', targetPages: 12, targetMinutes: 30 });
    expect(service.get('profile-a')).toMatchObject({ targetPages: 12, targetMinutes: 30 });
    expect(handle.client.prepare('SELECT operation_type AS type FROM reading_sync_changes').all()).toEqual([{ type: 'goals.save' }]);
  });
  it('keeps goals isolated between profiles', () => {
    service.save('profile-a', { targetPages: 20, targetMinutes: 45 });
    expect(service.get('profile-b')).toMatchObject({ targetPages: 5, targetMinutes: 15 });
    expect(handle.client.prepare('SELECT profile_id AS profileId FROM reading_sync_changes').all()).toEqual([{ profileId: 'profile-a' }]);
  });
  it('rolls back goal changes when the feed cannot be written', () => {
    handle.client.exec('DROP TABLE reading_sync_changes');
    expect(() => service.save('profile-a', { targetPages: 20, targetMinutes: 45 })).toThrow();
    expect(handle.client.prepare('SELECT 1 FROM reading_goals WHERE profile_id=?').get('profile-a')).toBeUndefined();
  });
  it('rejects values outside supported bounds', () => {
    expect(() => service.save('profile-a', { targetPages: 605, targetMinutes: 10 })).toThrow();
    expect(() => service.save('profile-a', { targetPages: 5, targetMinutes: 1441 })).toThrow();
  });
});
