import type { SQLiteDatabase } from 'expo-sqlite';

export const LOCAL_PROFILE_ID = 'local';
export interface LocalReadingProgress { profileId: string; editionId: string; pageNumber: number; surah: number | null; ayah: number | null; updatedAt: string; }
export interface LocalReadingBookmark { id: string; profileId: string; editionId: string; surah: number; ayah: number; createdAt: string; }
export interface DailyReadingStats { date: string; sessions: number; pagesRead: number; durationMs: number; }
export interface ReadingGoals { targetPages: number; targetMinutes: number; updatedAt?: string; }
export interface ReadingStreaks { currentStreak: number; bestStreak: number; }
export interface DailyReadingOverview extends DailyReadingStats, ReadingGoals, ReadingStreaks { pagesProgress: number; minutesProgress: number; }


async function enqueueSyncOperation(database: SQLiteDatabase, type: string, payload: unknown): Promise<void> {
  const operationId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  await database.runAsync(
    'INSERT INTO sync_outbox(id,operation_type,payload_json,created_at,status,attempts) VALUES(?,?,?,?,?,0)',
    operationId, type, JSON.stringify(payload), new Date().toISOString(), 'pending',
  );
}

export async function getReadingProgress(database: SQLiteDatabase, editionId: string): Promise<LocalReadingProgress | null> {
  return database.getFirstAsync<LocalReadingProgress>(`SELECT profile_id AS profileId, edition_id AS editionId, page_number AS pageNumber,
    surah, ayah, updated_at AS updatedAt FROM reading_progress WHERE profile_id = ? AND edition_id = ?`, LOCAL_PROFILE_ID, editionId);
}
export async function saveReadingProgress(database: SQLiteDatabase, input: { editionId: string; pageNumber: number; surah?: number | null; ayah?: number | null }): Promise<void> {
  if (!Number.isInteger(input.pageNumber) || input.pageNumber < 1 || input.pageNumber > 604) throw new RangeError('pageNumber must be between 1 and 604.');
  if ((input.surah == null) !== (input.ayah == null)) throw new RangeError('surah and ayah must be provided together.');
  const updatedAt = new Date().toISOString();
  await database.withTransactionAsync(async () => {
  await database.runAsync(`INSERT INTO reading_progress(profile_id,edition_id,page_number,surah,ayah,updated_at) VALUES(?,?,?,?,?,?)
    ON CONFLICT(profile_id,edition_id) DO UPDATE SET page_number=excluded.page_number,surah=excluded.surah,ayah=excluded.ayah,updated_at=excluded.updated_at`,
    LOCAL_PROFILE_ID,input.editionId,input.pageNumber,input.surah ?? null,input.ayah ?? null,updatedAt);
  await enqueueSyncOperation(database, 'progress.save', { editionId: input.editionId, pageNumber: input.pageNumber, surah: input.surah ?? null, ayah: input.ayah ?? null, updatedAt });
  });
}
export async function addReadingBookmark(database: SQLiteDatabase, input: { editionId: string; surah: number; ayah: number }): Promise<LocalReadingBookmark> {
  if (!Number.isInteger(input.surah) || input.surah < 1 || input.surah > 114) throw new RangeError('surah must be between 1 and 114.');
  if (!Number.isInteger(input.ayah) || input.ayah < 1 || input.ayah > 286) throw new RangeError('ayah must be between 1 and 286.');
  const existing = await database.getFirstAsync<LocalReadingBookmark>(`SELECT id,profile_id AS profileId,edition_id AS editionId,surah,ayah,created_at AS createdAt
    FROM reading_bookmarks WHERE profile_id=? AND edition_id=? AND surah=? AND ayah=?`,LOCAL_PROFILE_ID,input.editionId,input.surah,input.ayah);
  if (existing) return existing;
  const bookmark: LocalReadingBookmark = { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, profileId: LOCAL_PROFILE_ID,
    editionId: input.editionId,surah: input.surah,ayah: input.ayah,createdAt: new Date().toISOString() };
  await database.withTransactionAsync(async () => {
    await database.runAsync('INSERT INTO reading_bookmarks(id,profile_id,edition_id,surah,ayah,created_at) VALUES(?,?,?,?,?,?)',
      bookmark.id,bookmark.profileId,bookmark.editionId,bookmark.surah,bookmark.ayah,bookmark.createdAt);
    await enqueueSyncOperation(database, 'bookmark.upsert', { id: bookmark.id, editionId: bookmark.editionId, surah: bookmark.surah, ayah: bookmark.ayah, createdAt: bookmark.createdAt });
  });
  return bookmark;
}
export async function listReadingBookmarks(database: SQLiteDatabase): Promise<LocalReadingBookmark[]> {
  return database.getAllAsync<LocalReadingBookmark>('SELECT id,profile_id AS profileId,edition_id AS editionId,surah,ayah,created_at AS createdAt FROM reading_bookmarks WHERE profile_id=? ORDER BY created_at DESC,id DESC',LOCAL_PROFILE_ID);
}
export async function removeReadingBookmark(database: SQLiteDatabase,id: string): Promise<void> {
  const bookmark = await database.getFirstAsync<LocalReadingBookmark>('SELECT id,profile_id AS profileId,edition_id AS editionId,surah,ayah,created_at AS createdAt FROM reading_bookmarks WHERE profile_id=? AND id=?',LOCAL_PROFILE_ID,id);
  if (!bookmark) return;
  await database.withTransactionAsync(async () => {
    await database.runAsync('DELETE FROM reading_bookmarks WHERE profile_id=? AND id=?',LOCAL_PROFILE_ID,id);
    await enqueueSyncOperation(database, 'bookmark.remove', { id, editionId: bookmark.editionId, surah: bookmark.surah, ayah: bookmark.ayah });
  });
}
export async function startReadingSession(database: SQLiteDatabase, editionId: string, pageNumber: number): Promise<string> {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const now = new Date().toISOString();
  await database.withTransactionAsync(async () => {
    await database.runAsync('INSERT INTO reading_sessions(id,profile_id,edition_id,started_at,start_page,end_page) VALUES(?,?,?,?,?,?)',
      id,LOCAL_PROFILE_ID,editionId,now,pageNumber,pageNumber);
    await enqueueSyncOperation(database, 'session.start', { id, editionId, startedAt: now, startPage: pageNumber });
    await database.runAsync('INSERT INTO reading_session_pages(session_id,page_number,visited_at) VALUES(?,?,?) ON CONFLICT(session_id,page_number) DO UPDATE SET visited_at=excluded.visited_at', id,pageNumber,now);
    await enqueueSyncOperation(database, 'session.page', { sessionId: id, pageNumber, visitedAt: now });
  });
  return id;
}
export async function recordSessionPage(database: SQLiteDatabase,sessionId: string,pageNumber: number): Promise<void> {
  if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > 604) throw new RangeError('pageNumber must be between 1 and 604.');
  const now = new Date().toISOString();
  await database.withTransactionAsync(async () => {
    await database.runAsync('INSERT INTO reading_session_pages(session_id,page_number,visited_at) VALUES(?,?,?) ON CONFLICT(session_id,page_number) DO UPDATE SET visited_at=excluded.visited_at',sessionId,pageNumber,now);
    await database.runAsync('UPDATE reading_sessions SET end_page=? WHERE id=? AND ended_at IS NULL',pageNumber,sessionId);
    await enqueueSyncOperation(database, 'session.page', { sessionId, pageNumber, visitedAt: now });
  });
}
export async function finishReadingSession(database: SQLiteDatabase,sessionId: string): Promise<void> {
  const endedAt = new Date().toISOString();
  await database.withTransactionAsync(async () => {
    const result = await database.runAsync('UPDATE reading_sessions SET ended_at=? WHERE id=? AND ended_at IS NULL',endedAt,sessionId);
    if (result.changes > 0) await enqueueSyncOperation(database, 'session.finish', { sessionId, endedAt });
  });
}
export function getLocalDateString(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export async function getDailyReadingStats(database: SQLiteDatabase,date = getLocalDateString()): Promise<DailyReadingStats> {
  const row = await database.getFirstAsync<{sessions:number;pagesRead:number;durationMs:number}>(`
    SELECT COUNT(*) AS sessions,
      COALESCE(SUM((SELECT COUNT(*) FROM reading_session_pages p WHERE p.session_id=s.id)),0) AS pagesRead,
      COALESCE(SUM(MAX(0,(julianday(s.ended_at)-julianday(s.started_at))*86400000)),0) AS durationMs
    FROM reading_sessions s WHERE s.profile_id=? AND s.ended_at IS NOT NULL AND date(s.started_at,'localtime')=?`,LOCAL_PROFILE_ID,date);
  return {date,sessions:row?.sessions ?? 0,pagesRead:row?.pagesRead ?? 0,durationMs:Math.round(row?.durationMs ?? 0)};
}

export async function getReadingGoals(database: SQLiteDatabase): Promise<ReadingGoals> {
  const row = await database.getFirstAsync<ReadingGoals>(
    'SELECT target_pages AS targetPages,target_minutes AS targetMinutes,updated_at AS updatedAt FROM reading_goals WHERE profile_id=?',
    LOCAL_PROFILE_ID,
  );
  return row ?? { targetPages: 5, targetMinutes: 15 };
}

export async function saveReadingGoals(database: SQLiteDatabase, input: { targetPages: number; targetMinutes: number }): Promise<ReadingGoals> {
  if (!Number.isInteger(input.targetPages) || input.targetPages < 1 || input.targetPages > 604) throw new RangeError('targetPages must be between 1 and 604.');
  if (!Number.isInteger(input.targetMinutes) || input.targetMinutes < 1 || input.targetMinutes > 1440) throw new RangeError('targetMinutes must be between 1 and 1440.');
  const updatedAt = new Date().toISOString();
  await database.withTransactionAsync(async () => {
    await database.runAsync(`INSERT INTO reading_goals(profile_id,target_pages,target_minutes,updated_at) VALUES(?,?,?,?)
      ON CONFLICT(profile_id) DO UPDATE SET target_pages=excluded.target_pages,target_minutes=excluded.target_minutes,updated_at=excluded.updated_at`,
      LOCAL_PROFILE_ID,input.targetPages,input.targetMinutes,updatedAt);
    await enqueueSyncOperation(database, 'goals.save', { ...input, updatedAt });
  });
  return { ...input, updatedAt };
}

const dayNumber = (value: string) => Math.floor(Date.parse(`${value}T00:00:00Z`) / 86400000);
export async function getReadingStreaks(database: SQLiteDatabase, today = getLocalDateString()): Promise<ReadingStreaks> {
  const rows = await database.getAllAsync<{ day: string }>(`SELECT DISTINCT date(started_at,'localtime') AS day
    FROM reading_sessions WHERE profile_id=? AND ended_at IS NOT NULL ORDER BY day DESC`,LOCAL_PROFILE_ID);
  const days = rows.map((row) => row.day).filter(Boolean);
  if (days.length === 0) return { currentStreak: 0, bestStreak: 0 };
  let bestStreak = 1;
  let run = 1;
  for (let index = 1; index < days.length; index += 1) {
    if (dayNumber(days[index - 1]) - dayNumber(days[index]) === 1) run += 1;
    else run = 1;
    bestStreak = Math.max(bestStreak, run);
  }
  const newest = dayNumber(days[0]);
  const todayNumber = dayNumber(today);
  let currentStreak = 0;
  if (newest === todayNumber || newest === todayNumber - 1) {
    currentStreak = 1;
    for (let index = 1; index < days.length; index += 1) {
      if (dayNumber(days[index - 1]) - dayNumber(days[index]) !== 1) break;
      currentStreak += 1;
    }
  }
  return { currentStreak, bestStreak };
}

export async function getDailyReadingOverview(database: SQLiteDatabase): Promise<DailyReadingOverview> {
  const date = getLocalDateString();
  const [stats, goals, streaks] = await Promise.all([
    getDailyReadingStats(database, date),
    getReadingGoals(database),
    getReadingStreaks(database, date),
  ]);
  return {
    ...stats, ...goals, ...streaks,
    pagesProgress: Math.min(100, Math.round((stats.pagesRead / goals.targetPages) * 100)),
    minutesProgress: Math.min(100, Math.round((stats.durationMs / 60000 / goals.targetMinutes) * 100)),
  };
}


export interface ReadingCalendarDay extends DailyReadingStats {}
export interface ReadingSessionRecord {
  id: string;
  editionId: string;
  startedAt: string;
  endedAt: string;
  startPage: number;
  endPage: number;
  pagesRead: number;
  durationMs: number;
  pages: number[];
}
export interface ReadingCalendarSummary {
  from: string;
  to: string;
  sessions: number;
  pagesRead: number;
  durationMs: number;
  days: ReadingCalendarDay[];
}

function validateDateRange(from: string, to: string): void {
  const valid = (value: string) => /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value)
    && !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`))
    && new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) === value;
  if (!valid(from) || !valid(to) || from > to) throw new RangeError('A valid date range is required.');
}

export async function getReadingCalendarSummary(
  database: SQLiteDatabase,
  from: string,
  to: string,
): Promise<ReadingCalendarSummary> {
  validateDateRange(from, to);
  const days = await database.getAllAsync<ReadingCalendarDay>(`
    SELECT date(s.started_at,'localtime') AS date, COUNT(DISTINCT s.id) AS sessions,
      COUNT(p.page_number) AS pagesRead,
      ROUND(COALESCE(SUM(MAX(0,(julianday(s.ended_at)-julianday(s.started_at))*86400000)),0)) AS durationMs
    FROM reading_sessions s LEFT JOIN reading_session_pages p ON p.session_id=s.id
    WHERE s.profile_id=? AND s.ended_at IS NOT NULL
      AND date(s.started_at,'localtime') BETWEEN ? AND ?
    GROUP BY date(s.started_at,'localtime') ORDER BY date ASC
  `, LOCAL_PROFILE_ID, from, to);
  return {
    from, to, days,
    sessions: days.reduce((sum, day) => sum + day.sessions, 0),
    pagesRead: days.reduce((sum, day) => sum + day.pagesRead, 0),
    durationMs: days.reduce((sum, day) => sum + day.durationMs, 0),
  };
}

export async function getReadingSessionHistory(
  database: SQLiteDatabase,
  from: string,
  to: string,
  limit = 50,
): Promise<ReadingSessionRecord[]> {
  validateDateRange(from, to);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new RangeError('limit must be between 1 and 100.');
  const sessions = await database.getAllAsync<Omit<ReadingSessionRecord, 'pages'>>( `
    SELECT s.id, s.edition_id AS editionId, s.started_at AS startedAt, s.ended_at AS endedAt,
      s.start_page AS startPage, s.end_page AS endPage, COUNT(p.page_number) AS pagesRead,
      ROUND(MAX(0,(julianday(s.ended_at)-julianday(s.started_at))*86400000)) AS durationMs
    FROM reading_sessions s LEFT JOIN reading_session_pages p ON p.session_id=s.id
    WHERE s.profile_id=? AND s.ended_at IS NOT NULL
      AND date(s.started_at,'localtime') BETWEEN ? AND ?
    GROUP BY s.id ORDER BY s.started_at DESC LIMIT ?
  `, LOCAL_PROFILE_ID, from, to, limit);
  return Promise.all(sessions.map(async (session) => {
    const rows = await database.getAllAsync<{ pageNumber: number }>(
      'SELECT page_number AS pageNumber FROM reading_session_pages WHERE session_id=? ORDER BY visited_at ASC,page_number ASC',
      session.id,
    );
    return { ...session, pages: rows.map((row) => row.pageNumber) };
  }));
}

export async function getReadingSessionById(
  database: SQLiteDatabase,
  sessionId: string,
): Promise<ReadingSessionRecord | null> {
  const session = await database.getFirstAsync<Omit<ReadingSessionRecord, 'pages'>>(`
    SELECT s.id, s.edition_id AS editionId, s.started_at AS startedAt, s.ended_at AS endedAt,
      s.start_page AS startPage, s.end_page AS endPage, COUNT(p.page_number) AS pagesRead,
      ROUND(MAX(0,(julianday(s.ended_at)-julianday(s.started_at))*86400000)) AS durationMs
    FROM reading_sessions s LEFT JOIN reading_session_pages p ON p.session_id=s.id
    WHERE s.id=? AND s.profile_id=? AND s.ended_at IS NOT NULL GROUP BY s.id
  `, sessionId, LOCAL_PROFILE_ID);
  if (!session) return null;
  const pages = await database.getAllAsync<{ pageNumber: number }>(
    'SELECT page_number AS pageNumber FROM reading_session_pages WHERE session_id=? ORDER BY visited_at ASC,page_number ASC',
    sessionId,
  );
  return { ...session, pages: pages.map((row) => row.pageNumber) };
}
