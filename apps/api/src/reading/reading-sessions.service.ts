import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';

const textValue = (value: string, field: string) => {
  if (typeof value !== 'string' || !value.trim() || value.length > 128) throw new BadRequestException(`${field} is invalid.`);
  return value.trim();
};
const pageValue = (value: number) => {
  if (!Number.isInteger(value) || value < 1 || value > 604) throw new BadRequestException('pageNumber must be between 1 and 604.');
  return value;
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
    this.client.prepare(`INSERT INTO reading_sessions(id,profile_id,edition_id,started_at,start_page,end_page)
      VALUES(?,?,?,?,?,?)`).run(id, profileId, editionId, startedAt, pageNumber, pageNumber);
    this.visit(id, pageNumber, profileId);
    return { id, profileId, editionId, startedAt, startPage: pageNumber, endPage: pageNumber };
  }

  visit(sessionIdInput: string, pageInput: number, profileInput = 'default') {
    const sessionId = textValue(sessionIdInput, 'sessionId');
    const pageNumber = pageValue(pageInput);
    const profileId = textValue(profileInput, 'profileId');
    const session = this.client.prepare('SELECT id FROM reading_sessions WHERE id = ? AND profile_id = ? AND ended_at IS NULL').get(sessionId, profileId);
    if (!session) throw new NotFoundException('Active reading session not found.');
    const visitedAt = new Date().toISOString();
    this.client.prepare('INSERT INTO reading_session_pages(session_id,page_number,visited_at) VALUES(?,?,?) ON CONFLICT(session_id,page_number) DO UPDATE SET visited_at=excluded.visited_at')
      .run(sessionId, pageNumber, visitedAt);
    this.client.prepare('UPDATE reading_sessions SET end_page = ? WHERE id = ?').run(pageNumber, sessionId);
    return { sessionId, pageNumber, visitedAt };
  }

  finish(sessionIdInput: string, profileInput = 'default') {
    const sessionId = textValue(sessionIdInput, 'sessionId');
    const profileId = textValue(profileInput, 'profileId');
    const endedAt = new Date().toISOString();
    const result = this.client.prepare('UPDATE reading_sessions SET ended_at = ? WHERE id = ? AND profile_id = ? AND ended_at IS NULL').run(endedAt, sessionId, profileId);
    if (!result.changes) throw new NotFoundException('Active reading session not found.');
    return { sessionId, endedAt };
  }

  daily(profileInput: string, dateInput?: string) {
    const profileId = textValue(profileInput, 'profileId');
    const date = dateInput ?? new Date().toISOString().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) throw new BadRequestException('date must use YYYY-MM-DD.');
    const rows = this.client.prepare(`
      SELECT s.id, s.started_at AS startedAt, s.ended_at AS endedAt,
        COUNT(p.page_number) AS pagesRead,
        MAX(0, (julianday(s.ended_at) - julianday(s.started_at)) * 86400000) AS durationMs
      FROM reading_sessions s LEFT JOIN reading_session_pages p ON p.session_id = s.id
      WHERE s.profile_id = ? AND s.ended_at IS NOT NULL
        AND date(s.started_at) = ?
      GROUP BY s.id ORDER BY s.started_at
    `).all(profileId, date) as Array<{id:string;startedAt:string;endedAt:string;pagesRead:number;durationMs:number}>;
    return { date, sessions: rows.length, pagesRead: rows.reduce((sum, row) => sum + row.pagesRead, 0),
      durationMs: Math.round(rows.reduce((sum, row) => sum + row.durationMs, 0)) };
  }
}
