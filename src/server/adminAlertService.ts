import { dispatchTransactionalEmail } from './emailService.ts';

export interface AdminAlertDispatchResult {
  channel: 'email' | 'whatsapp';
  recipient: string;
  provider: string;
  status: 'sent' | 'failed';
  error_message?: string | null;
}

function isAllowedExternalHttpsUrl(raw?: string): boolean {
  if (!raw) return false;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    const host = u.hostname.toLowerCase();
    // Block loopback and private/metadata ranges
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '169.254.169.254' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function dispatchWhatsAppAlert(params: {
  recipient: string;
  provider: 'meta' | 'twilio' | 'callmebot';
  messageText: string;
}): Promise<AdminAlertDispatchResult> {
  const recipient = String(params.recipient || process.env.ADMIN_WHATSAPP_NUMBER || '').trim();
  const provider = params.provider || (process.env.WHATSAPP_PROVIDER as 'meta' | 'twilio' | 'callmebot') || 'meta';
  const apiUrl = String(process.env.WHATSAPP_API_URL || '').trim();
  const apiToken = String(process.env.WHATSAPP_API_TOKEN || '').trim();

  if (!recipient) {
    return {
      channel: 'whatsapp',
      recipient: 'unconfigured',
      provider,
      status: 'failed',
      error_message: 'ADMIN_WHATSAPP_NUMBER is not configured.'
    };
  }

  if (!apiToken) {
    return {
      channel: 'whatsapp',
      recipient,
      provider,
      status: 'failed',
      error_message: 'WHATSAPP_API_TOKEN is not configured in server environment.'
    };
  }

  const cleanDigits = recipient.replace(/[^\d]/g, '');
  if (!cleanDigits) {
    return {
      channel: 'whatsapp',
      recipient,
      provider,
      status: 'failed',
      error_message: 'Invalid WhatsApp phone number format.'
    };
  }

  try {
    if (provider === 'meta') {
      if (!isAllowedExternalHttpsUrl(apiUrl)) {
        return {
          channel: 'whatsapp',
          recipient,
          provider,
          status: 'failed',
          error_message: 'WHATSAPP_API_URL is missing or blocked.'
        };
      }
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: cleanDigits,
          type: 'text',
          text: { body: params.messageText }
        })
      });
      if (!res.ok) {
        return {
          channel: 'whatsapp',
          recipient,
          provider,
          status: 'failed',
          error_message: `Meta Cloud API HTTP ${res.status}`
        };
      }
      return { channel: 'whatsapp', recipient, provider, status: 'sent', error_message: null };
    }

    if (provider === 'twilio') {
      if (!isAllowedExternalHttpsUrl(apiUrl)) {
        return {
          channel: 'whatsapp',
          recipient,
          provider,
          status: 'failed',
          error_message: 'WHATSAPP_API_URL is missing or blocked.'
        };
      }
      const body = new URLSearchParams({
        To: `whatsapp:+${cleanDigits}`,
        From: String(process.env.TWILIO_WHATSAPP_FROM || '').trim(),
        Body: params.messageText
      });
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${apiToken}`,
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: body.toString()
      });
      if (!res.ok) {
        return {
          channel: 'whatsapp',
          recipient,
          provider,
          status: 'failed',
          error_message: `Twilio API HTTP ${res.status}`
        };
      }
      return { channel: 'whatsapp', recipient, provider, status: 'sent', error_message: null };
    }

    // CallMeBot
    const targetUrl = apiUrl || 'https://api.callmebot.com/whatsapp.php';
    if (!isAllowedExternalHttpsUrl(targetUrl)) {
      return {
        channel: 'whatsapp',
        recipient,
        provider,
        status: 'failed',
        error_message: 'WHATSAPP_API_URL is invalid.'
      };
    }
    const callUrl = new URL(targetUrl);
    callUrl.searchParams.set('phone', cleanDigits);
    callUrl.searchParams.set('text', params.messageText);
    callUrl.searchParams.set('apikey', apiToken);
    const res = await fetch(callUrl.toString(), { method: 'GET' });
    if (!res.ok) {
      return {
        channel: 'whatsapp',
        recipient,
        provider,
        status: 'failed',
        error_message: `CallMeBot HTTP ${res.status}`
      };
    }
    return { channel: 'whatsapp', recipient, provider, status: 'sent', error_message: null };
  } catch (err) {
    return {
      channel: 'whatsapp',
      recipient,
      provider,
      status: 'failed',
      error_message: err instanceof Error ? err.message : 'WhatsApp request error'
    };
  }
}

export async function dispatchAdminEmailAlert(params: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<AdminAlertDispatchResult> {
  const recipient = String(params.to || process.env.ADMIN_EMAIL || '').trim();
  if (!recipient) {
    return {
      channel: 'email',
      recipient: 'unconfigured',
      provider: 'email',
      status: 'failed',
      error_message: 'ADMIN_EMAIL is not configured.'
    };
  }
  try {
    const result = await dispatchTransactionalEmail({
      to: [recipient],
      subject: params.subject,
      text: params.text,
      html: params.html
    });
    return {
      channel: 'email',
      recipient,
      provider: result.provider || 'email',
      status: result.success ? 'sent' : 'failed',
      error_message: result.success ? null : result.errorMessage || 'Email delivery failed'
    };
  } catch (err) {
    return {
      channel: 'email',
      recipient,
      provider: 'email',
      status: 'failed',
      error_message: err instanceof Error ? err.message : 'Email dispatch error'
    };
  }
}
