import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import Database from 'better-sqlite3';
import { createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual, createHash } from 'node:crypto';

const ACCESS_TTL_SECONDS = 15 * 60;
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;
type UserRow = { id: string; email: string; displayName: string; passwordHash?: string; createdAt: string };

@Injectable()
export class AuthService {
  constructor(private readonly client: Database.Database) {}

  register(input: { email: string; password: string; displayName?: string }) {
    const email = this.email(input?.email);
    const password = this.password(input?.password);
    const displayName = typeof input?.displayName === 'string' && input.displayName.trim()
      ? input.displayName.trim().slice(0, 80) : email.split('@')[0];
    const id = randomUUID();
    const now = new Date().toISOString();
    const passwordHash = this.hashPassword(password);
    try {
      this.client.prepare('INSERT INTO users(id,email,display_name,password_hash,created_at,updated_at) VALUES(?,?,?,?,?,?)')
        .run(id, email, displayName, passwordHash, now, now);
    } catch (error) {
      if (typeof error === 'object' && error !== null && 'message' in error && String(error.message).includes('UNIQUE')) throw new BadRequestException('An account with this email already exists.');
      throw error;
    }
    return this.issue(id, email, displayName);
  }

  login(input: { email: string; password: string }) {
    const email = this.email(input?.email);
    if (typeof input?.password !== 'string' || input.password.length > 256) throw new UnauthorizedException('Invalid email or password.');
    const user = this.client.prepare(`SELECT id,email,display_name AS displayName,password_hash AS passwordHash,created_at AS createdAt
      FROM users WHERE email=? COLLATE NOCASE`).get(email) as UserRow | undefined;
    if (!user || !this.verifyPassword(input.password, user.passwordHash ?? '')) throw new UnauthorizedException('Invalid email or password.');
    return this.issue(user.id, user.email, user.displayName);
  }

  refresh(rawToken: string) {
    if (typeof rawToken !== 'string' || rawToken.length < 32 || rawToken.length > 256) throw new UnauthorizedException('Refresh token is invalid.');
    const tokenHash = this.hashToken(rawToken);
    const record = this.client.prepare(`SELECT t.id,t.user_id AS userId,t.expires_at AS expiresAt,t.revoked_at AS revokedAt,t.replaced_by AS replacedBy,
      u.email,u.display_name AS displayName FROM auth_refresh_tokens t JOIN users u ON u.id=t.user_id
      WHERE t.token_hash=?`).get(tokenHash) as {id:string;userId:string;expiresAt:string;revokedAt:string|null;replacedBy:string|null;email:string;displayName:string}|undefined;
    if (!record) throw new UnauthorizedException('Refresh token is invalid or expired.');
    if (record.revokedAt) {
      if (record.replacedBy) {
        this.client.prepare('UPDATE auth_refresh_tokens SET revoked_at=? WHERE user_id=? AND revoked_at IS NULL')
          .run(new Date().toISOString(), record.userId);
        throw new UnauthorizedException('Refresh token reuse detected. Sign in again.');
      }
      throw new UnauthorizedException('Refresh token is invalid or expired.');
    }
    if (Date.parse(record.expiresAt) <= Date.now()) {
      this.client.prepare('UPDATE auth_refresh_tokens SET revoked_at=? WHERE id=?').run(new Date().toISOString(), record.id);
      throw new UnauthorizedException('Refresh token is invalid or expired.');
    }
    return this.rotate(record);
  }

  logout(rawToken: string): { success: true } {
    if (typeof rawToken === 'string' && rawToken.length <= 256) {
      this.client.prepare('UPDATE auth_refresh_tokens SET revoked_at=? WHERE token_hash=? AND revoked_at IS NULL')
        .run(new Date().toISOString(), this.hashToken(rawToken));
    }
    return { success: true };
  }

