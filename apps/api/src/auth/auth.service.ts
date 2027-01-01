import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import Database from 'better-sqlite3';
import { createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual, createHash } from 'node:crypto';

const ACCESS_TTL_SECONDS = 15 * 60;
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;
type UserRow = { id: string; email: string; displayName: string; passwordHash?: string; createdAt: string };
type DeviceInput = { deviceId?: string; deviceName?: string; platform?: string };
type DeviceRow = { id: string; userId: string; revokedAt: string | null };

@Injectable()
export class AuthService {
  constructor(private readonly client: Database.Database) {}

  register(input: { email: string; password: string; displayName?: string } & DeviceInput) {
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
    return this.issue(id, email, displayName, input);
  }

  login(input: { email: string; password: string } & DeviceInput) {
    const email = this.email(input?.email);
    if (typeof input?.password !== 'string' || input.password.length > 256) throw new UnauthorizedException('Invalid email or password.');
    const user = this.client.prepare(`SELECT id,email,display_name AS displayName,password_hash AS passwordHash,created_at AS createdAt
      FROM users WHERE email=? COLLATE NOCASE`).get(email) as UserRow | undefined;
    if (!user || !this.verifyPassword(input.password, user.passwordHash ?? '')) throw new UnauthorizedException('Invalid email or password.');
    return this.issue(user.id, user.email, user.displayName, input);
  }

  refresh(rawToken: string) {
    if (typeof rawToken !== 'string' || rawToken.length < 32 || rawToken.length > 256) throw new UnauthorizedException('Refresh token is invalid.');
    const tokenHash = this.hashToken(rawToken);
    const record = this.client.prepare(`SELECT t.id,t.user_id AS userId,t.device_id AS deviceId,t.expires_at AS expiresAt,
      t.revoked_at AS revokedAt,t.replaced_by AS replacedBy,u.email,u.display_name AS displayName
      FROM auth_refresh_tokens t JOIN users u ON u.id=t.user_id WHERE t.token_hash=?`)
      .get(tokenHash) as {id:string;userId:string;deviceId:string|null;expiresAt:string;revokedAt:string|null;replacedBy:string|null;email:string;displayName:string}|undefined;
    if (!record) throw new UnauthorizedException('Refresh token is invalid or expired.');
    if (record.revokedAt) {
      if (record.replacedBy) {
        this.client.prepare('UPDATE auth_refresh_tokens SET revoked_at=? WHERE user_id=? AND revoked_at IS NULL')
          .run(new Date().toISOString(), record.userId);
        throw new UnauthorizedException('Refresh token reuse detected. Sign in again.');
      }
      throw new UnauthorizedException('Refresh token is invalid or expired.');
    }
    if (record.deviceId) {
      const device = this.client.prepare('SELECT revoked_at AS revokedAt FROM user_devices WHERE id=? AND user_id=?')
        .get(record.deviceId, record.userId) as {revokedAt:string|null}|undefined;
      if (!device || device.revokedAt) throw new UnauthorizedException('This device has been revoked. Sign in again.');
      this.client.prepare('UPDATE user_devices SET last_seen_at=? WHERE id=?').run(new Date().toISOString(), record.deviceId);
    }
    if (Date.parse(record.expiresAt) <= Date.now()) {
      this.client.prepare('UPDATE auth_refresh_tokens SET revoked_at=? WHERE id=?').run(new Date().toISOString(), record.id);
      throw new UnauthorizedException('Refresh token is invalid or expired.');
    }
    return this.rotate(record);
  }

  logout(rawToken: string): { success: true } {
    if (typeof rawToken === 'string' && rawToken.length <= 256) {
      const now = new Date().toISOString();
      const token = this.client.prepare('SELECT user_id AS userId,device_id AS deviceId FROM auth_refresh_tokens WHERE token_hash=?')
        .get(this.hashToken(rawToken)) as {userId:string;deviceId:string|null}|undefined;
      if (token?.deviceId) {
        this.client.transaction(() => {
          this.client.prepare('UPDATE user_devices SET revoked_at=? WHERE id=? AND user_id=? AND revoked_at IS NULL')
            .run(now, token.deviceId, token.userId);
          this.client.prepare('UPDATE auth_refresh_tokens SET revoked_at=? WHERE device_id=? AND user_id=? AND revoked_at IS NULL')
            .run(now, token.deviceId, token.userId);
        })();
      } else {
        this.client.prepare('UPDATE auth_refresh_tokens SET revoked_at=? WHERE token_hash=? AND revoked_at IS NULL')
          .run(now, this.hashToken(rawToken));
      }
    }
    return { success: true };
  }

  listDevices(userId: string, currentDeviceId?: string) {
    const devices = this.client.prepare(`SELECT id,device_name AS deviceName,platform,created_at AS createdAt,
      last_seen_at AS lastSeenAt FROM user_devices WHERE user_id=? AND revoked_at IS NULL ORDER BY last_seen_at DESC`)
      .all(userId) as Array<{id:string;deviceName:string;platform:string;createdAt:string;lastSeenAt:string}>;
    return devices.map((device) => ({ ...device, isCurrent: device.id === currentDeviceId }));
  }

