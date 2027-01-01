import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { createDatabase } from '../database/database.provider';
import { AuthService } from './auth.service';
import { AuthGuard } from './auth.guard';

describe('AuthGuard', () => {
  const previousSecret = process.env.JWT_ACCESS_SECRET;
  let handle: ReturnType<typeof createDatabase>;
  let auth: AuthService;
  let guard: AuthGuard;
  beforeEach(() => {
    process.env.JWT_ACCESS_SECRET = 'test-secret-that-is-at-least-32-characters-long';
    handle = createDatabase(':memory:');
    auth = new AuthService(handle.client);
    guard = new AuthGuard(auth);
  });
  afterEach(() => {
    handle.client.close();
    if (previousSecret === undefined) delete process.env.JWT_ACCESS_SECRET;
    else process.env.JWT_ACCESS_SECRET = previousSecret;
  });

  const context = (authorization?: string) => ({
    switchToHttp: () => ({ getRequest: () => ({ headers: { authorization } }) }),
  }) as unknown as ExecutionContext;

  it('rejects missing and invalid bearer tokens', () => {
    expect(() => guard.canActivate(context())).toThrow(UnauthorizedException);
    expect(() => guard.canActivate(context('Bearer invalid'))).toThrow(UnauthorizedException);
  });

  it('attaches the verified account identity to the request', () => {
    const account = auth.register({ email: 'reader@example.com', password: 'a-very-long-password' });
    const request = { headers: { authorization: `Bearer ${account.accessToken}` } };
    const ctx = { switchToHttp: () => ({ getRequest: () => request }) } as unknown as ExecutionContext;
    expect(guard.canActivate(ctx)).toBe(true);
    expect(request).toHaveProperty('user', { sub: account.user.id, email: account.user.email, deviceId: account.deviceId });
  });
});