  verifyAccessToken(token: string): { sub: string; email: string } {
    const secret = this.secret();
    const parts = token.split('.');
    if (parts.length !== 3) throw new UnauthorizedException('Access token is invalid.');
    const expected = createHmac('sha256', secret).update(`${parts[0]}.${parts[1]}`).digest();
    let actual: Buffer;
    try { actual = Buffer.from(parts[2], 'base64url'); } catch { throw new UnauthorizedException('Access token is invalid.'); }
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new UnauthorizedException('Access token is invalid.');
    try {
      const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {sub?:string;email?:string;exp?:number};
      if (!payload.sub || !payload.email || !payload.exp || payload.exp <= Math.floor(Date.now()/1000)) throw new Error('expired');
      return { sub: payload.sub, email: payload.email };
    } catch { throw new UnauthorizedException('Access token is invalid or expired.'); }
  }

  private issue(userId: string, email: string, displayName: string) {
    const refreshToken = randomBytes(48).toString('base64url');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + REFRESH_TTL_MS).toISOString();
    this.client.prepare('INSERT INTO auth_refresh_tokens(id,user_id,token_hash,expires_at,created_at) VALUES(?,?,?,?,?)')
      .run(randomUUID(), userId, this.hashToken(refreshToken), expiresAt, now.toISOString());
    return { accessToken: this.accessToken(userId, email), refreshToken, tokenType: 'Bearer',
      expiresIn: ACCESS_TTL_SECONDS, user: { id: userId, email, displayName } };
  }

  private rotate(record: {id:string;userId:string;email:string;displayName:string}) {
    const next = randomBytes(48).toString('base64url');
    const id = randomUUID(), now = new Date(), expiresAt = new Date(now.getTime() + REFRESH_TTL_MS).toISOString();
    this.client.transaction(() => {
      const changed = this.client.prepare('UPDATE auth_refresh_tokens SET revoked_at=?,replaced_by=? WHERE id=? AND revoked_at IS NULL')
        .run(now.toISOString(), id, record.id).changes;
      if (!changed) throw new UnauthorizedException('Refresh token was already used.');
      this.client.prepare('INSERT INTO auth_refresh_tokens(id,user_id,token_hash,expires_at,created_at) VALUES(?,?,?,?,?)')
        .run(id, record.userId, this.hashToken(next), expiresAt, now.toISOString());
    })();
    return { accessToken: this.accessToken(record.userId, record.email), refreshToken: next,
      tokenType: 'Bearer', expiresIn: ACCESS_TTL_SECONDS,
      user: { id: record.userId, email: record.email, displayName: record.displayName } };
  }

  private accessToken(userId: string, email: string) {
    const now = Math.floor(Date.now()/1000);
    const header = Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url');
    const payload = Buffer.from(JSON.stringify({sub:userId,email,iat:now,exp:now+ACCESS_TTL_SECONDS})).toString('base64url');
    const unsigned = `${header}.${payload}`;
    return `${unsigned}.${createHmac('sha256',this.secret()).update(unsigned).digest('base64url')}`;
  }
  private secret() {
    const value = process.env.JWT_ACCESS_SECRET;
    if (!value || value.length < 32) throw new Error('JWT_ACCESS_SECRET must be configured with at least 32 characters.');
    return value;
  }
  private email(value: string) {
    if (typeof value !== 'string' || value.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) throw new BadRequestException('A valid email address is required.');
    return value.trim().toLowerCase();
  }
  private password(value: string) {
    if (typeof value !== 'string' || value.length < 12 || value.length > 256) throw new BadRequestException('Password must contain between 12 and 256 characters.');
    return value;
  }
  private hashPassword(value: string) {
    const salt = randomBytes(16);
    const hash = scryptSync(value, salt, 64, {N: 16384, r: 8, p: 1});
    return `scrypt:${salt.toString('base64url')}:${hash.toString('base64url')}`;
  }
  private verifyPassword(value: string, encoded: string) {
    const [scheme,saltText,hashText] = encoded.split(':');
    if (scheme !== 'scrypt' || !saltText || !hashText) return false;
    const expected = Buffer.from(hashText,'base64url');
    const actual = scryptSync(value, Buffer.from(saltText,'base64url'), expected.length, {N:16384,r:8,p:1});
    return expected.length === actual.length && timingSafeEqual(expected,actual);
  }
  private hashToken(value: string) { return createHash('sha256').update(value).digest('hex'); }
}
