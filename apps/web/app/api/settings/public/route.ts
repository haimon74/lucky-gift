import { getMaxRecipients, isPaymentsEnabled } from '@/lib/settings-cache';

export async function GET() {
  return Response.json({
    max_recipients: await getMaxRecipients(),
    payments_enabled: await isPaymentsEnabled(),
  });
}
