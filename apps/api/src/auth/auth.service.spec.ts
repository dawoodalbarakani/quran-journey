import { createDatabase } from '../database/database.provider';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let handle: ReturnType<typeof createDatabase>;
  let auth: AuthService;
  const previousSecret = process.env.JWT_ACCESS_SECRET;
  beforeEach(() => {
    process.env.JWT_ACCESS_SECRET = 'test-secret-that-is-at-least-32-characters-long';
    handle = createDatabase(':memory:');
    auth = new AuthService(handle.client);
  });
  afterEach(() => {
    handle.client.close();
    if (previousSecret === undefined) delete process.env.JWT_ACCESS_SECRET;
    else process.env.JWT_ACCESS_SECRET = previousSecret;
  });

  it('registers an account and verifies its signed access token', () => {
    const result = auth.register({email:'Reader@Example.com',password:'a-very-long-password',displayName:'Reader'});
    expect(result.user).toMatchObject({email:'reader@example.com',displayName:'Reader'});
    expect(auth.verifyAccessToken(result.accessToken)).toMatchObject({sub:result.user.id,email:'reader@example.com'});
    expect(handle.client.prepare('SELECT password_hash AS hash FROM users').get()).not.toMatchObject({hash:'a-very-long-password'});
  });
  it('rejects duplicate emails and weak passwords', () => {
    auth.register({email:'reader@example.com',password:'a-very-long-password'});
    expect(() => auth.register({email:'READER@example.com',password:'another-long-password'})).toThrow('already exists');
    expect(() => auth.register({email:'new@example.com',password:'short'})).toThrow('12 and 256');
  });
  it('logs in case-insensitively and rejects invalid credentials', () => {
    auth.register({email:'reader@example.com',password:'a-very-long-password'});
    expect(auth.login({email:'READER@example.com',password:'a-very-long-password'}).user.email).toBe('reader@example.com');
    expect(() => auth.login({email:'reader@example.com',password:'wrong-password'})).toThrow('Invalid email or password');
  });
  it('rotates refresh tokens and rejects replay while revoking the active session', () => {
    const initial = auth.register({email:'reader@example.com',password:'a-very-long-password'});
    const rotated = auth.refresh(initial.refreshToken);
    expect(rotated.refreshToken).not.toBe(initial.refreshToken);
    expect(() => auth.refresh(initial.refreshToken)).toThrow('reuse detected');
    expect(() => auth.refresh(rotated.refreshToken)).toThrow('invalid or expired');
  });
  it('revokes refresh tokens on logout and rejects expired access tokens', () => {
    const initial = auth.register({email:'reader@example.com',password:'a-very-long-password'});
    auth.logout(initial.refreshToken);
    expect(() => auth.refresh(initial.refreshToken)).toThrow('invalid or expired');
    expect(() => auth.verifyAccessToken(initial.accessToken)).toThrow('device was revoked');
    jest.useFakeTimers().setSystemTime(Date.now() + 16 * 60 * 1000);
    try { expect(() => auth.verifyAccessToken(initial.accessToken)).toThrow('invalid or expired'); }
    finally { jest.useRealTimers(); }
  });
});
