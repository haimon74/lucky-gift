/**
 * POST /api/admin/test-email
 * Sends a test email to the configured from-address using the gift email transport.
 * Protected — requires a valid admin session token.
 */
import { hasAdminSession, isSameOriginAdminRequest } from '@/lib/admin-session';
import { sendBrevoEmail } from '@/lib/email';

export async function POST(request: Request) {
  if (!isSameOriginAdminRequest(request)) {
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }
  if (!(await hasAdminSession(request))) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const result = await sendBrevoEmail((from) => ({
    to: { name: 'Admin', address: from.address },
    subject: '✅ Lucky Gift — Email Test',
    html: `
      <div style="font-family:sans-serif;padding:24px;background:#0a0a0f;color:#f5f5f0;">
        <h2 style="color:#f0c040;">🍀 Lucky Gift email test</h2>
        <p>If you received this, Brevo is configured correctly.</p>
      </div>
    `,
  }));
  return Response.json(result);
}
