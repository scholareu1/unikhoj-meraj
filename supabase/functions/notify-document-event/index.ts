// Supabase Edge Function: notify-document-event
// Automated WhatsApp + Email alert engine for UniKhoj Verification Desk
// Triggers:
//   - new_submission: Alerts Admin on WhatsApp + Email with direct /admin/verification?doc_id={id} link
//   - status_updated: Alerts Admin on WhatsApp + Email and emails Student when status changes
//   - test_alert: Sends a test WhatsApp + Email alert from Admin Settings
// Logs every delivery attempt ('sent' | 'failed') to public.notification_logs

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.8';

interface DocumentEventPayload {
  eventType: 'new_submission' | 'status_updated' | 'test_alert';
  documentId?: string;
  studentName?: string;
  studentPhone?: string;
  studentEmail?: string;
  universityName?: string;
  courseName?: string;
  documentType?: string;
  status?: string;
  adminRemarks?: string;
  submittedAt?: string;
  verifiedAt?: string;
  overrideAdminEmail?: string;
  overrideAdminWhatsapp?: string;
}

function formatUtcTimestamp(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) return String(iso || '');
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'UTC'
  }) + ' UTC';
}

function safeHttpsUrl(raw?: string): string {
  if (!raw) return '';
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : '';
  } catch {
    return '';
  }
}

