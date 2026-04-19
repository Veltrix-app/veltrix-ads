import {
  buildSessionExpiry,
  createSessionToken,
  getSingleHeader,
  hashSessionToken,
  normalizeEmail,
} from './auth-session';

describe('auth-session helpers', () => {
  it('normalizes email and hashes tokens deterministically', () => {
    expect(normalizeEmail(' Founder@Veltrix.io ')).toBe('founder@veltrix.io');
    expect(hashSessionToken('token-123')).toBe(
      '034192845dc489deca291f9f5ae0bb8e5472c991020bf64b3ebc6dec5a1d7e47',
    );
    expect(hashSessionToken('token-123')).toBe(hashSessionToken('token-123'));
  });

  it('creates url-safe session tokens', () => {
    const token = createSessionToken();

    expect(token).toHaveLength(43);
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it('rejects duplicate header values', () => {
    expect(getSingleHeader(undefined)).toBeUndefined();
    expect(getSingleHeader('single-value')).toBe('single-value');
    expect(getSingleHeader(['single-value'])).toBe('single-value');
    expect(getSingleHeader(['first', 'second'])).toBeUndefined();
  });

  it('creates a 30 day expiry window', () => {
    const now = new Date('2026-04-19T08:00:00.000Z');
    expect(buildSessionExpiry(now).toISOString()).toBe(
      '2026-05-19T08:00:00.000Z',
    );
  });
});
