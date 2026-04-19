import { createHash, randomBytes } from 'node:crypto';

export const SESSION_HEADER = 'x-veltrix-session-token';
export const SESSION_TTL_DAYS = 30;

export function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

export function createSessionToken() {
  return randomBytes(32).toString('base64url');
}

export function hashSessionToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export function getSingleHeader(value: string | string[] | undefined) {
  if (Array.isArray(value)) {
    return value.length === 1 ? value[0] : undefined;
  }

  return value;
}

export function buildSessionExpiry(now = new Date()) {
  const expiresAt = new Date(now);
  expiresAt.setUTCDate(expiresAt.getUTCDate() + SESSION_TTL_DAYS);
  return expiresAt;
}
