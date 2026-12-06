import { OptionalJwtAuthGuard } from './optional-jwt-auth.guard';

describe('OptionalJwtAuthGuard', () => {
  let guard: OptionalJwtAuthGuard;

  beforeEach(() => {
    guard = new OptionalJwtAuthGuard();
  });

  it('returns the authenticated user when a valid token is supplied', () => {
    const user = {
      id: 'user-1',
      email: 'user@example.com',
      role: 'CUSTOMER',
    };

    expect(guard.handleRequest(null, user)).toBe(user);
  });

  it('allows guest access when Passport supplies no user', () => {
    expect(guard.handleRequest(null, false)).toBe(false);
  });

  it('does not reject the request when Passport reports an authentication error', () => {
    expect(guard.handleRequest(new Error('Invalid token'), false)).toBe(false);
  });
});