  revokeDevice(userId: string, deviceId: string): { success: true } {
    const now = new Date().toISOString();
    this.client.transaction(() => {
      this.client.prepare('UPDATE user_devices SET revoked_at=? WHERE id=? AND user_id=? AND revoked_at IS NULL')
        .run(now, deviceId, userId);
      this.client.prepare('UPDATE auth_refresh_tokens SET revoked_at=? WHERE device_id=? AND user_id=? AND revoked_at IS NULL')
        .run(now, deviceId, userId);
    })();
    return { success: true };
  }

  verifyAccessToken(token: string): { sub: string; email: string; deviceId?: string } {
    const secret = this.secret();
    const parts = token.split('.');
    if (parts.length !== 3) throw new UnauthorizedException('Access token is invalid.');
    let actual: Buffer;
    try { actual = Buffer.from(parts[2], 'base64url'); } catch { throw new UnauthorizedException('Access token is invalid.'); }
    const expected = createHmac('sha256', secret).update(`${parts[0]}.${parts[1]}`).digest();
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new UnauthorizedException('Access token is invalid.');
    try {
      const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {sub?:string;email?:string;exp?:number;deviceId?:string};
      if (!payload.sub || !payload.email || !payload.exp || payload.exp <= Math.floor(Date.now()/1000)) throw new Error('expired');
      if (payload.deviceId) {
        const active = this.client.prepare('SELECT 1 FROM user_devices WHERE id=? AND user_id=? AND revoked_at IS NULL')
          .get(payload.deviceId, payload.sub);
        if (!active) throw new Error('device revoked');
      }
      return { sub: payload.sub, email: payload.email, ...(payload.deviceId ? { deviceId: payload.deviceId } : {}) };
    } catch { throw new UnauthorizedException('Access token is invalid, expired, or its device was revoked.'); }
  }

  private issue(userId: string, email: string, displayName: string, device: DeviceInput = {}) {
    const now = new Date().toISOString();
    let deviceId = typeof device.deviceId === 'string' && /^[A-Za-z0-9._:-]{8,128}$/.test(device.deviceId)
      ? device.deviceId : randomUUID();
    const existing = this.client.prepare('SELECT id,user_id AS userId,revoked_at AS revokedAt FROM user_devices WHERE id=?')
      .get(deviceId) as DeviceRow | undefined;
    if (existing && existing.userId !== userId) throw new UnauthorizedException('Device identifier is already registered to another account.');
    if (existing?.revokedAt) deviceId = randomUUID();
    const deviceName = typeof device.deviceName === 'string' && device.deviceName.trim()
      ? device.deviceName.trim().slice(0, 100) : 'Quran Journey device';
    const platform = ['android','ios','web'].includes(device.platform ?? '') ? device.platform! : 'unknown';
    this.client.prepare(`INSERT INTO user_devices(id,user_id,device_name,platform,created_at,last_seen_at,revoked_at)
      VALUES(?,?,?,?,?,?,NULL) ON CONFLICT(id) DO UPDATE SET device_name=excluded.device_name,
      platform=excluded.platform,last_seen_at=excluded.last_seen_at WHERE user_devices.user_id=excluded.user_id`)
      .run(deviceId, userId, deviceName, platform, now, now);
    const refreshToken = randomBytes(48).toString('base64url');
    const expiresAt = new Date(Date.now() + REFRESH_TTL_MS).toISOString();
    this.client.prepare('INSERT INTO auth_refresh_tokens(id,user_id,device_id,token_hash,expires_at,created_at) VALUES(?,?,?,?,?,?)')
      .run(randomUUID(), userId, deviceId, this.hashToken(refreshToken), expiresAt, now);
    return { accessToken: this.accessToken(userId, email, deviceId), refreshToken, tokenType: 'Bearer',
      expiresIn: ACCESS_TTL_SECONDS, deviceId, user: { id: userId, email, displayName } };
  }

  private rotate(record: {id:string;userId:string;deviceId:string|null;email:string;displayName:string}) {
    const next = randomBytes(48).toString('base64url');
    const id = randomUUID(), now = new Date(), expiresAt = new Date(now.getTime() + REFRESH_TTL_MS).toISOString();
    this.client.transaction(() => {
      const changed = this.client.prepare('UPDATE auth_refresh_tokens SET revoked_at=?,replaced_by=? WHERE id=? AND revoked_at IS NULL')
        .run(now.toISOString(), id, record.id).changes;
      if (!changed) throw new UnauthorizedException('Refresh token was already used.');
      this.client.prepare('INSERT INTO auth_refresh_tokens(id,user_id,device_id,token_hash,expires_at,created_at) VALUES(?,?,?,?,?,?)')
        .run(id, record.userId, record.deviceId, this.hashToken(next), expiresAt, now.toISOString());
    })();
    return { accessToken: this.accessToken(record.userId, record.email, record.deviceId ?? undefined), refreshToken: next,
      tokenType: 'Bearer', expiresIn: ACCESS_TTL_SECONDS, deviceId: record.deviceId,
      user: { id: record.userId, email: record.email, displayName: record.displayName } };
  }

  private accessToken(userId: string, email: string, deviceId?: string) {
    const now = Math.floor(Date.now()/1000);
    const header = Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url');
    const payload = Buffer.from(JSON.stringify({sub:userId,email,iat:now,exp:now+ACCESS_TTL_SECONDS,...(deviceId ? {deviceId} : {})})).toString('base64url');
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
