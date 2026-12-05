import { createHash } from 'node:crypto';
import { getSession } from '@lucky-gift/db';

export const ADMIN_SESSION_COOKIE = 'lucky_gift_admin_session';
export const ADMIN_SESSION_SECONDS = 24 * 60 * 60;

export function adminSessionCookieOptions(request: Request, maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production' || new URL(request.url).protocol === 'https:',
    sameSite: 'lax' as const,
    path: '/',
    maxAge,
  };
}

export function getAdminSessionToken(request: Request): string | null {
  const prefix = `${ADMIN_SESSION_COOKIE}=`;
  const cookie = request.headers.get('cookie')?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix));
  const token = cookie?.slice(prefix.length);
  if (token) return token;

  const authorization = request.headers.get('authorization');
  return authorization?.startsWith('Bearer ') ? authorization.slice(7).trim() || null : null;
}

export function hashAdminSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export async function hasAdminSession(request: Request): Promise<boolean> {
  const token = getAdminSessionToken(request);
  return token !== null && Boolean(await getSession(hashAdminSessionToken(token)));
}

export function isSameOriginAdminRequest(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (origin !== null) {
    const url = new URL(request.url);
    // Next.js can normalize request.url to its listener name. Host retains the browser's destination.
    const host = request.headers.get('host') ?? url.host;
    return origin === `${url.protocol}//${host}`;
  }

  const site = request.headers.get('sec-fetch-site');
  return site !== 'cross-site' && site !== 'same-site';
}
