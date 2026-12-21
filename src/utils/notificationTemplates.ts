export type NotificationFormType =
  | 'admission_inquiry'
  | 'scholarship_lead'
  | 'unimatch_submission'
  | 'student_connect'
  | 'online_admission';

export type AdmissionSourcePage = 'explore' | 'compare' | 'unimatch';

/**
 * Normalizes any source feature string to one of the 3 allowed source_page values:
 * 'explore' | 'compare' | 'unimatch'
 */
export function normalizeSourcePage(raw?: string): AdmissionSourcePage {
  if (!raw) return 'explore';
  const lower = raw.toLowerCase();
  if (lower.includes('compare')) return 'compare';
  if (lower.includes('unimatch') || lower.includes('match')) return 'unimatch';
  return 'explore';
}

/**
 * Formats any raw phone/WhatsApp string into a clean https://wa.me/<digits> URL.
 * Automatically prepends '977' for 10-digit Nepali mobile numbers starting with 97 or 98.
 */
export function formatWhatsAppDirectUrl(rawPhone?: string, studentName?: string): string {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  let normalized = digits;

  if (!normalized) {
    normalized = '9779814702109';
  } else if (normalized.length === 10 && (normalized.startsWith('98') || normalized.startsWith('97'))) {
    normalized = `977${normalized}`;
  } else if (normalized.startsWith('00')) {
    normalized = normalized.slice(2);
  } else if (normalized.length === 11 && normalized.startsWith('09')) {
    normalized = `977${normalized.slice(1)}`;
  }

  const greeting = studentName
    ? `Namaste ${studentName}, this is the UniKhoj Admissions Team regarding your recent inquiry.`
    : `Namaste, this is the UniKhoj Admissions Team regarding your recent inquiry.`;

  return `https://wa.me/${normalized}?text=${encodeURIComponent(greeting)}`;
}

/**
 * Generates a unique UniKhoj tracking ID in the format US-XXXXXX
 */
export function generateTrackingId(): string {
  const randomSix = Math.floor(100000 + Math.random() * 900000);
  return `US-${randomSix}`;
}

