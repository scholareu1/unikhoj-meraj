/**
 * UniKhoj Email Notification Service
 * Dispatches lead notifications to contact@unikhoj.com
 * Supports:
 *  1. Resend API (HTTP POST to https://api.resend.com/emails via RESEND_API_KEY)
 *  2. Resend SMTP (smtp.resend.com with user "resend" and RESEND_API_KEY)
 *  3. Standard SMTP (e.g. Gmail App Passwords, Amazon SES, SendGrid)
 */

import crypto from 'crypto';
import nodemailer from 'nodemailer';
import type { StudentLead } from '../types/index.ts';
import { formatLeadEmailSubject, generateLeadEmailHtml, generateLeadEmailText } from '../utils/leadManagement.ts';
import { buildFreeAdviceAdminEmail } from '../utils/freeAdvice.ts';
import { BUSINESS_CONFIG } from '../config/business.ts';
import { cleanApiKeyValue, cleanEnvValue, isPlaceholderEnvValue } from './loadEnv.ts';

export interface EmailDispatchResult {
  success: boolean;
  provider: 'sendgrid_api' | 'resend_api' | 'resend_smtp' | 'smtp' | 'queued_fallback';
  messageId?: string;
  errorMessage?: string;
  providerDiagnostics?: string;
  recipient: string;
  subject: string;
  timestamp: string;
  from?: string;
}

function redactPotentialSecrets(text: string): string {
  return String(text || '')
    .replace(/\bre_[A-Za-z0-9_-]{8,}/g, 're_***')
    .replace(/\bSG\.[A-Za-z0-9._-]{8,}/g, 'SG.***')
    .replace(/\bsb_secret_[A-Za-z0-9_-]{8,}/g, 'sb_secret_***');
}

export function getConfiguredAppUrl(): string {
  const raw =
    cleanEnvValue(process.env.APP_URL) ||
    cleanEnvValue(process.env.BUSINESS_DOMAIN) ||
    BUSINESS_CONFIG.domain ||
    'https://unikhoj.com';
  return raw.replace(/\/+$/, '') || 'https://unikhoj.com';
}

export function getAdminNotificationRecipients(): string[] {
  const rawAdminEnv = cleanEnvValue(process.env.ADMIN_EMAIL);
  const rawLeadEnv = cleanEnvValue(process.env.LEAD_NOTIFICATION_EMAIL);
  const parsedAdmin = rawAdminEnv
    .split(',')
    .map((e) => cleanEnvValue(e))
    .filter((e) => e.includes('@'));
  const parsedLead = rawLeadEnv
    .split(',')
    .map((e) => cleanEnvValue(e))
    .filter((e) => e.includes('@'));

  const combined = Array.from(
    new Set([
      ...parsedAdmin,
      ...parsedLead,
      ...(parsedAdmin.length === 0 && parsedLead.length === 0
        ? [BUSINESS_CONFIG.leadNotificationEmail]
        : [])
    ])
  ).filter(Boolean);

  return combined.length > 0 ? combined : [BUSINESS_CONFIG.leadNotificationEmail];
}

export const ADMIN_NOTIFICATION_RECIPIENTS = getAdminNotificationRecipients();

export const VERIFIED_CUSTOM_DOMAIN_FROM = '"UniKhoj" <no-reply@unikhoj.com>';
export const DEFAULT_RESEND_FROM = VERIFIED_CUSTOM_DOMAIN_FROM;
export const FALLBACK_RESEND_FROM = 'onboarding@resend.dev';

/**
 * Ensures the "From" header uses the verified custom domain (unikhoj.com) unless
 * explicitly overridden with a verified single sender (e.g. SendGrid Verified Single Sender).
 */
export function sanitizeCustomDomainSender(rawFrom?: string, allowVerifiedSingleSender = false): string {
  const candidate = cleanEnvValue(rawFrom);
  if (
    !candidate ||
    /@manaj\.com\.np/i.test(candidate) ||
    /@yourdomain\.com/i.test(candidate) ||
    (!allowVerifiedSingleSender && /@gmail\.com/i.test(candidate))
  ) {
    return VERIFIED_CUSTOM_DOMAIN_FROM;
  }
  return candidate;
}

/**
 * Resolves SMTP configuration and preserves explicit SendGrid Single Sender / Gmail From addresses.
 */
export function resolveSmtpConfig(): {
  configured: boolean;
  host: string;
  port: number;
  secure: boolean;
  requireTLS: boolean;
  user: string;
  pass: string;
  from: string;
} {
  const rawUser = cleanEnvValue(process.env.SMTP_USER);
  const rawPass = cleanApiKeyValue(process.env.SMTP_PASS);
  const rawHost = cleanEnvValue(process.env.SMTP_HOST);
  const rawFrom = cleanEnvValue(process.env.SMTP_FROM);
  const isGmailUser = rawUser.toLowerCase().endsWith('@gmail.com');
  const strippedPass = isGmailUser ? rawPass.replace(/\s+/g, '') : rawPass;

  // If user is a @gmail.com account (and not 'apikey' for SendGrid), use smtp.gmail.com
  const host =
    isGmailUser && (!rawHost || rawHost === 'smtp.sendgrid.net')
      ? 'smtp.gmail.com'
      : rawHost || (isGmailUser ? 'smtp.gmail.com' : '');

  const port = Number(cleanEnvValue(process.env.SMTP_PORT)) || 587;
  const secure = port === 465;
  const requireTLS = !secure && port === 587;
  const isSendGridHost = host === 'smtp.sendgrid.net';
  const from =
    host === 'smtp.gmail.com' && isGmailUser
      ? rawFrom || `"UniKhoj" <${rawUser}>`
      : sanitizeCustomDomainSender(rawFrom, isSendGridHost);

  // SendGrid SMTP requires user 'apikey' and a valid 'SG.' API key
  const isInvalidSendGridSmtp =
    isSendGridHost &&
    (rawUser.toLowerCase() !== 'apikey' || !strippedPass.startsWith('SG.'));

  const configured = Boolean(
    !isInvalidSendGridSmtp &&
      host &&
      rawUser &&
      !isPlaceholderEnvValue(strippedPass)
  );

  return {
    configured,
    host,
    port,
    secure,
    requireTLS,
    user: rawUser,
    pass: strippedPass,
    from
  };
}

