import { NextResponse } from 'next/server';
import { deleteSession } from '@lucky-gift/db';
import {
  ADMIN_SESSION_COOKIE,
  adminSessionCookieOptions,
  getAdminSessionToken,
  hashAdminSessionToken,
  isSameOriginAdminRequest,
} from '@/lib/admin-session';

export async function POST(request: Request) {
  if (!isSameOriginAdminRequest(request)) {
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }

  const token = getAdminSessionToken(request);
  if (token) {
    try {
      await deleteSession(hashAdminSessionToken(token));
    } catch (error) {
      console.error('Failed to revoke session:', error);
      return Response.json({ error: 'Unable to log out' }, { status: 500 });
    }
  }

  const response = NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
  response.cookies.set(ADMIN_SESSION_COOKIE, '', adminSessionCookieOptions(request, 0));
  return response;
}
