import { createDatabase } from '../database/database.provider';
import { ReadingSessionsService } from './reading-sessions.service';

describe('ReadingSessionsService', () => {
  let handle: ReturnType<typeof createDatabase>;
  let service: ReadingSessionsService;
  beforeEach(() => { handle = createDatabase(':memory:'); service = new ReadingSessionsService(handle.client); });
  afterEach(() => handle.client.close());

  it('tracks distinct pages and reports completed daily sessions', () => {
    const session = service.start('profile-a', 'hafs-kfgqpc-1441', 10);
    service.visit(session.id, 11, 'profile-a');
    service.visit(session.id, 11, 'profile-a');
    service.finish(session.id, 'profile-a');
    expect(service.daily('profile-a')).toMatchObject({ sessions: 1, pagesRead: 2 });
    expect(service.daily('profile-b')).toMatchObject({ sessions: 0, pagesRead: 0, durationMs: 0 });
    expect(handle.client.prepare('SELECT operation_type AS type FROM reading_sync_changes ORDER BY cursor').all())
      .toEqual([{type:'session.start'},{type:'session.page'},{type:'session.page'},{type:'session.page'},{type:'session.finish'}]);
  });
  it('returns paginated-ready session history with page details scoped to profile and date range', () => {
    const session = service.start('profile-a', 'hafs-kfgqpc-1441', 10);
    service.visit(session.id, 12, 'profile-a'); service.finish(session.id, 'profile-a');
    const today = new Date().toISOString().slice(0, 10);
    const result = service.history('profile-a', today, today);
    expect(result.sessions).toHaveLength(1);
    expect(result.sessions[0]).toMatchObject({ id: session.id, pagesRead: 2, pages: [10, 12] });
    expect(service.history('profile-b', today, today).sessions).toHaveLength(0);
  });
  it('returns a single session detail without exposing another profile session', () => {
    const session = service.start('profile-a', 'hafs-kfgqpc-1441', 5);
    service.visit(session.id, 6, 'profile-a'); service.finish(session.id, 'profile-a');
    expect(service.getById(session.id, 'profile-a')).toMatchObject({ id: session.id, pages: [5, 6], pagesRead: 2 });
    expect(() => service.getById(session.id, 'profile-b')).toThrow();
  });
  it('groups completed sessions into local calendar days using the supplied UTC offset', () => {
    handle.client.prepare(`INSERT INTO reading_sessions(id,profile_id,edition_id,started_at,ended_at,start_page,end_page)
      VALUES('tz-session','profile-a','edition','2026-12-31T22:30:00.000Z','2026-12-31T22:45:00.000Z',1,1)`).run();
    handle.client.prepare(`INSERT INTO reading_session_pages(session_id,page_number,visited_at) VALUES('tz-session',1,'2026-12-31T22:30:00.000Z')`).run();
    expect(service.summary('profile-a', '2027-01-01', '2027-01-01', -180).days).toEqual([expect.objectContaining({ date: '2027-01-01', sessions: 1, pagesRead: 1 })]);
  });
  it('uses the client local date when daily date is omitted', () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-31T22:30:00.000Z'));
    try { expect(service.daily('profile-a', undefined, -180).date).toBe('2027-01-01'); }
    finally { jest.useRealTimers(); }
  });
  it('rolls back session creation when its change-feed insert fails', () => {
    handle.client.exec('DROP TABLE reading_sync_changes');
    expect(() => service.start('profile-a', 'edition', 1)).toThrow();
    expect(handle.client.prepare('SELECT 1 FROM reading_sessions').get()).toBeUndefined();
  });
  it('rejects malformed dates, invalid timezone offsets and page numbers', () => {
    expect(() => service.history('profile-a', 'not-a-date', '2027-01-01')).toThrow();
    expect(() => service.summary('profile-a', '2027-01-01', '2027-01-31', 900)).toThrow();
    expect(() => service.start('profile-a', 'edition', 605)).toThrow();
  });
});
