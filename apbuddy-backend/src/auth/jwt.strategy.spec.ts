import { cookieExtractor } from './jwt.strategy';

describe('cookieExtractor', () => {
  it('returns token from cookie', () => {
    const req: any = { cookies: { auth_token: 'token123' } };
    expect(cookieExtractor(req)).toBe('token123');
  });

  it('returns null when cookie missing', () => {
    const req: any = { cookies: {} };
    expect(cookieExtractor(req)).toBeNull();
  });
});