// Singleton keep-alive pooled SMTP transporter to eliminate repeated TCP/TLS handshake latency
let _pooledSmtpTransporter: ReturnType<typeof nodemailer.createTransport> | null = null;
let _pooledSmtpCacheKey = '';

function getPooledSmtpTransporter(
  smtpConfig: ReturnType<typeof resolveSmtpConfig>,
  createTransportFn?: typeof nodemailer.createTransport
): ReturnType<typeof nodemailer.createTransport> {
  if (createTransportFn) {
    return createTransportFn({
      host: smtpConfig.host,
      port: smtpConfig.port,
      secure: smtpConfig.secure,
      requireTLS: smtpConfig.requireTLS,
      auth: {
        user: smtpConfig.user,
        pass: smtpConfig.pass
      },
      connectionTimeout: 8000,
      greetingTimeout: 8000
    });
  }

  const cacheKey = `${smtpConfig.host}:${smtpConfig.port}:${smtpConfig.user}:${smtpConfig.pass}`;
  if (_pooledSmtpTransporter && _pooledSmtpCacheKey === cacheKey) {
    return _pooledSmtpTransporter;
  }
  _pooledSmtpTransporter = nodemailer.createTransport({
    pool: true,
    maxConnections: 5,
    maxMessages: 100,
    host: smtpConfig.host,
    port: smtpConfig.port,
    secure: smtpConfig.secure,
    requireTLS: smtpConfig.requireTLS,
    auth: {
      user: smtpConfig.user,
      pass: smtpConfig.pass
    },
    connectionTimeout: 8000,
    greetingTimeout: 8000
  });
  _pooledSmtpCacheKey = cacheKey;
  return _pooledSmtpTransporter;
}

export function getServerResendApiKey(): string {
  const key = cleanApiKeyValue(process.env.RESEND_API_KEY);
  if (isPlaceholderEnvValue(key)) {
    return '';
  }
  return key;
}

export function getSendGridApiKey(): string {
  const sgKey = cleanApiKeyValue(process.env.SENDGRID_API_KEY) || cleanApiKeyValue(process.env.SMTP_PASS);
  if (!isPlaceholderEnvValue(sgKey) && sgKey.startsWith('SG.')) {
    return sgKey;
  }
  return '';
}

export type FormNotificationType =
  | 'admission_inquiry'
  | 'scholarship_lead'
  | 'unimatch_submission'
  | 'student_connect'
  | 'online_admission';

