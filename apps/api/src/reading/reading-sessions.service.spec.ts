import { createDatabase } from '../database/database.provider';
import { ReadingSessionsService } from './reading-sessions.service';

describe('ReadingSessionsService', () => {
  let handle: ReturnType<typeof createDatabase>;
  let service: ReadingSessionsService;
  beforeEach(() => {
    handle = createDatabase(':memory:');
    service = new ReadingSessionsService(handle.client);
  });
  afterEach(() => handle.client.close());

  it('tracks distinct pages and reports completed daily sessions', () => {
    const session = service.start('profile-a', 'hafs-kfgqpc-1441', 10);
    service.visit(session.id, 11, 'profile-a');
    service.visit(session.id, 11, 'profile-a');
    service.finish(session.id, 'profile-a');
    expect(service.daily('profile-a')).toMatchObject({ sessions: 1, pagesRead: 2 });
    expect(service.daily('profile-b')).toMatchObject({ sessions: 0, pagesRead: 0, durationMs: 0 });
  });

  it('rejects page numbers outside the mushaf', () => {
    expect(() => service.start('profile-a', 'edition', 605)).toThrow();
  });

  it('rejects malformed daily date values', () => {
    expect(() => service.daily('profile-a', 'not-a-date')).toThrow();
  });
});
