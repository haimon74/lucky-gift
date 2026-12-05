import bcrypt from 'bcryptjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSession, getSession, deleteSession } from '@lucky-gift/db';
import { POST as login } from '@/app/api/admin/login/route';
import { POST as logout } from '@/app/api/admin/logout/route';
import { GET as getSettings } from '@/app/api/settings/route';
import { POST as testEmail } from '@/app/api/admin/test-email/route';

const username = 'test-admin';
const password = 'synthetic-test-password';
const passwordHash = bcrypt.hashSync(password, 4);
const sessions = new Map<string, { expiresAt: number }>();

vi.mock('@lucky-gift/db', () => ({
  createSession: vi.fn(),
  getSession: vi.fn(),
  deleteSession: vi.fn(),
  getAllSettings: vi.fn(() => []),
  updateSettings: vi.fn(),
}));

function makeRequest(path: string, options: RequestInit = {}) {
  return new Request(`https://lucky-gift.test${path}`, options);
}

function credentials(body: unknown, origin = 'https://lucky-gift.test') {
  return makeRequest('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin },
    body: JSON.stringify(body),
  });
}

describe('admin login and logout', () => {
  beforeEach(() => {
    sessions.clear();
    vi.clearAllMocks();
    vi.stubEnv('ADMIN_USERNAME', username);
    vi.stubEnv('ADMIN_PASSWORD_HASH', passwordHash);
    vi.stubEnv('BREVO_API_KEY', '');
    vi.mocked(createSession).mockImplementation(async (id) => { sessions.set(id, { expiresAt: Date.now() + 1000 }); });
    vi.mocked(getSession).mockImplementation(async (id) => sessions.get(id) ?? null);
    vi.mocked(deleteSession).mockImplementation(async (id) => { sessions.delete(id); });
  });

  afterEach(() => vi.unstubAllEnvs());

  it.each(['ADMIN_USERNAME', 'ADMIN_PASSWORD_HASH'])('rejects logins without %s', async (setting) => {
    vi.stubEnv(setting, '');
    const response = await login(credentials({ username, password }));
    expect(response.status).toBe(503);
    expect(response.headers.has('set-cookie')).toBe(false);
    expect(createSession).not.toHaveBeenCalled();
  });

  it('rejects invalid credentials and malformed JSON values', async () => {
    expect((await login(credentials({ username, password: 'incorrect' }))).status).toBe(401);
    expect((await login(credentials({ username: 'different', password }))).status).toBe(401);
    expect((await login(credentials(null))).status).toBe(400);
    expect((await login(credentials({ username, password: 123 }))).status).toBe(400);
    expect(createSession).not.toHaveBeenCalled();
  });

  it('rejects login from another origin', async () => {
    expect((await login(credentials({ username, password }, 'https://elsewhere.invalid'))).status).toBe(403);
    expect(createSession).not.toHaveBeenCalled();
  });

  it('accepts the browser origin when Next.js uses its listener hostname in the URL', async () => {
    const request = new Request('http://localhost:3217/api/admin/login', {
      method: 'POST', headers: { Host: '127.0.0.1:3217', Origin: 'http://127.0.0.1:3217' },
      body: JSON.stringify({ username, password }),
    });
    expect((await login(request)).status).toBe(200);
  });

  it('uses a server-set cookie, stores its digest, and revokes the session on logout', async () => {
    const response = await login(credentials({ username, password }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    const setCookie = response.headers.get('set-cookie') ?? '';
    expect(setCookie).toMatch(/^lucky_gift_admin_session=[\w-]+;/);
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/Secure/i);
    expect(setCookie).toMatch(/Path=\//i);
    expect(setCookie).toMatch(/SameSite=lax/i);
    const cookie = setCookie.split(';')[0];
    expect(createSession).toHaveBeenCalledWith(expect.stringMatching(/^[a-f0-9]{64}$/));
    expect(cookie).not.toContain(vi.mocked(createSession).mock.calls[0][0]);
    expect((await getSettings(makeRequest('/api/settings', { headers: { Cookie: cookie } }))).status).toBe(200);

    const denied = await logout(makeRequest('/api/admin/logout', {
      method: 'POST', headers: { Cookie: cookie, Origin: 'https://elsewhere.invalid' },
    }));
    expect(denied.status).toBe(403);
    expect(deleteSession).not.toHaveBeenCalled();

    const revoked = await logout(makeRequest('/api/admin/logout', { method: 'POST', headers: { Cookie: cookie } }));
    expect(revoked.status).toBe(200);
    expect(revoked.headers.get('set-cookie')).toMatch(/Max-Age=0/i);
    expect((await getSettings(makeRequest('/api/settings', { headers: { Cookie: cookie } }))).status).toBe(401);
  });

  it('rejects old unhashed sessions', async () => {
    sessions.set('legacy-token', { expiresAt: Date.now() + 1000 });
    const request = makeRequest('/api/settings', { headers: { Cookie: 'lucky_gift_admin_session=legacy-token' } });
    expect((await getSettings(request)).status).toBe(401);
  });

  it('authenticates test email with the cookie without contacting a provider', async () => {
    const response = await login(credentials({ username, password }));
    const cookie = response.headers.get('set-cookie')!.split(';')[0];
    const denied = await testEmail(makeRequest('/api/admin/test-email', { method: 'POST' }));
    expect(denied.status).toBe(401);
    const accepted = await testEmail(makeRequest('/api/admin/test-email', { method: 'POST', headers: { Cookie: cookie } }));
    expect(accepted.status).toBe(200);
    expect(await accepted.json()).toMatchObject({ ok: false, step: 'config' });
  });
});