export function formatWhatsAppChatUrl(rawPhone?: string, studentName?: string): string {
  const digits = String(rawPhone || '').replace(/[^0-9]/g, '');
  let normalized = digits;
  if (!normalized) {
    normalized = '9779805007407';
  } else if (normalized.length === 10 && normalized.startsWith('9')) {
    normalized = `977${normalized}`;
  }
  const greeting = studentName
    ? `Namaste ${studentName}, this is the UniKhoj Admissions Desk regarding your recent inquiry.`
    : `Namaste, this is the UniKhoj Admissions Desk regarding your recent inquiry.`;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(greeting)}`;
}

function escapeHtml(val: any): string {
  if (val === null || val === undefined) return 'N/A';
  const str = typeof val === 'object' ? JSON.stringify(val, null, 2) : String(val);
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildFormNotificationEmail(
  formType: FormNotificationType,
  payload: Record<string, any>
): { subject: string; html: string; text: string; replyTo?: string } {
  let subject = '';
  let badgeLabel = '';
  let studentName = '';
  let whatsappNumber = '';
  let replyTo = payload.email || undefined;
  let rows: Array<{ label: string; value: string; isHtml?: boolean }> = [];

  switch (formType) {
    case 'admission_inquiry': {
      studentName = payload.student_name || payload.full_name || 'Student';
      const targetUniversity = payload.target_university || 'Selected University';
      whatsappNumber = payload.whatsapp_number || payload.phone || '';
      subject = `🎓 New University Application: ${studentName} for ${targetUniversity}`;
      badgeLabel = 'UNIVERSITY APPLICATION / ADMISSION INQUIRY';
      rows = [
        { label: 'Full Name', value: payload.full_name || studentName },
        { label: 'Student Name', value: studentName },
        { label: 'Email Address', value: payload.email || 'N/A' },
        { label: 'WhatsApp Number', value: whatsappNumber || 'N/A' },
        { label: 'Target University', value: targetUniversity },
        { label: 'Target Course', value: payload.target_course || 'N/A' },
        { label: 'Academic Percentage / GPA', value: payload.academic_percentage || payload.percentage_gpa || 'N/A' },
        { label: 'Source Page', value: payload.source_page || payload.source_feature || 'explore' },
        { label: 'Message / Notes', value: payload.message || 'N/A' }
      ];
      break;
    }

    case 'scholarship_lead': {
      studentName = payload.full_name || payload.name || 'Student';
      const targetCourse = payload.target_course || payload.course || 'General Program';
      whatsappNumber = payload.whatsapp_number || payload.phone || '';
      subject = `📄 Scholarship PDF Lead: ${studentName} (${targetCourse})`;
      badgeLabel = '50+ SCHOLARSHIPS PDF LEAD';
      rows = [
        { label: 'Full Name', value: studentName },
        { label: 'WhatsApp Number', value: whatsappNumber || 'N/A' },
        { label: 'Email Address', value: payload.email || 'N/A' },
        { label: 'Target Course', value: targetCourse },
        { label: 'Scholarship Interest', value: payload.scholarship_interest || 'COMPEX / ICCR / SAARC Merit Waiver' },
        { label: 'Source Page', value: payload.source_page || 'scholarships' }
      ];
      break;
    }

    case 'unimatch_submission': {
      studentName = payload.full_name || payload.student_name || 'Student';
      const budget = payload.max_annual_budget || payload.budget || 'Standard SAARC Budget';
      const targetProgram = payload.target_program || payload.stream || 'Undergraduate Program';
      whatsappNumber = payload.whatsapp_number || payload.phone || '';
      subject = `🎯 New UniMatch Profile: ${studentName} - Budget ${budget} (${targetProgram})`;
      badgeLabel = 'UNIMATCH SMART ELIGIBILITY SUBMISSION';
      const matchedList = Array.isArray(payload.matched_universities)
        ? payload.matched_universities
            .map((m: any) =>
              typeof m === 'string'
                ? m
                : `${m.name || m.universityName || 'University'}${m.matchScore ? ` (${m.matchScore}%)` : ''}`
            )
            .join(', ')
        : String(payload.matched_universities || 'N/A');
      const statesList = Array.isArray(payload.preferred_states)
        ? payload.preferred_states.join(', ')
        : String(payload.preferred_states || 'Any State in India');
      rows = [
        { label: 'Full Name', value: studentName },
        { label: 'Email Address', value: payload.email || 'N/A' },
        { label: 'WhatsApp Number', value: whatsappNumber || 'N/A' },
        { label: 'Qualification', value: payload.qualification || payload.board || 'N/A' },
        { label: 'Academic Score', value: payload.academic_score || payload.percentage_gpa || 'N/A' },
        { label: 'Entrance Pathway', value: payload.entrance_pathway || 'Direct Admission' },
        { label: 'Target Program', value: targetProgram },
        { label: 'Max Annual Budget', value: String(budget) },
        { label: 'Preferred States', value: statesList },
        { label: 'Hostel Required', value: payload.hostel_required !== undefined ? (payload.hostel_required ? 'Yes' : 'No') : String(payload.hostel_preference || 'Yes') },
        { label: 'Scholarship Priority', value: payload.scholarship_priority || 'High' },
        { label: 'Top Matched Universities', value: matchedList || 'Computed in UniMatch Engine' }
      ];
      break;
    }

    case 'student_connect': {
      studentName = payload.student_name || 'Student';
      const mentorName = payload.mentor_name || 'Senior Mentor';
      const mentorUni = payload.mentor_university || 'Indian University';
      whatsappNumber = payload.whatsapp_number || payload.phone || '';
      subject = `🤝 Mentor Connect Request: ${studentName} wants to connect with ${mentorName} (${mentorUni})`;
      badgeLabel = 'CONNECT WITH STUDENTS (CWS) MENTOR REQUEST';
      rows = [
        { label: 'Student Name', value: studentName },
        { label: 'WhatsApp Number', value: whatsappNumber || 'N/A' },
        { label: 'Email Address', value: payload.email || 'N/A' },
        { label: 'Current Education', value: payload.current_education || '+2 Science' },
        { label: 'Requested Senior Mentor', value: mentorName },
        { label: 'Mentor University', value: mentorUni },
        { label: 'Question / Message', value: payload.question_or_message || 'N/A' }
      ];
      break;
    }

    case 'online_admission': {
      studentName = payload.full_name || payload.studentName || 'Student';
      const targetUniversity = payload.target_university || payload.selectedUniversityName || 'Selected University';
      whatsappNumber = payload.whatsapp_number || payload.studentPhone || '';
      subject = `🚀 URGENT: Full Online Admission & Documents Submitted by ${studentName} (${targetUniversity})`;
      badgeLabel = 'FULL ONLINE ADMISSION & DOCUMENTS';
      const docLink = (url?: string, label = 'View Uploaded Document') =>
        url
          ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" style="color:#2563eb;font-weight:700;text-decoration:underline;">${escapeHtml(label)} (${escapeHtml(url)})</a>`
          : '<span style="color:#94a3b8;">Not uploaded</span>';

      rows = [
        { label: 'Tracking ID', value: payload.tracking_id || 'US-PENDING' },
        { label: 'Full Name', value: studentName },
        { label: 'Email Address', value: payload.email || 'N/A' },
        { label: 'WhatsApp Number', value: whatsappNumber || 'N/A' },
        { label: 'Permanent Address (Nepal)', value: payload.permanent_address_nepal || 'N/A' },
        { label: 'Target University', value: targetUniversity },
        { label: 'Target Program', value: payload.target_program || 'N/A' },
        { label: 'Highest Qualification', value: payload.highest_qualification || 'NEB +2' },
        { label: 'Class 12 Percentage', value: payload.class_12_percentage !== undefined ? `${payload.class_12_percentage}%` : 'N/A' },
        { label: 'Application Status', value: payload.application_status || 'Inquiry Submitted' },
        {
          label: 'Class 10 / SEE Marksheet URL',
          value: docLink(payload.class_10_marksheet_url, 'Open Class 10 Marksheet'),
          isHtml: true
        },
        {
          label: 'Class 12 / NEB Transcript URL',
          value: docLink(payload.class_12_transcript_url, 'Open Class 12 Transcript'),
          isHtml: true
        },
        {
          label: 'Citizenship / Passport URL',
          value: docLink(payload.citizenship_or_passport_url, 'Open Citizenship / Passport'),
          isHtml: true
        }
      ];
      break;
    }
  }

  const whatsappUrl = formatWhatsAppChatUrl(whatsappNumber, studentName);
  const timestampNpt = new Date().toLocaleString('en-US', { timeZone: 'Asia/Kathmandu' });

  const tableRowsHtml = rows
    .map(
      r => `
      <tr>
        <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;font-weight:700;color:#334155;width:36%;font-size:13px;background:#f8fafc;">
          ${escapeHtml(r.label)}
        </td>
        <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#0f172a;font-size:13px;">
          ${r.isHtml ? r.value : escapeHtml(r.value)}
        </td>
      </tr>`
    )
    .join('');

  const html = `
    <div style="font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
      <div style="background:linear-gradient(135deg,#0B2545 0%,#1E3A8A 100%);padding:22px 24px;color:#ffffff;">
        <div style="display:inline-block;padding:4px 10px;border-radius:999px;background:#f97316;color:#ffffff;font-size:10px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;margin-bottom:8px;">
          ${escapeHtml(badgeLabel)}
        </div>
        <h2 style="margin:0;font-size:18px;font-weight:800;line-height:1.35;color:#ffffff;">
          ${escapeHtml(subject)}
        </h2>
        <p style="margin:6px 0 0;font-size:12px;color:#cbd5e1;">
          Submitted on ${escapeHtml(timestampNpt)} (Nepal Time) • UniKhoj Real-Time Lead Engine
        </p>
      </div>

      <div style="padding:20px 24px;">
        <table style="width:100%;border-collapse:collapse;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
          <tbody>
            ${tableRowsHtml}
          </tbody>
        </table>

        <div style="margin-top:22px;text-align:center;">
          <a href="${whatsappUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:#16a34a;color:#ffffff;font-weight:800;font-size:14px;padding:12px 24px;border-radius:12px;text-decoration:none;box-shadow:0 4px 12px rgba(22,163,74,0.25);">
            💬 Chat with Student on WhatsApp (${escapeHtml(studentName)})
          </a>
          <p style="margin:8px 0 0;font-size:11px;color:#64748b;">
            Direct WhatsApp Link: <a href="${whatsappUrl}" style="color:#2563eb;">${whatsappUrl}</a>
          </p>
        </div>
      </div>

      <div style="background:#f8fafc;padding:14px 24px;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;text-align:center;">
        UniKhoj Admissions Desk • Automated Admin Notification
      </div>
    </div>
  `.trim();

  const text = [
    subject,
    `Submitted: ${timestampNpt} (NPT)`,
    '----------------------------------------',
    ...rows.map(r => `${r.label}: ${r.isHtml ? r.value.replace(/<[^>]+>/g, '') : r.value}`),
    '----------------------------------------',
    `Chat with Student on WhatsApp: ${whatsappUrl}`
  ].join('\n');

  return { subject, html, text, replyTo };
}

