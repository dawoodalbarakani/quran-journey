import { BadRequestException, Injectable } from '@nestjs/common';
import Database from 'better-sqlite3';
import { publishReadingChange } from './reading-change-feed';

const DEFAULT_GOALS = { targetPages: 5, targetMinutes: 15 };
const validTarget = (value: number, field: string, max: number) => {
  if (!Number.isInteger(value) || value < 1 || value > max) throw new BadRequestException(`${field} must be an integer between 1 and ${max}.`);
  return value;
};

@Injectable()
export class ReadingGoalsService {
  constructor(private readonly client: Database.Database) {}
  get(profileId: string) {
    const profile = profileId?.trim();
    if (!profile || profile.length > 128) throw new BadRequestException('profileId is invalid.');
    const row = this.client.prepare(`SELECT target_pages AS targetPages, target_minutes AS targetMinutes,
      updated_at AS updatedAt FROM reading_goals WHERE profile_id = ?`).get(profile) as
      { targetPages: number; targetMinutes: number; updatedAt: string } | undefined;
    return { profileId: profile, ...DEFAULT_GOALS, ...row };
  }
  save(profileId: string, input: { targetPages: number; targetMinutes: number }) {
    const profile = profileId?.trim();
    if (!profile || profile.length > 128) throw new BadRequestException('profileId is invalid.');
    const targetPages = validTarget(input?.targetPages, 'targetPages', 604);
    const targetMinutes = validTarget(input?.targetMinutes, 'targetMinutes', 1440);
    const updatedAt = new Date().toISOString();
    this.client.transaction(() => {
      this.client.prepare(`INSERT INTO reading_goals(profile_id,target_pages,target_minutes,updated_at) VALUES(?,?,?,?)
        ON CONFLICT(profile_id) DO UPDATE SET target_pages=excluded.target_pages,
        target_minutes=excluded.target_minutes,updated_at=excluded.updated_at`)
        .run(profile, targetPages, targetMinutes, updatedAt);
      publishReadingChange(this.client, profile, 'goals.save', { targetPages, targetMinutes, updatedAt });
    })();
    return { profileId: profile, targetPages, targetMinutes, updatedAt };
  }
}
