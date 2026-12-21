import { validateNepalPhone } from './phoneValidation.ts';

export const FREE_ADVICE_QUALIFICATION_OPTIONS = [
  'NEB +2 Science (PCM / PCB)',
  'NEB +2 Management / Commerce',
  'NEB +2 Humanities / Law',
  'CTEVT 3-Year Diploma',
  'A-Levels / CBSE / IB Class 12',
  'Bachelor Graduate (Applying for Masters)',
  'Class 10 / SEE Completed'
] as const;

export interface FreeAdviceFormInput {
  fullName: string;
  phone: string;
  email: string;
  qualification: string;
  preferredProgramOrDestination: string;
  message?: string;
  website?: string; // Honeypot field — must stay empty for real users
}

export interface FreeAdviceValidationResult {
  valid: boolean;
  isBotSpam: boolean;
  error: string | null;
  fieldErrors: Partial<Record<keyof FreeAdviceFormInput, string>>;
  normalized: {
    fullName: string;
    phone: string;
    email: string;
    qualification: string;
    preferredProgramOrDestination: string;
    message: string;
  };
}

export interface FreeAdviceTicketRecord {
  ticketId: string;
  status: 'Open' | 'In Progress' | 'Resolved';
  fullName: string;
  phone: string;
  whatsappDigits: string;
  email: string;
  qualification: string;
  preferredProgramOrDestination: string;
  message: string;
  sourcePage?: string;
  createdAt: string;
  emailDelivered: boolean;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Normalizes a phone number cleanly while preserving non-Nepal country codes.
 * If a 10-digit Nepali mobile number (97/98/9...) is provided without a country code,
 * prepends 977 for WhatsApp and +977 for tel: links.
 */
export function sanitizePhoneForWhatsAppAndTel(rawPhone?: string): {
  whatsappDigits: string;
  telHref: string;
  formattedDisplay: string;
} {
  const trimmed = String(rawPhone || '').trim();
  const rawDigits = trimmed.replace(/\D/g, '');
  const hadExplicitPlus = trimmed.startsWith('+');

  let digits = rawDigits;
  if (!digits) {
    return { whatsappDigits: '', telHref: '', formattedDisplay: '' };
  }

  if (!hadExplicitPlus && digits.length === 10 && digits.startsWith('9')) {
    digits = `977${digits}`;
  } else if (!hadExplicitPlus && digits.startsWith('00')) {
    digits = digits.slice(2);
  }

  return {
    whatsappDigits: digits,
    telHref: `tel:+${digits}`,
    formattedDisplay: trimmed.startsWith('+') ? trimmed : `+${digits}`
  };
}

export function validateFreeAdviceInput(input: FreeAdviceFormInput): FreeAdviceValidationResult {
  const honeypot = String(input.website || '').trim();
  if (honeypot.length > 0) {
    return {
      valid: false,
      isBotSpam: true,
      error: 'Spam check triggered.',
      fieldErrors: {},
      normalized: {
        fullName: '',
        phone: '',
        email: '',
        qualification: '',
        preferredProgramOrDestination: '',
        message: ''
      }
    };
  }

  const fullName = String(input.fullName || '').trim();
  const phone = String(input.phone || '').trim();
  const email = String(input.email || '').trim().toLowerCase();
  const qualification = String(input.qualification || '').trim();
  const preferredProgramOrDestination = String(input.preferredProgramOrDestination || '').trim();
  const message = String(input.message || '').trim().slice(0, 2000);

  const fieldErrors: Partial<Record<keyof FreeAdviceFormInput, string>> = {};

  if (fullName.length < 2) {
    fieldErrors.fullName = 'Please enter your full name (at least 2 characters).';
  } else if (fullName.length > 120) {
    fieldErrors.fullName = 'Full name cannot exceed 120 characters.';
  }

  const phoneCheck = validateNepalPhone(phone);
  if (!phoneCheck.valid) {
    fieldErrors.phone = phoneCheck.error!;
  }

  if (!email || !EMAIL_REGEX.test(email)) {
    fieldErrors.email = 'Please enter a valid email address.';
  }

  if (qualification.length < 2) {
    fieldErrors.qualification = 'Please select or enter your current qualification/class.';
  }

  if (preferredProgramOrDestination.length < 2) {
    fieldErrors.preferredProgramOrDestination =
      'Please specify your preferred course, university, or destination.';
  }

  const firstError =
    fieldErrors.fullName ||
    fieldErrors.phone ||
    fieldErrors.email ||
    fieldErrors.qualification ||
    fieldErrors.preferredProgramOrDestination ||
    null;

  return {
    valid: Object.keys(fieldErrors).length === 0,
    isBotSpam: false,
    error: firstError,
    fieldErrors,
    normalized: {
      fullName,
      phone,
      email,
      qualification,
      preferredProgramOrDestination,
      message
    }
  };
}

function escapeHtml(val: unknown): string {
  return String(val ?? 'N/A')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildFreeAdviceAdminEmail(params: {
  ticketId: string;
  fullName: string;
  phone: string;
  email: string;
  qualification: string;
  preferredProgramOrDestination: string;
  message?: string;
  submittedAtIso?: string;
  appUrl?: string;
}): {
  subject: string;
  html: string;
  text: string;
  replyTo: string;
  whatsappUrl: string;
  telHref: string;
  mailtoHref: string;
  copyBlockText: string;
} {
  const {
    ticketId,
    fullName,
    phone,
    email,
    qualification,
    preferredProgramOrDestination,
    message,
    submittedAtIso,
    appUrl
  } = params;

  const cleanAppUrl = String(appUrl || 'https://unikhoj.com').trim().replace(/\/+$/, '') || 'https://unikhoj.com';
  const adminConsoleUrl = `${cleanAppUrl}/admin`;

  const timestampIso = submittedAtIso || new Date().toISOString();
  const timestampNpt = new Date(timestampIso).toLocaleString('en-US', {
    timeZone: 'Asia/Kathmandu'
  });

  const { whatsappDigits, telHref, formattedDisplay } = sanitizePhoneForWhatsAppAndTel(phone);
  const waMessage = `Namaste ${fullName}, this is the UniKhoj Counseling Desk following up on your Free Advice Ticket #${ticketId} regarding ${preferredProgramOrDestination}.`;
  const whatsappUrl = whatsappDigits
    ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(waMessage)}`
    : '';
  const mailtoSubject = `Re: UniKhoj Free Advice Ticket #${ticketId} (${preferredProgramOrDestination})`;
  const mailtoHref = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(mailtoSubject)}`;

  const cleanMessage = (message || '').trim() || 'Requested free admission & scholarship guidance.';
  const subject = `[New Free Advice Ticket: #${ticketId}] ${fullName} - ${preferredProgramOrDestination}`;

  const copyBlockText = [
    `Ticket ID: #${ticketId}`,
    `Status: Open`,
    `Submitted: ${timestampNpt} NPT (${timestampIso})`,
    `Full Name: ${fullName}`,
    `WhatsApp / Phone: ${formattedDisplay || phone}`,
    `Email: ${email}`,
    `Current Qualification: ${qualification}`,
    `Preferred Course / Uni / Destination: ${preferredProgramOrDestination}`,
    `Message / Query: ${cleanMessage}`
  ].join('\n');

  const rows: Array<{ label: string; value: string }> = [
    { label: 'Ticket ID', value: `#${ticketId}` },
    { label: 'Ticket Status', value: 'Open' },
    { label: 'Submitted At', value: `${timestampNpt} (NPT)` },
    { label: 'Full Name', value: fullName },
    { label: 'WhatsApp / Phone', value: formattedDisplay || phone },
    { label: 'Email Address', value: email },
    { label: 'Current Qualification / Class', value: qualification },
    { label: 'Preferred Course / University / Destination', value: preferredProgramOrDestination },
    { label: 'Message / Query', value: cleanMessage }
  ];

  const rowsHtml = rows
    .map(
      (row) => `
      <tr>
        <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;font-weight:700;color:#334155;width:38%;font-size:13px;background:#f8fafc;">
          ${escapeHtml(row.label)}
        </td>
        <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#0f172a;font-size:13px;">
          ${escapeHtml(row.value)}
        </td>
      </tr>`
    )
    .join('');

  const html = `
    <div style="font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:660px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
      <div style="background:linear-gradient(135deg,#0B2545 0%,#1E3A8A 100%);padding:22px 24px;color:#ffffff;">
        <div style="display:inline-block;padding:4px 10px;border-radius:999px;background:#0d9488;color:#ffffff;font-size:10px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;margin-bottom:8px;">
          FREE ADVICE TICKET • #${escapeHtml(ticketId)}
        </div>
        <h2 style="margin:0;font-size:18px;font-weight:800;line-height:1.35;color:#ffffff;">
          ${escapeHtml(subject)}
        </h2>
        <p style="margin:6px 0 0;font-size:12px;color:#cbd5e1;">
          Status: <strong>Open</strong> • Received on ${escapeHtml(timestampNpt)} (NPT)
        </p>
      </div>

      <div style="padding:20px 24px;">
        <h3 style="margin:0 0 10px;font-size:13px;font-weight:800;text-transform:uppercase;letter-spacing:0.06em;color:#334155;">
          Structured Student Profile
        </h3>
        <table style="width:100%;border-collapse:collapse;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>

        <div style="margin-top:20px;">
          <h3 style="margin:0 0 8px;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:0.06em;color:#334155;">
            One-Tap Copy Summary (Plain Text)
          </h3>
          <pre style="margin:0;padding:12px 14px;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:10px;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:12px;line-height:1.5;color:#0f172a;white-space:pre-wrap;word-break:break-word;">${escapeHtml(
            copyBlockText
          )}</pre>
        </div>

        <div style="margin-top:22px;padding:16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;text-align:center;">
          <div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.06em;color:#475569;margin-bottom:12px;">
            Direct 1-Click Counselor Actions
          </div>
          <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:10px;">
            ${
              whatsappUrl
                ? `<a href="${escapeHtml(
                    whatsappUrl
                  )}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:#16a34a;color:#ffffff;font-weight:800;font-size:13px;padding:10px 18px;border-radius:10px;text-decoration:none;margin:4px;">WhatsApp Student</a>`
                : ''
            }
            ${
              telHref
                ? `<a href="${escapeHtml(
                    telHref
                  )}" style="display:inline-block;background:#0f172a;color:#ffffff;font-weight:800;font-size:13px;padding:10px 18px;border-radius:10px;text-decoration:none;margin:4px;">Call ${escapeHtml(
                    formattedDisplay
                  )}</a>`
                : ''
            }
            <a href="${escapeHtml(
              mailtoHref
            )}" style="display:inline-block;background:#2563eb;color:#ffffff;font-weight:800;font-size:13px;padding:10px 18px;border-radius:10px;text-decoration:none;margin:4px;">Reply via Email</a>
            <a href="${escapeHtml(
              adminConsoleUrl
            )}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:#0d9488;color:#ffffff;font-weight:800;font-size:13px;padding:10px 18px;border-radius:10px;text-decoration:none;margin:4px;">Open Admin Desk</a>
          </div>
        </div>
      </div>

      <div style="background:#f8fafc;padding:12px 24px;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;text-align:center;">
        UniKhoj Counseling Desk • Automated Ticket Dispatch (#${escapeHtml(ticketId)}) • <a href="${escapeHtml(cleanAppUrl)}" style="color:#2563eb;text-decoration:none;">${escapeHtml(cleanAppUrl)}</a>
      </div>
    </div>
  `.trim();

  const text = [
    subject,
    '========================================',
    copyBlockText,
    '========================================',
    'DIRECT COUNSELOR ACTIONS:',
    whatsappUrl ? `WhatsApp Student: ${whatsappUrl}` : 'WhatsApp Student: N/A',
    telHref ? `Call Student: ${telHref}` : 'Call Student: N/A',
    `Reply via Email: ${mailtoHref}`,
    `Admin Console: ${adminConsoleUrl}`
  ].join('\n');

  return {
    subject,
    html,
    text,
    replyTo: email,
    whatsappUrl,
    telHref,
    mailtoHref,
    copyBlockText
  };
}