async function sendWhatsAppMessage(params: {
  provider: string;
  recipient: string;
  apiUrl: string;
  apiToken: string;
  text: string;
}): Promise<{ ok: boolean; error?: string }> {
  const { provider, recipient, apiUrl, apiToken, text } = params;
  const cleanPhone = recipient.replace(/[^\d+]/g, '');
  if (!cleanPhone) return { ok: false, error: 'ADMIN_WHATSAPP_NUMBER is not configured.' };
  const safeUrl = safeHttpsUrl(apiUrl);
  if (!safeUrl && provider !== 'callmebot') {
    return { ok: false, error: 'WHATSAPP_API_URL is missing or invalid.' };
  }
  if (!apiToken) {
    return { ok: false, error: 'WHATSAPP_API_TOKEN is not configured.' };
  }

  try {
    if (provider === 'meta') {
      const res = await fetch(safeUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: cleanPhone.replace(/^\+/, ''),
          type: 'text',
          text: { body: text }
        })
      });
      if (!res.ok) return { ok: false, error: `Meta WhatsApp API HTTP ${res.status}` };
      return { ok: true };
    }

    if (provider === 'twilio') {
      const form = new URLSearchParams({
        To: cleanPhone.startsWith('whatsapp:') ? cleanPhone : `whatsapp:${cleanPhone}`,
        From: Deno.env.get('TWILIO_WHATSAPP_FROM') || '',
        Body: text
      });
      const res = await fetch(safeUrl, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${apiToken}`,
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: form.toString()
      });
      if (!res.ok) return { ok: false, error: `Twilio WhatsApp API HTTP ${res.status}` };
      return { ok: true };
    }

    // CallMeBot provider
    const callUrl = new URL(safeUrl || 'https://api.callmebot.com/whatsapp.php');
    callUrl.searchParams.set('phone', cleanPhone.replace(/^\+/, ''));
    callUrl.searchParams.set('text', text);
    callUrl.searchParams.set('apikey', apiToken);
    const res = await fetch(callUrl.toString(), { method: 'GET' });
    if (!res.ok) return { ok: false, error: `CallMeBot HTTP ${res.status}` };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'WhatsApp delivery failed' };
  }
}

async function sendEmailMessage(params: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<{ ok: boolean; provider: string; error?: string }> {
  const resendKey = Deno.env.get('RESEND_API_KEY') || Deno.env.get('EMAIL_API_KEY') || '';
  const sendgridKey = Deno.env.get('SENDGRID_API_KEY') || '';
  const fromEmail = Deno.env.get('EMAIL_FROM') || Deno.env.get('RESEND_FROM') || 'UniKhoj <contact@unikhoj.com>';

  if (resendKey) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [params.to],
          subject: params.subject,
          text: params.text,
          html: params.html
        })
      });
      if (res.ok) return { ok: true, provider: 'resend' };
      return { ok: false, provider: 'resend', error: `Resend HTTP ${res.status}` };
    } catch (err) {
      return { ok: false, provider: 'resend', error: err instanceof Error ? err.message : 'Resend request failed' };
    }
  }

  if (sendgridKey) {
    try {
      const cleanFrom = fromEmail.replace(/.*<([^>]+)>.*/, '$1').trim();
      const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sendgridKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          personalizations: [{ to: [{ email: params.to }] }],
          from: { email: cleanFrom, name: 'UniKhoj' },
          subject: params.subject,
          content: [
            { type: 'text/plain', value: params.text },
            { type: 'text/html', value: params.html }
          ]
        })
      });
      if (res.ok) return { ok: true, provider: 'sendgrid' };
      return { ok: false, provider: 'sendgrid', error: `SendGrid HTTP ${res.status}` };
    } catch (err) {
      return { ok: false, provider: 'sendgrid', error: err instanceof Error ? err.message : 'SendGrid request failed' };
    }
  }

  return { ok: false, provider: 'none', error: 'No EMAIL_API_KEY / RESEND_API_KEY / SENDGRID_API_KEY configured.' };
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ success: false, error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  const supabase = supabaseUrl && serviceKey ? createClient(supabaseUrl, serviceKey) : null;

  const payload = (await req.json().catch(() => ({}))) as DocumentEventPayload;
  const eventType = payload.eventType || 'new_submission';

  // Optional DB-backed overrides from admin_settings
  let settingsRow: Record<string, any> | null = null;
  if (supabase) {
    const { data } = await supabase.from('admin_settings').select('*').eq('id', 'default').maybeSingle();
    settingsRow = data || null;
  }

  const adminEmail = (payload.overrideAdminEmail || settingsRow?.admin_email || Deno.env.get('ADMIN_EMAIL') || '').trim();
  const adminWhatsapp = (
    payload.overrideAdminWhatsapp ||
    settingsRow?.admin_whatsapp_number ||
    Deno.env.get('ADMIN_WHATSAPP_NUMBER') ||
    ''
  ).trim();
  const whatsappProvider = String(settingsRow?.whatsapp_provider || Deno.env.get('WHATSAPP_PROVIDER') || 'meta').toLowerCase();
  const whatsappApiUrl = Deno.env.get('WHATSAPP_API_URL') || '';
  const whatsappApiToken = Deno.env.get('WHATSAPP_API_TOKEN') || '';

  const reviewLink = payload.documentId
    ? `https://www.uniquekhoj.com/admin/verification?doc_id=${encodeURIComponent(payload.documentId)}`
    : 'https://www.uniquekhoj.com/admin/verification';

  const timestampLabel = formatUtcTimestamp(payload.verifiedAt || payload.submittedAt);
  const studentName = payload.studentName || 'Student';
  const studentPhone = payload.studentPhone || 'N/A';
  const docType = payload.documentType || 'Document';
  const university = payload.universityName || 'UniKhoj';
  const statusLabel = payload.status || 'Pending Review';

  const adminMessageText =
    eventType === 'test_alert'
      ? `UniKhoj Test Alert: WhatsApp & Email notifications are connected (${timestampLabel}).`
      : eventType === 'status_updated'
      ? `UniKhoj Verification Update\nStudent: ${studentName} (${studentPhone})\nDocument: ${docType} • ${university}\nStatus: ${statusLabel}\nUpdated: ${timestampLabel}\nReview: ${reviewLink}`
      : `UniKhoj New Document Submitted\nStudent: ${studentName} (${studentPhone})\nDocument: ${docType} • ${university}\nSubmitted: ${timestampLabel}\nReview now: ${reviewLink}`;

  const adminSubject =
    eventType === 'test_alert'
      ? 'UniKhoj Admin — Test Alert Confirmation'
      : eventType === 'status_updated'
      ? `Document ${statusLabel}: ${studentName} (${docType})`
      : `New Document Uploaded: ${studentName} (${docType})`;

  const results: Array<{ channel: 'email' | 'whatsapp'; recipient: string; provider: string; status: 'sent' | 'failed'; error?: string }> = [];

  if (adminWhatsapp) {
    const waRes = await sendWhatsAppMessage({
      provider: whatsappProvider,
      recipient: adminWhatsapp,
      apiUrl: whatsappApiUrl,
      apiToken: whatsappApiToken,
      text: adminMessageText
    });
    results.push({
      channel: 'whatsapp',
      recipient: adminWhatsapp,
      provider: whatsappProvider,
      status: waRes.ok ? 'sent' : 'failed',
      error: waRes.error
    });
  }

  if (adminEmail) {
    const emailRes = await sendEmailMessage({
      to: adminEmail,
      subject: adminSubject,
      text: adminMessageText,
      html: `<div style="font-family:Inter,Arial,sans-serif;max-width:560px;padding:20px;border:1px solid #e2e8f0;border-radius:12px;"><h2 style="margin:0 0 12px;color:#0f172a;font-size:16px;">${escapeHtml(adminSubject)}</h2><p style="white-space:pre-line;color:#334155;font-size:13px;line-height:1.6;">${escapeHtml(adminMessageText)}</p><a href="${reviewLink}" style="display:inline-block;margin-top:14px;padding:10px 16px;background:#0f172a;color:#fff;text-decoration:none;border-radius:8px;font-size:12px;font-weight:600;">Open Verification Desk</a></div>`
    });
    results.push({
      channel: 'email',
      recipient: adminEmail,
      provider: emailRes.provider,
      status: emailRes.ok ? 'sent' : 'failed',
      error: emailRes.error
    });
  }

  // Trigger 2: Student status email on Verified / Needs Re-upload / Rejected
  if (eventType === 'status_updated' && payload.studentEmail) {
    const studentSubject = `UniKhoj Document Update: ${docType} is now ${statusLabel}`;
    const studentText = [
      `Hello ${studentName},`,
      '',
      `Your ${docType} submitted for ${university} has been updated to: ${statusLabel}.`,
      payload.adminRemarks ? `Remarks: ${payload.adminRemarks}` : '',
      `Updated at: ${timestampLabel}`,
      '',
      'Log in to your UniKhoj account to view details or upload updated documents.'
    ]
      .filter(Boolean)
      .join('\n');

    const studentRes = await sendEmailMessage({
      to: payload.studentEmail,
      subject: studentSubject,
      text: studentText,
      html: `<div style="font-family:Inter,Arial,sans-serif;max-width:560px;padding:20px;border:1px solid #e2e8f0;border-radius:12px;"><h2 style="margin:0 0 12px;color:#0f172a;font-size:16px;">${escapeHtml(studentSubject)}</h2><p style="white-space:pre-line;color:#334155;font-size:13px;line-height:1.6;">${escapeHtml(studentText)}</p></div>`
    });
    results.push({
      channel: 'email',
      recipient: payload.studentEmail,
      provider: studentRes.provider,
      status: studentRes.ok ? 'sent' : 'failed',
      error: studentRes.error
    });
  }

  if (supabase && results.length > 0) {
    await supabase.from('notification_logs').insert(
      results.map((r) => ({
        document_id: payload.documentId || null,
        event_type: eventType,
        channel: r.channel,
        recipient: r.recipient,
        provider: r.provider,
        status: r.status,
        error_message: r.error || null,
        payload: {
          studentName,
          documentType: docType,
          universityName: university,
          status: statusLabel
        }
      }))
    );
  }

  return new Response(
    JSON.stringify({ success: true, eventType, results }),
    { status: 200, headers: { 'Content-Type': 'application/json' } }
  );
});