function escapeHtml(value: unknown): string {
  if (value === null || value === undefined || value === '') return 'N/A';
  if (Array.isArray(value)) {
    return value.length > 0 ? escapeHtml(value.join(', ')) : 'None';
  }
  if (typeof value === 'boolean') {
    return value ? 'Yes' : 'No';
  }
  if (typeof value === 'object') {
    try {
      return escapeHtml(JSON.stringify(value));
    } catch {
      return String(value);
    }
  }
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

interface TableRow {
  label: string;
  value: unknown;
  isLink?: boolean;
}

function renderHtmlEmailLayout(options: {
  badgeText: string;
  badgeColor: string;
  headline: string;
  subheadline: string;
  rows: TableRow[];
  whatsappPhone?: string;
  studentName?: string;
  extraHtml?: string;
}): string {
  const waUrl = formatWhatsAppDirectUrl(options.whatsappPhone, options.studentName);
  const cleanDigits = String(options.whatsappPhone || '').replace(/\D/g, '');

  const rowsHtml = options.rows
    .map((r) => {
      const valStr = r.value === null || r.value === undefined || r.value === '' ? 'N/A' : String(r.value);
      const renderedValue =
        r.isLink && valStr.startsWith('http')
          ? `<a href="${escapeHtml(valStr)}" target="_blank" rel="noopener noreferrer" style="color: #ea580c; font-weight: 700; text-decoration: underline;">View Uploaded Document ↗</a>`
          : escapeHtml(r.value);

      return `
        <tr>
          <td style="padding: 11px 14px; border-bottom: 1px solid #e2e8f0; font-weight: 600; color: #475569; width: 38%; font-size: 13px; vertical-align: top; background-color: #f8fafc;">
            ${escapeHtml(r.label)}
          </td>
          <td style="padding: 11px 14px; border-bottom: 1px solid #e2e8f0; color: #0f172a; font-weight: 600; font-size: 13px; vertical-align: top;">
            ${renderedValue}
          </td>
        </tr>`;
    })
    .join('');

  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 640px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(15, 23, 42, 0.06);">
      <div style="background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); padding: 24px 28px; color: #ffffff;">
        <span style="display: inline-block; background-color: ${options.badgeColor}; color: #ffffff; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; padding: 4px 10px; border-radius: 999px; margin-bottom: 10px;">
          ${escapeHtml(options.badgeText)}
        </span>
        <h2 style="margin: 0; font-size: 20px; font-weight: 800; line-height: 1.3; color: #ffffff;">
          ${escapeHtml(options.headline)}
        </h2>
        <p style="margin: 6px 0 0 0; font-size: 13px; color: #cbd5e1;">
          ${escapeHtml(options.subheadline)}
        </p>
      </div>

      <div style="padding: 24px 28px;">
        <table style="width: 100%; border-collapse: collapse; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>

        ${options.extraHtml || ''}

        ${
          cleanDigits
            ? `
        <div style="margin-top: 24px; text-align: center; padding: 18px; background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 12px;">
          <p style="margin: 0 0 12px 0; font-size: 12px; font-weight: 700; color: #166534; text-transform: uppercase; letter-spacing: 0.05em;">
            Instant Student Outreach
          </p>
          <a href="${waUrl}" target="_blank" rel="noopener noreferrer" style="display: inline-block; background-color: #16a34a; color: #ffffff; font-weight: 800; font-size: 14px; padding: 12px 24px; border-radius: 10px; text-decoration: none; box-shadow: 0 3px 10px rgba(22, 163, 74, 0.25);">
            💬 Chat on WhatsApp (${escapeHtml(options.whatsappPhone)})
          </a>
        </div>`
            : ''
        }

        <p style="margin: 22px 0 0 0; font-size: 11px; color: #94a3b8; text-align: center;">
          UniKhoj Real-Time Lead Notification Engine • Sent to unikhoj.hq@gmail.com
        </p>
      </div>
    </div>
  `;
}

/**
 * Builds the exact subject, HTML body, and text fallback for all 5 UniKhoj lead-generation forms.
 */
export function buildFormNotificationEmail(
  formType: NotificationFormType,
  payload: Record<string, any>
): {
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
} {
  const timestamp = new Date().toLocaleString('en-US', { timeZone: 'Asia/Kathmandu' }) + ' NPT';

  switch (formType) {
    case 'admission_inquiry': {
      const studentName = payload.student_name || payload.full_name || 'Student';
      const fullName = payload.full_name || studentName;
      const targetUniversity = payload.target_university || 'Partner University';
      const targetCourse = payload.target_course || 'Not Specified';
      const whatsapp = payload.whatsapp_number || payload.phone || '';
      const email = payload.email || '';
      const percentage = payload.academic_percentage || 'Not Provided';
      const sourcePage = normalizeSourcePage(payload.source_page || payload.source_feature);
      const message = payload.message || 'Direct application inquiry submitted via UniKhoj.';

      const subject = `🎓 New University Application: ${studentName} for ${targetUniversity}`;
      const rows: TableRow[] = [
        { label: 'Full Name', value: fullName },
        { label: 'Student Name', value: studentName },
        { label: 'Email Address', value: email },
        { label: 'WhatsApp Number', value: whatsapp },
        { label: 'Target University', value: targetUniversity },
        { label: 'Target Course', value: targetCourse },
        { label: 'Academic Percentage / GPA', value: percentage },
        { label: 'Source Page', value: sourcePage },
        { label: 'Message / Notes', value: message },
        { label: 'Submitted At', value: timestamp },
      ];

      const html = renderHtmlEmailLayout({
        badgeText: `Admission Inquiry • ${sourcePage.toUpperCase()}`,
        badgeColor: '#ea580c',
        headline: subject,
        subheadline: `Saved to Supabase table: public.admission_inquiries`,
        rows,
        whatsappPhone: whatsapp,
        studentName,
      });

      const text = `${subject}\nFull Name: ${fullName}\nEmail: ${email}\nWhatsApp: ${whatsapp}\nUniversity: ${targetUniversity}\nCourse: ${targetCourse}\nPercentage: ${percentage}\nSource: ${sourcePage}\nMessage: ${message}\nWhatsApp Link: ${formatWhatsAppDirectUrl(whatsapp, studentName)}`;

      return { subject, html, text, replyTo: email || undefined };
    }

    case 'scholarship_lead': {
      const fullName = payload.full_name || payload.student_name || 'Student';
      const targetCourse = payload.target_course || 'General Program';
      const whatsapp = payload.whatsapp_number || payload.phone || '';
      const email = payload.email || '';
      const scholarshipInterest = payload.scholarship_interest || '50+ Scholarships PDF Guide';
      const sourcePage = payload.source_page || 'scholarships';

      const subject = `📄 Scholarship PDF Lead: ${fullName} (${targetCourse})`;
      const rows: TableRow[] = [
        { label: 'Full Name', value: fullName },
        { label: 'WhatsApp Number', value: whatsapp },
        { label: 'Email Address', value: email },
        { label: 'Target Course', value: targetCourse },
        { label: 'Scholarship Interest', value: scholarshipInterest },
        { label: 'Source Page', value: sourcePage },
        { label: 'Submitted At', value: timestamp },
      ];

      const html = renderHtmlEmailLayout({
        badgeText: 'Scholarship PDF Unlock',
        badgeColor: '#2563eb',
        headline: subject,
        subheadline: `Saved to Supabase table: public.scholarship_leads`,
        rows,
        whatsappPhone: whatsapp,
        studentName: fullName,
      });

      const text = `${subject}\nFull Name: ${fullName}\nWhatsApp: ${whatsapp}\nEmail: ${email}\nTarget Course: ${targetCourse}\nScholarship Interest: ${scholarshipInterest}\nSource Page: ${sourcePage}\nWhatsApp Link: ${formatWhatsAppDirectUrl(whatsapp, fullName)}`;

      return { subject, html, text, replyTo: email || undefined };
    }

    case 'unimatch_submission': {
      const fullName = payload.full_name || 'Student';
      const budget = payload.max_annual_budget || 'Flexible';
      const targetProgram = payload.target_program || 'General';
      const whatsapp = payload.whatsapp_number || '';
      const email = payload.email || '';
      const qualification = payload.qualification || '';
      const academicScore = payload.academic_score || '';
      const entrancePathway = payload.entrance_pathway || '';
      const preferredStates = Array.isArray(payload.preferred_states)
        ? payload.preferred_states.join(', ')
        : payload.preferred_states || 'All India';
      const hostelRequired = Boolean(payload.hostel_required);
      const scholarshipPriority = payload.scholarship_priority || '';
      const matchedUniversities = Array.isArray(payload.matched_universities)
        ? payload.matched_universities
            .map((u: any) => (typeof u === 'string' ? u : `${u.name || u.university} (${u.matchScore || u.score || ''}%)`))
            .join(', ')
        : payload.matched_universities || 'Top Ranked Matches';

      const subject = `🎯 New UniMatch Profile: ${fullName} - Budget ${budget} (${targetProgram})`;
      const rows: TableRow[] = [
        { label: 'Full Name', value: fullName },
        { label: 'Email Address', value: email },
        { label: 'WhatsApp Number', value: whatsapp },
        { label: 'Target Program', value: targetProgram },
        { label: 'Max Annual Budget', value: budget },
        { label: 'Qualification', value: qualification },
        { label: 'Academic Score', value: academicScore },
        { label: 'Entrance Pathway', value: entrancePathway },
        { label: 'Preferred States', value: preferredStates },
        { label: 'Hostel Required', value: hostelRequired ? 'Yes' : 'No' },
        { label: 'Scholarship Priority', value: scholarshipPriority },
        { label: 'Matched Universities', value: matchedUniversities },
        { label: 'Submitted At', value: timestamp },
      ];

      const html = renderHtmlEmailLayout({
        badgeText: 'UniMatch AI Eligibility Engine',
        badgeColor: '#7c3aed',
        headline: subject,
        subheadline: `Saved to Supabase table: public.unimatch_submissions`,
        rows,
        whatsappPhone: whatsapp,
        studentName: fullName,
      });

      const text = `${subject}\nFull Name: ${fullName}\nEmail: ${email}\nWhatsApp: ${whatsapp}\nProgram: ${targetProgram}\nBudget: ${budget}\nQualification: ${qualification}\nScore: ${academicScore}\nMatched Universities: ${matchedUniversities}\nWhatsApp Link: ${formatWhatsAppDirectUrl(whatsapp, fullName)}`;

      return { subject, html, text, replyTo: email || undefined };
    }

    case 'student_connect': {
      const studentName = payload.student_name || payload.full_name || 'Student';
      const mentorName = payload.mentor_name || 'Senior Mentor';
      const mentorUniversity = payload.mentor_university || 'Partner University';
      const whatsapp = payload.whatsapp_number || payload.phone || '';
      const email = payload.email || '';
      const currentEducation = payload.current_education || 'Class 12 / +2';
      const question = payload.question_or_message || 'Requested 1-on-1 mentorship session.';

      const subject = `🤝 Mentor Connect Request: ${studentName} wants to talk to ${mentorName}`;
      const rows: TableRow[] = [
        { label: 'Student Name', value: studentName },
        { label: 'WhatsApp Number', value: whatsapp },
        { label: 'Email Address', value: email },
        { label: 'Current Education', value: currentEducation },
        { label: 'Requested Mentor Name', value: mentorName },
        { label: 'Mentor University', value: mentorUniversity },
        { label: 'Question / Message', value: question },
        { label: 'Submitted At', value: timestamp },
      ];

      const html = renderHtmlEmailLayout({
        badgeText: 'Connect With Students (CWS)',
        badgeColor: '#0d9488',
        headline: subject,
        subheadline: `Saved to Supabase table: public.student_connect_requests`,
        rows,
        whatsappPhone: whatsapp,
        studentName,
      });

      const text = `${subject}\nStudent: ${studentName}\nWhatsApp: ${whatsapp}\nEmail: ${email}\nEducation: ${currentEducation}\nMentor: ${mentorName} (${mentorUniversity})\nQuestion: ${question}\nWhatsApp Link: ${formatWhatsAppDirectUrl(whatsapp, studentName)}`;

      return { subject, html, text, replyTo: email || undefined };
    }

    case 'online_admission': {
      const fullName = payload.full_name || 'Student';
      const targetUniversity = payload.target_university || 'Selected University';
      const targetProgram = payload.target_program || 'Selected Program';
      const trackingId = payload.tracking_id || 'US-PENDING';
      const whatsapp = payload.whatsapp_number || '';
      const email = payload.email || '';
      const addressNepal = payload.permanent_address_nepal || 'Nepal';
      const qualification = payload.highest_qualification || '+2 / NEB';
      const class12Percentage = payload.class_12_percentage || 'N/A';
      const doc10Url = payload.class_10_marksheet_url || 'Not Uploaded';
      const doc12Url = payload.class_12_transcript_url || 'Not Uploaded';
      const docIdUrl = payload.citizenship_or_passport_url || 'Not Uploaded';
      const status = payload.application_status || 'Submitted';

      const subject = `🚀 URGENT: Full Online Admission & Documents Submitted by ${fullName} (${targetUniversity})`;
      const rows: TableRow[] = [
        { label: 'Tracking ID', value: trackingId },
        { label: 'Full Name', value: fullName },
        { label: 'Target University', value: targetUniversity },
        { label: 'Target Program', value: targetProgram },
        { label: 'WhatsApp Number', value: whatsapp },
        { label: 'Email Address', value: email },
        { label: 'Permanent Address (Nepal)', value: addressNepal },
        { label: 'Highest Qualification', value: qualification },
        { label: 'Class 12 Percentage / GPA', value: class12Percentage },
        { label: 'Application Status', value: status },
        { label: '10th Marksheet URL', value: doc10Url, isLink: true },
        { label: '12th Transcript URL', value: doc12Url, isLink: true },
        { label: 'Citizenship / Passport URL', value: docIdUrl, isLink: true },
        { label: 'Submitted At', value: timestamp },
      ];

      const html = renderHtmlEmailLayout({
        badgeText: `Online Admission • ID: ${trackingId}`,
        badgeColor: '#dc2626',
        headline: subject,
        subheadline: `Saved to Supabase table: public.online_admission_applications & bucket: student-documents`,
        rows,
        whatsappPhone: whatsapp,
        studentName: fullName,
      });

      const text = `${subject}\nTracking ID: ${trackingId}\nFull Name: ${fullName}\nUniversity: ${targetUniversity}\nProgram: ${targetProgram}\nWhatsApp: ${whatsapp}\nEmail: ${email}\nAddress: ${addressNepal}\nQualification: ${qualification} (${class12Percentage})\n10th Marksheet: ${doc10Url}\n12th Transcript: ${doc12Url}\nCitizenship/Passport: ${docIdUrl}\nWhatsApp Link: ${formatWhatsAppDirectUrl(whatsapp, fullName)}`;

      return { subject, html, text, replyTo: email || undefined };
    }
  }
}
