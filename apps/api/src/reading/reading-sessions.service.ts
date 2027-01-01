import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';
import { publishReadingChange } from './reading-change-feed';

const textValue = (value: string, field: string) => {
  if (typeof value !== 'string' || !value.trim() || value.length > 128) throw new BadRequestException(`${field} is invalid.`);
  return value.trim();
};
const pageValue = (value: number) => {
  if (!Number.isInteger(value) || value < 1 || value > 604) throw new BadRequestException('pageNumber must be between 1 and 604.');
  return value;
};
const dateValue = (value: string, field: string) => {
  if (typeof value !== 'string' || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value)
    || Number.isNaN(Date.parse(`${value}T00:00:00.000Z`))
    || new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) !== value) {
    throw new BadRequestException(`${field} must be a valid YYYY-MM-DD date.`);
  }
  return value;
};
const timezoneModifier = (offset: number) => {
  if (!Number.isInteger(offset) || offset < -840 || offset > 840) {
    throw new BadRequestException('timezoneOffsetMinutes must be between -840 and 840.');
  }
  return `${-offset} minutes`;
};

type SessionRow = {
  id: string; editionId: string; startedAt: string; endedAt: string | null;
  startPage: number; endPage: number; pagesRead: number; durationMs: number;
};

@Injectable()
export class ReadingSessionsService {
  constructor(private readonly client: Database.Database) {}

  start(profile: string, edition: string, page: number) {
    const profileId = textValue(profile, 'profileId');
    const editionId = textValue(edition, 'editionId');
    const pageNumber = pageValue(page);
    const id = randomUUID();
    const startedAt = new Date().toISOString();
    this.client.transaction(() => {
      this.client.prepare(`INSERT INTO reading_sessions(id,profile_id,edition_id,started_at,start_page,end_page)
        VALUES(?,?,?,?,?,?)`).run(id, profileId, editionId, startedAt, pageNumber, pageNumber);
      this.client.prepare('INSERT INTO reading_session_pages(session_id,page_number,visited_at) VALUES(?,?,?)')
        .run(id, pageNumber, startedAt);
      publishReadingChange(this.client, profileId, 'session.start', { id, editionId, startedAt, startPage: pageNumber });
      publishReadingChange(this.client, profileId, 'session.page', { sessionId: id, pageNumber, visitedAt: startedAt });
    })();
    return { id, profileId, editionId, startedAt, startPage: pageNumber, endPage: pageNumber };
  }

  visit(sessionIdInput: string, pageInput: number, profileInput = 'default') {
    const sessionId = textValue(sessionIdInput, 'sessionId');
    const pageNumber = pageValue(pageInput);
    const profileId = textValue(profileInput, 'profileId');
    const session = this.client.prepare('SELECT id FROM reading_sessions WHERE id = ? AND profile_id = ? AND ended_at IS NULL').get(sessionId, profileId);
    if (!session) throw new NotFoundException('Active reading session not found.');
    const visitedAt = new Date().toISOString();
    this.client.transaction(() => {
      this.client.prepare('INSERT INTO reading_session_pages(session_id,page_number,visited_at) VALUES(?,?,?) ON CONFLICT(session_id,page_number) DO UPDATE SET visited_at=excluded.visited_at')
        .run(sessionId, pageNumber, visitedAt);
      this.client.prepare('UPDATE reading_sessions SET end_page = ? WHERE id = ? AND profile_id = ?').run(pageNumber, sessionId, profileId);
      publishReadingChange(this.client, profileId, 'session.page', { sessionId, pageNumber, visitedAt });
    })();
    return { sessionId, pageNumber, visitedAt };
  }

  finish(sessionIdInput: string, profileInput = 'default') {
    const sessionId = textValue(sessionIdInput, 'sessionId');
    const profileId = textValue(profileInput, 'profileId');
    const endedAt = new Date().toISOString();
    return this.client.transaction(() => {
      const result = this.client.prepare('UPDATE reading_sessions SET ended_at = ? WHERE id = ? AND profile_id = ? AND ended_at IS NULL').run(endedAt, sessionId, profileId);
      if (!result.changes) throw new NotFoundException('Active reading session not found.');
      publishReadingChange(this.client, profileId, 'session.finish', { sessionId, endedAt });
      return { sessionId, endedAt };
    })();
  }

