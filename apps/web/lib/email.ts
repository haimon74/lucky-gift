/**
 * Brevo (Sendinblue) email helper.
 * Import only in server-side code (API routes).
 */
import { getSettingValue } from './settings-cache';

const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email';
const BREVO_SMTP_HOST = 'smtp-relay.brevo.com';

interface EmailAddress {
  name: string;
  address: string;
}

interface BrevoEmail {
  to: EmailAddress;
  replyTo?: EmailAddress;
  subject: string;
  html: string;
}

export async function sendBrevoEmail(buildEmail: (from: EmailAddress) => BrevoEmail) {
  const smtpUser = process.env['BREVO_SMTP_USER']?.trim();
  const smtpKey = process.env['BREVO_SMTP_KEY']?.trim();
  const apiKey = process.env['BREVO_API_KEY']?.trim();

  if (Boolean(smtpUser) !== Boolean(smtpKey)) {
    return { ok: false, step: 'config', error: 'Set both BREVO_SMTP_USER and BREVO_SMTP_KEY' };
  }
  const config = smtpUser && smtpKey
    ? { type: 'smtp' as const, user: smtpUser, pass: smtpKey }
    : apiKey ? { type: 'api' as const, key: apiKey } : null;
  if (!config) {
    return { ok: false, step: 'config', error: 'Brevo email credentials are not configured' };
  }

  const from = {
    address: (await getSettingValue('email_from_address')) ?? 'noreply@lucky-gift.haimazar.us',
    name: (await getSettingValue('email_from_name')) ?? 'Lucky Gift',
  };
  const email = buildEmail(from);
  const addresses = { from: from.address, to: email.to.address };

  if (config.type === 'smtp') {
    try {
      const { default: nodemailer } = await import('nodemailer');
      const transport = nodemailer.createTransport({
        host: BREVO_SMTP_HOST,
        port: 465,
        secure: true,
        auth: { user: config.user, pass: config.pass },
        tls: { minVersion: 'TLSv1.2' },
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 15_000,
      });
      const result = await transport.sendMail({ ...email, from });
      return { ok: result.accepted.length === 1, step: 'brevo_smtp', ...addresses, messageId: result.messageId };
    } catch (error) {
      const failure = error as { code?: string; responseCode?: number } | null;
      console.error('Brevo SMTP send failed', { code: failure?.code, responseCode: failure?.responseCode });
      return { ok: false, step: 'brevo_smtp', ...addresses, error: 'Brevo SMTP did not confirm acceptance' };
    }
  }

  const apiAddress = ({ name, address }: EmailAddress) => ({ name, email: address });
  try {
    const response = await fetch(BREVO_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'api-key': config.key },
      body: JSON.stringify({
        sender: apiAddress(from),
        to: [apiAddress(email.to)],
        replyTo: email.replyTo && apiAddress(email.replyTo),
        subject: email.subject,
        htmlContent: email.html,
      }),
    });
    const responseText = await response.text().catch(() => '');
    let brevoResponse: unknown = responseText;
    try { brevoResponse = JSON.parse(responseText); } catch { /* Keep the provider's text. */ }
    if (!response.ok) console.error(`Brevo API error ${response.status}`);
    return { ok: response.ok, step: 'brevo_api', ...addresses, httpStatus: response.status, brevoResponse };
  } catch (error) {
    console.error('Brevo API request failed');
    return { ok: false, step: 'network', error: String(error) };
  }
}

export interface GiftEmailParams {
  senderName: string;
  messagePreview: string;
  revealUrl: string;
}

export interface SendGiftEmailParams {
  recipientName: string;
  recipientEmail: string;
  senderName: string;
  senderEmail: string;
  message: string;
  revealUrl: string;
}

export function buildGiftEmailHtml({ senderName, messagePreview, revealUrl }: GiftEmailParams): string {
  const preview = messagePreview.slice(0, 100);
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin:0;padding:0;background-color:#8B0000;font-family:'Georgia',serif;">
  <table width="100%" cellpadding="0" cellspacing="0">
    <tr>
      <td align="center" style="padding:40px 20px;">
        <table width="500" style="max-width:500px;background-color:#c0392b;border-radius:12px;border:4px solid #f0c040;box-shadow:0 8px 32px rgba(0,0,0,0.5);">
          <tr>
            <td align="center" style="padding:24px 0 8px;font-size:48px;">&#x1F9E7;</td>
          </tr>
          <tr>
            <td align="center" style="padding:8px 32px;color:#f0c040;font-size:28px;font-weight:bold;letter-spacing:2px;">
              Lucky Gift
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:4px 32px 16px;color:#ffd700;font-size:16px;">
              ${escapeHtml(senderName)} sent you something special &#x2728;
            </td>
          </tr>
          <tr>
            <td style="padding:0 32px;"><hr style="border:1px solid rgba(240,192,64,0.4);"></td>
          </tr>
          <tr>
            <td align="center" style="padding:24px 40px;color:#fff5e0;font-size:18px;line-height:1.6;font-style:italic;">
              &ldquo;${escapeHtml(preview)}&rdquo;
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:8px 32px 40px;">
              <a href="${escapeHtml(revealUrl)}"
                 style="display:inline-block;background:linear-gradient(135deg,#f0c040,#c9a227);color:#1a0a00;font-size:20px;font-weight:bold;padding:18px 48px;border-radius:50px;text-decoration:none;letter-spacing:1px;box-shadow:0 4px 16px rgba(240,192,64,0.4);">
                &#x1F381; Open Gift
              </a>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:0 32px 24px;color:rgba(255,245,224,0.6);font-size:12px;">
              This lucky gift was sent via Lucky Gift
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

export async function sendGiftEmail({
  recipientName,
  recipientEmail,
  senderName,
  senderEmail,
  message,
  revealUrl,
}: SendGiftEmailParams): Promise<boolean> {
  const result = await sendBrevoEmail(() => ({
    replyTo: { address: senderEmail, name: senderName },
    to: { address: recipientEmail, name: recipientName },
    subject: `You've received a Lucky Gift from ${senderName}! 🍀`,
    html: buildGiftEmailHtml({ senderName, messagePreview: message, revealUrl }),
  }));
  if (result.step === 'config') console.log(`Email skipped: ${result.error}`);
  return result.ok;
}
