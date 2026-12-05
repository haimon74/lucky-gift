import { getAllSettings, updateSettings } from '@lucky-gift/db';
import { settingsUpdateSchema } from '@lucky-gift/shared';
import { hasAdminSession, isSameOriginAdminRequest } from '@/lib/admin-session';

export async function GET(request: Request) {
  if (!(await hasAdminSession(request))) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const settings = await getAllSettings();
    return Response.json({ settings }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('Failed to get settings:', err);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  if (!isSameOriginAdminRequest(request)) {
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }
  if (!(await hasAdminSession(request))) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = settingsUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 400 });
  }

  try {
    await updateSettings(parsed.data.settings);
    return Response.json({ updated: parsed.data.settings.length });
  } catch (err) {
    console.error('Failed to update settings:', err);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}
