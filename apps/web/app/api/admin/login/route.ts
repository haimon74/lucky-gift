import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { createSession } from '@lucky-gift/db';
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_SECONDS,
  adminSessionCookieOptions,
  hashAdminSessionToken,
  isSameOriginAdminRequest,
} from '@/lib/admin-session';

export async function POST(request: Request) {
  if (!isSameOriginAdminRequest(request)) {
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return Response.json({ error: 'Missing credentials' }, { status: 400 });
  }
  const { username, password } = body as { username?: unknown; password?: unknown };
  if (typeof username !== 'string' || !username || typeof password !== 'string' || !password) {
    return Response.json({ error: 'Missing credentials' }, { status: 400 });
  }

  const envUser = process.env['ADMIN_USERNAME'];
  const envHash = process.env['ADMIN_PASSWORD_HASH'];
  if (!envUser?.trim() || !envHash?.trim()) {
    return Response.json({ error: 'Admin login is unavailable' }, { status: 503 });
  }
  if (username !== envUser || !await bcrypt.compare(password, envHash)) {
    return Response.json({ error: 'Invalid credentials' }, { status: 401 });
  }

  const token = randomUUID();
  try {
    await createSession(hashAdminSessionToken(token));
  } catch (error) {
    console.error('Failed to create session:', error);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }

  const response = NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
  response.cookies.set(ADMIN_SESSION_COOKIE, token, adminSessionCookieOptions(request, ADMIN_SESSION_SECONDS));
  return response;
}
