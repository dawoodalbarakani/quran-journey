import { createDatabase } from '../database/database.provider';
import { AuthService } from './auth.service';

describe('AuthService device sessions', () => {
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

  it('binds refresh and access tokens to a registered device', () => {
    const account = auth.register({
      email: 'device@example.com', password: 'a-very-long-password',
      deviceId: 'device-install-001', deviceName: 'Android phone', platform: 'android',
    });
    expect(account.deviceId).toBe('device-install-001');
    expect(auth.verifyAccessToken(account.accessToken)).toMatchObject({ sub: account.user.id, deviceId: account.deviceId });
    expect(auth.listDevices(account.user.id, account.deviceId)).toMatchObject([
      { id: account.deviceId, deviceName: 'Android phone', platform: 'android', isCurrent: true },
    ]);
    const refreshed = auth.refresh(account.refreshToken);
    expect(refreshed.deviceId).toBe(account.deviceId);
  });

  it('revokes a device and immediately rejects its access and refresh tokens', () => {
    const account = auth.register({
      email: 'revoke@example.com', password: 'a-very-long-password', deviceId: 'device-install-002',
    });
    auth.revokeDevice(account.user.id, account.deviceId);
    expect(() => auth.verifyAccessToken(account.accessToken)).toThrow('device was revoked');
    expect(() => auth.refresh(account.refreshToken)).toThrow('device has been revoked');
    expect(auth.listDevices(account.user.id)).toHaveLength(0);
  });

  it('does not allow one account to revoke another account device', () => {
    const owner = auth.register({ email: 'owner@example.com', password: 'a-very-long-password' });
    const other = auth.register({ email: 'other@example.com', password: 'a-very-long-password' });
    auth.revokeDevice(other.user.id, owner.deviceId);
    expect(auth.verifyAccessToken(owner.accessToken)).toMatchObject({ sub: owner.user.id });
  });
});