  private sessionRows(profileId: string, modifier: string, from: string, to: string, limit: number): SessionRow[] {
    return this.client.prepare(`
      SELECT s.id, s.edition_id AS editionId, s.started_at AS startedAt, s.ended_at AS endedAt,
        s.start_page AS startPage, s.end_page AS endPage, COUNT(p.page_number) AS pagesRead,
        CASE WHEN s.ended_at IS NULL THEN 0
          ELSE MAX(0, (julianday(s.ended_at) - julianday(s.started_at)) * 86400000) END AS durationMs
      FROM reading_sessions s LEFT JOIN reading_session_pages p ON p.session_id = s.id
      WHERE s.profile_id = ? AND s.ended_at IS NOT NULL AND date(s.started_at, ?) BETWEEN ? AND ?
      GROUP BY s.id ORDER BY s.started_at DESC LIMIT ?
    `).all(profileId, modifier, from, to, limit) as SessionRow[];
  }
  private pagesFor(sessionId: string): number[] {
    return (this.client.prepare(`SELECT page_number AS pageNumber FROM reading_session_pages
      WHERE session_id = ? ORDER BY visited_at ASC, page_number ASC`).all(sessionId) as Array<{pageNumber:number}>)
      .map((row) => row.pageNumber);
  }
  history(profileInput: string, fromInput: string, toInput: string, offsetInput = 0, limitInput = 50) {
    const profileId = textValue(profileInput, 'profileId'), from = dateValue(fromInput, 'from'), to = dateValue(toInput, 'to');
    if (from > to) throw new BadRequestException('from must be on or before to.');
    const modifier = timezoneModifier(offsetInput);
    if (!Number.isInteger(limitInput) || limitInput < 1 || limitInput > 100) throw new BadRequestException('limit must be between 1 and 100.');
    const sessions = this.sessionRows(profileId, modifier, from, to, limitInput).map((row) => ({ ...row, pages: this.pagesFor(row.id), durationMs: Math.round(row.durationMs) }));
    return { from, to, timezoneOffsetMinutes: offsetInput, sessions };
  }
  getById(sessionIdInput: string, profileInput: string) {
    const sessionId = textValue(sessionIdInput, 'sessionId'), profileId = textValue(profileInput, 'profileId');
    const row = this.client.prepare(`
      SELECT s.id, s.edition_id AS editionId, s.started_at AS startedAt, s.ended_at AS endedAt,
        s.start_page AS startPage, s.end_page AS endPage, COUNT(p.page_number) AS pagesRead,
        CASE WHEN s.ended_at IS NULL THEN 0 ELSE MAX(0, (julianday(s.ended_at) - julianday(s.started_at)) * 86400000) END AS durationMs
      FROM reading_sessions s LEFT JOIN reading_session_pages p ON p.session_id = s.id
      WHERE s.id = ? AND s.profile_id = ? GROUP BY s.id
    `).get(sessionId, profileId) as SessionRow | undefined;
    if (!row) throw new NotFoundException('Reading session not found.');
    return { ...row, pages: this.pagesFor(row.id), durationMs: Math.round(row.durationMs) };
  }
  summary(profileInput: string, fromInput: string, toInput: string, offsetInput = 0) {
    const profileId = textValue(profileInput, 'profileId'), from = dateValue(fromInput, 'from'), to = dateValue(toInput, 'to');
    if (from > to) throw new BadRequestException('from must be on or before to.');
    const modifier = timezoneModifier(offsetInput);
    const days = this.client.prepare(`
      SELECT date(s.started_at, ?) AS date, COUNT(DISTINCT s.id) AS sessions, COUNT(p.page_number) AS pagesRead,
        ROUND(COALESCE(SUM(MAX(0, (julianday(s.ended_at) - julianday(s.started_at)) * 86400000)), 0)) AS durationMs
      FROM reading_sessions s LEFT JOIN reading_session_pages p ON p.session_id = s.id
      WHERE s.profile_id = ? AND s.ended_at IS NOT NULL AND date(s.started_at, ?) BETWEEN ? AND ?
      GROUP BY date(s.started_at, ?) ORDER BY date ASC
    `).all(modifier, profileId, modifier, from, to, modifier) as Array<{date:string;sessions:number;pagesRead:number;durationMs:number}>;
    return { from, to, timezoneOffsetMinutes: offsetInput, days, totals: days.reduce((total, day) => ({
      sessions: total.sessions + day.sessions, pagesRead: total.pagesRead + day.pagesRead, durationMs: total.durationMs + day.durationMs,
    }), { sessions: 0, pagesRead: 0, durationMs: 0 }) };
  }
  daily(profileInput: string, dateInput?: string, offsetInput = 0) {
    const localToday = new Date(Date.now() - offsetInput * 60_000).toISOString().slice(0, 10);
    const date = dateValue(dateInput ?? localToday, 'date');
    const result = this.summary(profileInput, date, date, offsetInput);
    return { date, sessions: result.totals.sessions, pagesRead: result.totals.pagesRead, durationMs: result.totals.durationMs };
  }
}