// 10-minute cache for dynamically resolved verified SendGrid sender identities (keyed by SHA-256 hash)
const _sendGridVerifiedSenderCache = new Map<string, { sender: string; expiresAt: number }>();

async function resolveVerifiedSendGridSender(
  apiKey: string,
  fetchImpl: typeof fetch = fetch
): Promise<string | null> {
  const cleanKey = cleanApiKeyValue(apiKey);
  if (!cleanKey) return null;
  const cacheKey = crypto.createHash('sha256').update(cleanKey).digest('hex');
  const cached = _sendGridVerifiedSenderCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.sender;
  }

  try {
    const authHeaders = { Authorization: `Bearer ${cleanKey}` };
    const [domainsRes, sendersRes] = await Promise.all([
      fetchImpl('https://api.sendgrid.com/v3/whitelabel/domains', { headers: authHeaders }).catch(() => null),
      fetchImpl('https://api.sendgrid.com/v3/verified_senders', { headers: authHeaders }).catch(() => null)
    ]);

    if (domainsRes && domainsRes.ok) {
      const domains: any = await domainsRes.json().catch(() => []);
      const validDomain = Array.isArray(domains)
        ? domains.find((d: any) => d?.valid && typeof d?.domain === 'string' && d.domain.includes('.'))
        : null;
      if (validDomain?.domain) {
        const resolved = `"UniKhoj" <noreply@${String(validDomain.domain).trim()}>`;
        _sendGridVerifiedSenderCache.set(cacheKey, { sender: resolved, expiresAt: Date.now() + 10 * 60 * 1000 });
        return resolved;
      }
    }

    if (sendersRes && sendersRes.ok) {
      const sendersPayload: any = await sendersRes.json().catch(() => ({}));
      const list = Array.isArray(sendersPayload?.results) ? sendersPayload.results : [];
      const verifiedSender = list.find((s: any) => s?.verified && typeof s?.from_email === 'string' && s.from_email.includes('@'));
      if (verifiedSender?.from_email) {
        const name = String(verifiedSender.from_name || 'UniKhoj').replace(/"/g, '').trim() || 'UniKhoj';
        const resolved = `"${name}" <${String(verifiedSender.from_email).trim()}>`;
        _sendGridVerifiedSenderCache.set(cacheKey, { sender: resolved, expiresAt: Date.now() + 10 * 60 * 1000 });
        return resolved;
      }
    }
  } catch {
    // ignore discovery error
  }
  return null;
}

async function sendViaSendGridHttpApi(params: {
  apiKey: string;
  from: string;
  to: string[];
  replyTo?: string;
  subject: string;
  html: string;
  text: string;
  fetchFn?: typeof fetch;
}): Promise<{ ok: boolean; id?: string; errorMessage?: string; usedFrom: string }> {
  const fetchImpl = params.fetchFn || fetch;
  const parseSender = (rawSender: string) => {
    const safeFrom = sanitizeCustomDomainSender(rawSender, true);
    const angleMatch = safeFrom.match(/^(?:"?([^"<]+?)"?\s*)?<([^>\s]+@[^>\s]+)>$/);
    const plainEmailMatch = safeFrom.match(/^([^\s@]+@[^\s@]+\.[^\s@]+)$/);
    const fromEmail = angleMatch
      ? angleMatch[2].trim()
      : plainEmailMatch
      ? plainEmailMatch[1].trim()
      : 'no-reply@unikhoj.com';
    const fromName = angleMatch && angleMatch[1] ? angleMatch[1].trim() : 'UniKhoj';
    return { fromEmail, fromName, formatted: `"${fromName}" <${fromEmail}>` };
  };

  const attemptSendGrid = async (senderStr: string) => {
    const parsed = parseSender(senderStr);
    const response = await fetchImpl('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cleanApiKeyValue(params.apiKey)}`,
        'Content-Type': 'application/json',
        Connection: 'keep-alive'
      },
      body: JSON.stringify({
        personalizations: [{ to: params.to.map((email) => ({ email })) }],
        from: { email: parsed.fromEmail, name: parsed.fromName },
        reply_to: params.replyTo ? { email: params.replyTo } : undefined,
        subject: params.subject,
        content: [
          { type: 'text/plain', value: params.text },
          { type: 'text/html', value: params.html }
        ]
      })
    });
    if (response.ok || response.status === 202) {
      return {
        ok: true as const,
        status: response.status,
        id: response.headers.get('x-message-id') || `sg-${Date.now()}`,
        usedFrom: parsed.formatted
      };
    }
    const errData: any = await response.json().catch(() => ({}));
    return {
      ok: false as const,
      status: response.status,
      errorMessage: errData?.errors?.[0]?.message || `SendGrid HTTP status ${response.status}`,
      usedFrom: parsed.formatted
    };
  };

  const firstAttempt = await attemptSendGrid(params.from);
  if (firstAttempt.ok) {
    return { ok: true, id: firstAttempt.id, usedFrom: firstAttempt.usedFrom };
  }

  // If the configured "from" address is not verified on this SendGrid account (403 Sender Identity error),
  // dynamically resolve the account's verified domain/single sender and retry automatically.
  if (
    firstAttempt.status === 403 &&
    /verified sender identity|sender identity/i.test(firstAttempt.errorMessage)
  ) {
    const verifiedSender = await resolveVerifiedSendGridSender(params.apiKey, fetchImpl);
    if (verifiedSender && verifiedSender !== firstAttempt.usedFrom) {
      const retryAttempt = await attemptSendGrid(verifiedSender);
      if (retryAttempt.ok) {
        return { ok: true, id: retryAttempt.id, usedFrom: retryAttempt.usedFrom };
      }
      return {
        ok: false,
        errorMessage: retryAttempt.errorMessage,
        usedFrom: retryAttempt.usedFrom
      };
    }
  }

  return {
    ok: false,
    errorMessage: firstAttempt.errorMessage,
    usedFrom: firstAttempt.usedFrom
  };
}

