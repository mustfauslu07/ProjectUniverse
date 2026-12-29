import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export const rabiaPreviewCookieName = 'pu_rabia_preview';

const SESSION_SECONDS = 60 * 60;

export function verifyRabiaPreviewPassword(password: string): boolean {
  const record = process.env.RABIA_PREVIEW_PASSWORD_HASH;
  if (!record || Buffer.byteLength(password, 'utf8') > 72) return false;

  const [saltHex, hashHex] = record.split(':');
  if (!/^[a-f0-9]{32}$/i.test(saltHex ?? '') || !/^[a-f0-9]{128}$/i.test(hashHex ?? '')) return false;

  try {
    const expected = Buffer.from(hashHex, 'hex');
    const actual = scryptSync(password, Buffer.from(saltHex, 'hex'), expected.length, {
      N: 2 ** 14,
      r: 8,
      p: 1,
      maxmem: 64 * 1024 * 1024,
    });
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function createRabiaPreviewSessionToken(): string {
  const secret = process.env.RABIA_PREVIEW_SESSION_SECRET;
  if (!secret) throw new Error('Rabia preview session signing is not configured.');

  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  const nonce = randomBytes(24).toString('base64url');
  const payload = `${expiresAt}.${nonce}`;
  const signature = createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

export function hasRabiaPreviewAccess(token?: string): boolean {
  const secret = process.env.RABIA_PREVIEW_SESSION_SECRET;
  if (!secret || !token) return false;

  const parts = token.split('.');
  if (parts.length !== 3) return false;

  const [expiresText, nonce, signature] = parts;
  if (!/^\\d{10}$/.test(expiresText) || !/^[A-Za-z0-9_-]{32}$/.test(nonce) || !/^[A-Za-z0-9_-]{43}$/.test(signature)) {
    return false;
  }

  const expiresAt = Number(expiresText);
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= now || expiresAt > now + SESSION_SECONDS + 5) return false;

  const payload = `${expiresText}.${nonce}`;
  const expected = createHmac('sha256', secret).update(payload).digest();
  const actual = Buffer.from(signature, 'base64url');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
