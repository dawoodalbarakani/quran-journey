import type { SQLiteDatabase } from 'expo-sqlite';

export const LOCAL_PROFILE_ID = 'local';
export interface LocalReadingProgress { profileId: string; editionId: string; pageNumber: number; surah: number | null; ayah: number | null; updatedAt: string; }
export interface LocalReadingBookmark { id: string; profileId: string; editionId: string; surah: number; ayah: number; createdAt: string; }
export interface DailyReadingStats { date: string; sessions: number; pagesRead: number; durationMs: number; }

export async function getReadingProgress(database: SQLiteDatabase, editionId: string): Promise<LocalReadingProgress | null> {
  return database.getFirstAsync<LocalReadingProgress>(`SELECT profile_id AS profileId, edition_id AS editionId, page_number AS pageNumber,
    surah, ayah, updated_at AS updatedAt FROM reading_progress WHERE profile_id = ? AND edition_id = ?`, LOCAL_PROFILE_ID, editionId);
}
export async function saveReadingProgress(database: SQLiteDatabase, input: { editionId: string; pageNumber: number; surah?: number | null; ayah?: number | null }): Promise<void> {
  if (!Number.isInteger(input.pageNumber) || input.pageNumber < 1 || input.pageNumber > 604) throw new RangeError('pageNumber must be between 1 and 604.');
  if ((input.surah == null) !== (input.ayah == null)) throw new RangeError('surah and ayah must be provided together.');
  await database.runAsync(`INSERT INTO reading_progress(profile_id,edition_id,page_number,surah,ayah,updated_at) VALUES(?,?,?,?,?,?)
    ON CONFLICT(profile_id,edition_id) DO UPDATE SET page_number=excluded.page_number,surah=excluded.surah,ayah=excluded.ayah,updated_at=excluded.updated_at`,
    LOCAL_PROFILE_ID,input.editionId,input.pageNumber,input.surah ?? null,input.ayah ?? null,new Date().toISOString());
}
export async function addReadingBookmark(database: SQLiteDatabase, input: { editionId: string; surah: number; ayah: number }): Promise<LocalReadingBookmark> {
  if (!Number.isInteger(input.surah) || input.surah < 1 || input.surah > 114) throw new RangeError('surah must be between 1 and 114.');
  if (!Number.isInteger(input.ayah) || input.ayah < 1 || input.ayah > 286) throw new RangeError('ayah must be between 1 and 286.');
  const existing = await database.getFirstAsync<LocalReadingBookmark>(`SELECT id,profile_id AS profileId,edition_id AS editionId,surah,ayah,created_at AS createdAt
    FROM reading_bookmarks WHERE profile_id=? AND edition_id=? AND surah=? AND ayah=?`,LOCAL_PROFILE_ID,input.editionId,input.surah,input.ayah);
  if (existing) return existing;
  const bookmark: LocalReadingBookmark = { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, profileId: LOCAL_PROFILE_ID,
    editionId: input.editionId,surah: input.surah,ayah: input.ayah,createdAt: new Date().toISOString() };
  await database.runAsync('INSERT INTO reading_bookmarks(id,profile_id,edition_id,surah,ayah,created_at) VALUES(?,?,?,?,?,?)',
    bookmark.id,bookmark.profileId,bookmark.editionId,bookmark.surah,bookmark.ayah,bookmark.createdAt);
  return bookmark;
}
export async function listReadingBookmarks(database: SQLiteDatabase): Promise<LocalReadingBookmark[]> {
  return database.getAllAsync<LocalReadingBookmark>('SELECT id,profile_id AS profileId,edition_id AS editionId,surah,ayah,created_at AS createdAt FROM reading_bookmarks WHERE profile_id=? ORDER BY created_at DESC,id DESC',LOCAL_PROFILE_ID);
}
export async function removeReadingBookmark(database: SQLiteDatabase,id: string): Promise<void> {
  await database.runAsync('DELETE FROM reading_bookmarks WHERE profile_id=? AND id=?',LOCAL_PROFILE_ID,id);
}
export async function startReadingSession(database: SQLiteDatabase, editionId: string, pageNumber: number): Promise<string> {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const now = new Date().toISOString();
  await database.runAsync('INSERT INTO reading_sessions(id,profile_id,edition_id,started_at,start_page,end_page) VALUES(?,?,?,?,?,?)',
    id,LOCAL_PROFILE_ID,editionId,now,pageNumber,pageNumber);
  await recordSessionPage(database,id,pageNumber);
  return id;
}
export async function recordSessionPage(database: SQLiteDatabase,sessionId: string,pageNumber: number): Promise<void> {
  if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > 604) throw new RangeError('pageNumber must be between 1 and 604.');
  const now = new Date().toISOString();
  await database.withTransactionAsync(async () => {
    await database.runAsync('INSERT INTO reading_session_pages(session_id,page_number,visited_at) VALUES(?,?,?) ON CONFLICT(session_id,page_number) DO UPDATE SET visited_at=excluded.visited_at',sessionId,pageNumber,now);
    await database.runAsync('UPDATE reading_sessions SET end_page=? WHERE id=? AND ended_at IS NULL',pageNumber,sessionId);
  });
}
export async function finishReadingSession(database: SQLiteDatabase,sessionId: string): Promise<void> {
  await database.runAsync('UPDATE reading_sessions SET ended_at=? WHERE id=? AND ended_at IS NULL',new Date().toISOString(),sessionId);
}
export async function getDailyReadingStats(database: SQLiteDatabase,date = new Date().toISOString().slice(0,10)): Promise<DailyReadingStats> {
  const row = await database.getFirstAsync<{sessions:number;pagesRead:number;durationMs:number}>(`
    SELECT COUNT(*) AS sessions,
      COALESCE(SUM((SELECT COUNT(*) FROM reading_session_pages p WHERE p.session_id=s.id)),0) AS pagesRead,
      COALESCE(SUM(MAX(0,(julianday(s.ended_at)-julianday(s.started_at))*86400000)),0) AS durationMs
    FROM reading_sessions s WHERE s.profile_id=? AND s.ended_at IS NOT NULL AND date(s.started_at)=?`,LOCAL_PROFILE_ID,date);
  return {date,sessions:row?.sessions ?? 0,pagesRead:row?.pagesRead ?? 0,durationMs:Math.round(row?.durationMs ?? 0)};
}