async function sendViaResendHttpApi(params: {
  apiKey: string;
  from: string;
  to: string[];
  replyTo?: string;
  subject: string;
  html: string;
  text: string;
  fetchFn?: typeof fetch;
}): Promise<{ ok: boolean; id?: string; errorMessage?: string; usedFrom: string }> {
  const fetchImpl = params.fetchFn || fetch;
  const attemptSend = async (sender: string, recipients: string[], keyToUse = params.apiKey) => {
    const cleanSender = sender.includes('onboarding@resend.dev')
      ? sender
      : sanitizeCustomDomainSender(sender);
    const response = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cleanEnvValue(keyToUse)}`,
        'Content-Type': 'application/json',
        Connection: 'keep-alive'
      },
      body: JSON.stringify({
        from: cleanSender,
        to: recipients,
        reply_to: params.replyTo || undefined,
        subject: params.subject,
        html: params.html,
        text: params.text
      })
    });
    const data: any = await response.json().catch(() => ({}));
    return { ok: response.ok, status: response.status, data, sender: cleanSender };
  };

  // First try configured / primary verified custom domain sender ("UniKhoj" <noreply@unikhoj.com>)
  const firstTry = await attemptSend(params.from, params.to, params.apiKey);
  if (firstTry.ok) {
    return { ok: true, id: firstTry.data?.id, usedFrom: firstTry.sender };
  }

  // If Resend rejects the API key itself (401), do not retry sandbox senders; fall back immediately to SendGrid
  if (firstTry.status === 401) {
    return {
      ok: false,
      errorMessage: `[HTTP 401] ${firstTry.data?.message || 'API key is invalid'} (from: ${firstTry.sender})`,
      usedFrom: firstTry.sender
    };
  }

  // Automatic fallback to onboarding@resend.dev if domain is not verified yet
  const fallbackSender = params.from.includes('onboarding@resend.dev')
    ? params.from
    : FALLBACK_RESEND_FROM;

  const fallbackTry = await attemptSend(fallbackSender, params.to, params.apiKey);
  if (fallbackTry.ok) {
    return { ok: true, id: fallbackTry.data?.id, usedFrom: fallbackTry.sender };
  }

  // If Resend sandbox mode restricts batch recipients on onboarding@resend.dev, attempt each recipient individually
  if (params.to.length > 1) {
    let anySuccess = false;
    let firstMessageId: string | undefined;
    for (const singleRecipient of params.to) {
      const singleTry = await attemptSend(fallbackSender, [singleRecipient], params.apiKey);
      if (singleTry.ok) {
        anySuccess = true;
        if (!firstMessageId) firstMessageId = singleTry.data?.id;
      }
    }
    if (anySuccess) {
      return { ok: true, id: firstMessageId, usedFrom: fallbackSender };
    }
  }

  return {
    ok: false,
    errorMessage: `[HTTP ${fallbackTry.status || firstTry.status}] ${fallbackTry.data?.message || firstTry.data?.message || 'Resend API error'} (from: ${firstTry.sender})`,
    usedFrom: firstTry.sender
  };
}

// In-memory fingerprint cache so an invalid/revoked RESEND_API_KEY (HTTP 401) does not
// repeatedly hit api.resend.com and spam 401 warnings on every outgoing email.
// Automatically resets when the configured RESEND_API_KEY value changes.
const _invalidResendKeyFingerprints = new Set<string>();

function getResendKeyFingerprint(apiKey: string): string {
  return crypto.createHash('sha256').update(apiKey).digest('hex').slice(0, 16);
}

export function resetResendAuthCacheForTests(): void {
  _invalidResendKeyFingerprints.clear();
}

export async function dispatchTransactionalEmail(
  params: {
    to: string[];
    replyTo?: string;
    subject: string;
    html: string;
    text: string;
    allowSendGrid?: boolean;
  },
  deps?: {
    fetchFn?: typeof fetch;
    createTransportFn?: typeof nodemailer.createTransport;
  }
): Promise<EmailDispatchResult> {
  const recipientLabel = params.to.join(', ');
  const timestamp = new Date().toISOString();
  const rawResendFrom = cleanEnvValue(process.env.RESEND_FROM);
  const rawSmtpFrom = cleanEnvValue(process.env.SMTP_FROM);
  const rawSmtpHost = cleanEnvValue(process.env.SMTP_HOST);
  const configuredResendFrom = sanitizeCustomDomainSender(rawResendFrom || DEFAULT_RESEND_FROM);
  const configuredSmtpFrom = sanitizeCustomDomainSender(
    rawSmtpFrom || rawResendFrom || DEFAULT_RESEND_FROM,
    true
  );

  const attemptedProviders: Array<EmailDispatchResult['provider']> = [];
  const providerErrors: string[] = [];

  // 1. Option A: Direct Resend HTTP API (using server-side process.env.RESEND_API_KEY)
  const resendApiKey = getServerResendApiKey();
  const resendFingerprint = resendApiKey ? getResendKeyFingerprint(resendApiKey) : '';
  const resendKnownInvalid = Boolean(resendFingerprint && _invalidResendKeyFingerprints.has(resendFingerprint));

  if (resendApiKey && rawSmtpHost !== 'smtp.resend.com' && !resendKnownInvalid) {
    attemptedProviders.push('resend_api');
    try {
      const res = await sendViaResendHttpApi({
        apiKey: resendApiKey,
        from: configuredResendFrom,
        to: params.to,
        replyTo: params.replyTo,
        subject: params.subject,
        html: params.html,
        text: params.text,
        fetchFn: deps?.fetchFn
      });

      if (res.ok) {
        return {
          success: true,
          provider: 'resend_api',
          messageId: res.id,
          from: res.usedFrom,
          recipient: recipientLabel,
          subject: params.subject,
          timestamp
        };
      }
      const errMsg = res.errorMessage || 'Resend API rejected request';
      providerErrors.push(`Resend: ${errMsg}`);
      if (/\[HTTP 401\]/i.test(errMsg)) {
        _invalidResendKeyFingerprints.add(resendFingerprint);
        console.warn(
          `[EmailService][Resend] Primary API key rejected (${errMsg}). Disabling Resend for this key until updated and using secondary provider.`
        );
      } else {
        console.warn(`[EmailService][Resend] Primary delivery failed (${errMsg}). Falling back to secondary provider if configured.`);
      }
    } catch (err: any) {
      const errMsg = err?.message || 'Network/fetch error';
      providerErrors.push(`Resend: ${errMsg}`);
      console.warn(`[EmailService][Resend] Primary delivery threw exception (${errMsg}). Falling back to secondary provider if configured.`);
    }
  }

  // 2. Option B1: Pooled SMTP (Twilio SendGrid SMTP on 587 STARTTLS / 465 SSL, Gmail, or Custom SMTP)
  const smtpConfig = resolveSmtpConfig();
  if (smtpConfig.configured && rawSmtpHost !== 'smtp.resend.com') {
    attemptedProviders.push('smtp');
    try {
      const transporter = getPooledSmtpTransporter(smtpConfig, deps?.createTransportFn);
      const info = await transporter.sendMail({
        from: smtpConfig.from,
        to: recipientLabel,
        replyTo: params.replyTo,
        subject: params.subject,
        text: params.text,
        html: params.html
      });
      return {
        success: true,
        provider: 'smtp',
        messageId: info.messageId,
        from: smtpConfig.from,
        recipient: recipientLabel,
        subject: params.subject,
        timestamp
      };
    } catch (err: any) {
      const smtpCode = err?.responseCode ? `code ${err.responseCode} ` : '';
      const smtpErrMsg = `${smtpCode}${err?.response || err?.message || 'SMTP transport error'}`.trim();
      providerErrors.push(`SMTP (${smtpConfig.host}:${smtpConfig.port}, from: ${smtpConfig.from}): ${smtpErrMsg}`);
      console.error(`[EmailService][SMTP] Delivery failed on ${smtpConfig.host}:${smtpConfig.port} (from: ${smtpConfig.from}):`, smtpErrMsg);
    }
  }

  // 2b. Option B2: SendGrid v3 HTTP API fallback (works even if outbound SMTP port 587 is blocked or SendGrid SMTP errored)
  if (params.allowSendGrid !== false) {
    const sendGridApiKey = getSendGridApiKey();
    if (sendGridApiKey) {
      attemptedProviders.push('sendgrid_api');
      try {
        const sgRes = await sendViaSendGridHttpApi({
          apiKey: sendGridApiKey,
          from: configuredSmtpFrom,
          to: params.to,
          replyTo: params.replyTo,
          subject: params.subject,
          html: params.html,
          text: params.text,
          fetchFn: deps?.fetchFn
        });
        if (sgRes.ok) {
          return {
            success: true,
            provider: 'sendgrid_api',
            messageId: sgRes.id,
            from: sgRes.usedFrom,
            recipient: recipientLabel,
            subject: params.subject,
            timestamp
          };
        }
        const sgErrMsg = `${sgRes.errorMessage || 'SendGrid API rejected request'} (from: ${sgRes.usedFrom})`;
        providerErrors.push(`SendGridAPI: ${sgErrMsg}`);
        console.error(`[EmailService][SendGridAPI] Delivery failed:`, sgErrMsg);
      } catch (err: any) {
        const sgErrMsg = err?.message || 'Network/fetch error';
        providerErrors.push(`SendGridAPI (from: ${configuredSmtpFrom}): ${sgErrMsg}`);
        console.error(`[EmailService][SendGridAPI] Delivery threw exception (from: ${configuredSmtpFrom}):`, sgErrMsg);
      }
    }
  }

  // 3. Resend SMTP (if SMTP_HOST is explicitly smtp.resend.com)
  if (rawSmtpHost === 'smtp.resend.com') {
    const apiKey = getServerResendApiKey() || cleanEnvValue(process.env.SMTP_PASS);
    if (apiKey) {
      attemptedProviders.push('resend_smtp');
      try {
        const port = Number(cleanEnvValue(process.env.SMTP_PORT)) || 465;
        const createFn = deps?.createTransportFn || nodemailer.createTransport;
        const transporter = createFn({
          host: 'smtp.resend.com',
          port,
          secure: port === 465,
          requireTLS: port === 587,
          auth: { user: 'resend', pass: apiKey },
          connectionTimeout: 10000,
          greetingTimeout: 10000
        });
        const fromAddress = rawSmtpFrom || rawResendFrom || DEFAULT_RESEND_FROM;
        const info = await transporter.sendMail({
          from: fromAddress,
          to: recipientLabel,
          replyTo: params.replyTo,
          subject: params.subject,
          text: params.text,
          html: params.html
        });
        return {
          success: true,
          provider: 'resend_smtp',
          messageId: info.messageId,
          from: fromAddress,
          recipient: recipientLabel,
          subject: params.subject,
          timestamp
        };
      } catch (err: any) {
        const errMsg = err?.response || err?.message || 'Unknown error';
        providerErrors.push(`ResendSMTP: ${errMsg}`);
        console.error('[EmailService][ResendSMTP] Delivery failed:', errMsg);
        return {
          success: false,
          provider: 'resend_smtp',
          errorMessage: `Resend SMTP delivery failed: ${errMsg}`,
          recipient: recipientLabel,
          subject: params.subject,
          timestamp
        };
      }
    }
  }

  if (attemptedProviders.length > 0) {
    const safeDiagnostics = redactPotentialSecrets(providerErrors.join(' | '));
    console.error('[EmailService] All configured email providers failed:', safeDiagnostics);
    const lastProvider = attemptedProviders[attemptedProviders.length - 1];
    return {
      success: false,
      provider: lastProvider,
      from: configuredSmtpFrom || configuredResendFrom,
      recipient: recipientLabel,
      subject: params.subject,
      timestamp,
      providerDiagnostics: safeDiagnostics,
      errorMessage: `Email delivery failed across configured providers (${safeDiagnostics}).`
    };
  }

  return {
    success: false,
    provider: 'queued_fallback',
    messageId: `queued-${Date.now()}`,
    from: configuredResendFrom,
    recipient: recipientLabel,
    subject: params.subject,
    timestamp,
    errorMessage: 'Email delivery service is not configured. Set RESEND_API_KEY or SMTP credentials on the server.'
  };
}

export async function sendFormNotificationEmail(
  formType: FormNotificationType,
  payload: Record<string, any>
): Promise<EmailDispatchResult> {
  const { subject, html, text, replyTo } = buildFormNotificationEmail(formType, payload);
  const recipients = getAdminNotificationRecipients();
  return dispatchTransactionalEmail({
    to: recipients,
    replyTo,
    subject,
    html,
    text,
    allowSendGrid: true
  });
}

export async function sendFreeAdviceTicketEmail(params: {
  ticketId: string;
  fullName: string;
  phone: string;
  email: string;
  qualification: string;
  preferredProgramOrDestination: string;
  message?: string;
  submittedAtIso?: string;
}): Promise<EmailDispatchResult & { whatsappUrl: string; copyBlockText: string }> {
  const appUrl = getConfiguredAppUrl();
  const built = buildFreeAdviceAdminEmail({ ...params, appUrl });
  const recipients = getAdminNotificationRecipients();
  const dispatch = await dispatchTransactionalEmail({
    to: recipients,
    replyTo: built.replyTo,
    subject: built.subject,
    html: built.html,
    text: built.text,
    allowSendGrid: true
  });
  return {
    ...dispatch,
    whatsappUrl: built.whatsappUrl,
    copyBlockText: built.copyBlockText
  };
}

/**
 * Dispatches a 6-digit Email OTP verification code directly to the student's email address
 * using Direct HTTP API (SendGrid v3 REST / Resend REST with verified unikhoj.com domain)
 * or pooled keep-alive SMTP with zero handshake delay (<2 seconds).
 */
export async function sendEmailOtpCode(params: {
  email: string;
  otpCode: string;
  fullName?: string;
  purpose?: 'signup' | 'recovery' | 'signin';
}): Promise<EmailDispatchResult> {
  const targetEmail = (params.email || '').trim().toLowerCase();
  const cleanCode = (params.otpCode || '').trim();
  const studentName = (params.fullName || 'Student').trim();
  const isRecovery = params.purpose === 'recovery';
  const rawAppUrl = getConfiguredAppUrl();
  const isEphemeralPreviewUrl = /(?:^https?:\/\/(?:localhost|127\.0\.0\.1)|\.run\.app\b|\bais-(?:dev|pre)-)/i.test(
    rawAppUrl
  );
  const appUrl = isEphemeralPreviewUrl ? 'https://unikhoj.com' : rawAppUrl;
  const appDomainLabel = appUrl.replace(/^https?:\/\//i, '');
  const rawAdminReplyTo = getAdminNotificationRecipients()[0] || '';
  const smtpFromRaw = resolveSmtpConfig().from;
  const fromEmailMatch = smtpFromRaw.match(/<([^>\s]+@[^>\s]+)>/);
  const senderDomain = (fromEmailMatch?.[1] || smtpFromRaw).split('@')[1]?.toLowerCase() || '';
  const replyToDomain = rawAdminReplyTo.split('@')[1]?.toLowerCase() || '';
  const otpReplyTo =
    rawAdminReplyTo &&
    senderDomain &&
    replyToDomain === senderDomain
      ? rawAdminReplyTo
      : undefined;

  const subject = isRecovery
    ? `${cleanCode} is your UniKhoj Password Recovery Code`
    : `${cleanCode} is your UniKhoj 6-Digit Verification Code`;
  const headingText = isRecovery ? 'Reset Your Account Password' : 'Verify Your Email Address';
  const actionLine = isRecovery
    ? 'enter the 6-digit recovery code below to verify your identity and set a new password.'
    : 'enter the 6-digit verification code below to activate your UniKhoj student account.';

  const html = `
    <div style="font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
      <div style="background:linear-gradient(135deg,#0B2545 0%,#1E3A8A 100%);padding:24px;color:#ffffff;">
        <div style="display:inline-block;padding:4px 10px;border-radius:999px;background:#f97316;color:#ffffff;font-size:10px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;margin-bottom:8px;">
          UNIKHOJ STUDENT VERIFICATION
        </div>
        <h2 style="margin:0;font-size:20px;font-weight:800;color:#ffffff;">
          ${escapeHtml(headingText)}
        </h2>
        <p style="margin:6px 0 0;font-size:13px;color:#cbd5e1;">
          Namaste ${escapeHtml(studentName)}, ${escapeHtml(actionLine)}
        </p>
      </div>
      <div style="padding:28px 24px;text-align:center;">
        <p style="margin:0 0 12px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#64748b;">
          Your 6-Digit Verification Code
        </p>
        <div style="display:inline-block;padding:16px 32px;border-radius:14px;background:#f8fafc;border:2px solid #2563eb;font-family:monospace;font-size:32px;font-weight:800;letter-spacing:0.25em;color:#0f172a;">
          ${escapeHtml(cleanCode)}
        </div>
        <p style="margin:18px 0 0;font-size:12px;color:#64748b;line-height:1.5;">
          This verification code is valid for 10 minutes. Return to <a href="${escapeHtml(appUrl)}" style="color:#2563eb;font-weight:600;">${escapeHtml(appDomainLabel)}</a> to enter this code. If you did not request this code, you can safely ignore this email.
        </p>
      </div>
      <div style="background:#f8fafc;padding:14px 24px;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;text-align:center;">
        UniKhoj Admissions Desk • Birgunj &amp; Kathmandu, Nepal • <a href="${escapeHtml(appUrl)}" style="color:#2563eb;text-decoration:none;">${escapeHtml(appDomainLabel)}</a>
      </div>
    </div>
  `.trim();

  const text = [
    `Namaste ${studentName},`,
    '',
    `Your UniKhoj 6-digit verification code is: ${cleanCode}`,
    '',
    `Enter this 6-digit code in the verification screen at ${appUrl} to ${
      isRecovery ? 'reset your password' : 'activate your student account'
    }.`,
    'This code expires in 10 minutes.',
    '',
    `UniKhoj Admissions Desk (${appUrl})`
  ].join('\n');

  return dispatchTransactionalEmail({
    to: [targetEmail],
    replyTo: otpReplyTo,
    subject,
    html,
    text,
    allowSendGrid: true
  });
}

/**
 * Determines whether any email provider credentials are provided in the environment
 */
export function isEmailConfigured(): boolean {
  return Boolean(resolveSmtpConfig().configured || getServerResendApiKey());
}

/**
 * Returns current email provider diagnostics for Admin Console
 * (Without ever revealing raw secrets or keys)
 */
export function getEmailProviderInfo() {
  const rawSmtpHost = cleanEnvValue(process.env.SMTP_HOST);
  const rawSmtpFrom = cleanEnvValue(process.env.SMTP_FROM);
  const rawResendFrom = cleanEnvValue(process.env.RESEND_FROM);
  const isResendSmtp = rawSmtpHost === 'smtp.resend.com';
  const recipients = getAdminNotificationRecipients();
  const recipientStr = recipients.join(', ');
  const smtpConfig = resolveSmtpConfig();
  const resendConfigured = Boolean(getServerResendApiKey());
  const appUrl = getConfiguredAppUrl();

  // 1. Both Resend API and SMTP configured (recommended dual-provider setup)
  if (resendConfigured && smtpConfig.configured && !isResendSmtp) {
    return {
      configured: true,
      provider: `Resend API + ${smtpConfig.host === 'smtp.sendgrid.net' ? 'SendGrid SMTP Fallback' : 'SMTP Fallback'}`,
      primaryProvider: 'Resend API',
      fallbackProvider: smtpConfig.host === 'smtp.sendgrid.net' ? 'Twilio SendGrid SMTP' : 'Standard SMTP',
      host: smtpConfig.host,
      port: String(smtpConfig.port),
      user: smtpConfig.user,
      from: sanitizeCustomDomainSender(rawResendFrom || DEFAULT_RESEND_FROM),
      fallbackFrom: smtpConfig.from,
      recipient: recipientStr,
      appUrl,
      note: `Dual-provider mode active: Resend primary with automatic fallback to ${smtpConfig.host}:${smtpConfig.port}.`
    };
  }

  // 2. Standard / SendGrid / Gmail SMTP explicitly configured
  if (smtpConfig.configured && !isResendSmtp) {
    return {
      configured: true,
      provider:
        smtpConfig.host === 'smtp.gmail.com'
          ? 'Gmail SMTP (App Password)'
          : smtpConfig.host === 'smtp.sendgrid.net'
          ? 'Twilio SendGrid SMTP'
          : 'Standard SMTP',
      host: smtpConfig.host,
      port: String(smtpConfig.port),
      user: smtpConfig.user,
      from: smtpConfig.from,
      recipient: recipientStr,
      appUrl,
      note: 'Using configured SMTP credentials for real-time OTP and lead email delivery.'
    };
  }

  // 3. Resend SMTP explicitly selected
  if (isResendSmtp) {
    const fromAddress = rawSmtpFrom || rawResendFrom || DEFAULT_RESEND_FROM;
    return {
      configured: Boolean(resendConfigured || cleanEnvValue(process.env.SMTP_PASS)),
      provider: 'Resend SMTP',
      host: 'smtp.resend.com',
      port: cleanEnvValue(process.env.SMTP_PORT) || '465',
      user: 'resend',
      from: fromAddress,
      recipient: recipientStr,
      appUrl,
      note: 'Resend SMTP requires a verified sender domain on resend.com/domains.'
    };
  }

  // 4. Resend API mode
  if (resendConfigured) {
    const fromAddress = sanitizeCustomDomainSender(rawResendFrom || DEFAULT_RESEND_FROM);

    return {
      configured: true,
      provider: 'Resend API',
      transport: 'HTTPS (api.resend.com)',
      smtpVariablesNeeded: false,
      smtpCanRemainEmpty: true,
      from: fromAddress,
      recipient: recipientStr,
      appUrl,
      verifiedDomainRequired: true,
      note: `Sends real-time notifications to ${recipientStr}.`
    };
  }

  // 5. Fallback internal queue
  return {
    configured: false,
    provider: 'Internal Queue (Simulated / Queued)',
    from: rawResendFrom || DEFAULT_RESEND_FROM,
    recipient: recipientStr,
    appUrl,
    note: 'Configure SMTP or RESEND_API_KEY in environment for live email delivery.'
  };
}

/**
 * Dispatch lead notification email
 */
export async function sendLeadNotificationEmail(
  lead: StudentLead,
  adminBaseUrl: string = BUSINESS_CONFIG.domain,
  customRecipient?: string
): Promise<EmailDispatchResult> {
  const recipients = customRecipient ? [customRecipient] : getAdminNotificationRecipients();
  const subject = formatLeadEmailSubject(lead.id, String(lead.inquiryCategory));
  const html = generateLeadEmailHtml(lead, adminBaseUrl);
  const text = generateLeadEmailText(lead, adminBaseUrl);

  return dispatchTransactionalEmail({
    to: recipients,
    replyTo: lead.email || BUSINESS_CONFIG.leadNotificationEmail,
    subject,
    html,
    text,
    allowSendGrid: true
  });
}
