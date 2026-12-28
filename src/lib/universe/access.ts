import { createHash } from 'node:crypto';

export function hashAccessToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

export function accessCookieName(publicSlug: string): string {
  const safeSlug = publicSlug.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 80);
  return `pu_access_${safeSlug}`;
}

export function openingCookieName(publicSlug: string): string {
  const safeSlug = publicSlug.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 80);
  return `pu_open_${safeSlug}`;
}
