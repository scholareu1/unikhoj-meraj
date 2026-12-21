/**
 * Lead Management Utilities
 * Validation, duplicate checks, email formatting, and CSV export logic
 */

import type { StudentLead, LeadStatus, LeadInquiryCategory } from '../types/index.ts';
import { BUSINESS_CONFIG } from '../config/business.ts';
import { validateNepalPhone } from './phoneValidation.ts';

export interface LeadValidationResult {
  isValid: boolean;
  errors: Record<string, string>;
}

/**
 * Validate incoming lead payload
 */
export function validateLeadInput(data: Partial<StudentLead>): LeadValidationResult {
  const errors: Record<string, string> = {};

  if (!data.studentName || data.studentName.trim().length < 2) {
    errors.studentName = 'Full name must be at least 2 characters.';
  }

  // Validate phone: strictly 10 digits or optional +977 followed by 10 digits
  const phoneCheck = validateNepalPhone(data.phone || '');
  if (!phoneCheck.valid) {
    errors.phone = phoneCheck.error!;
  }

  // Validate email if provided
  if (data.email && data.email.trim().length > 0) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(data.email.trim())) {
      errors.email = 'Please provide a valid email address.';
    }
  }

  // Consent validation
  if (data.consentStatus !== true) {
    errors.consentStatus = 'Consent is required to submit an inquiry.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors
  };
}

/**
 * Check if a lead is a duplicate within the duplicate window (e.g. 2 minutes)
 */
export function isDuplicateLead(
  newLead: { phone: string; email?: string; inquiryCategory?: string },
  existingLeads: StudentLead[],
  windowMinutes: number = 2
): StudentLead | undefined {
  const thresholdMs = Date.now() - windowMinutes * 60 * 1000;
  const cleanPhone = (newLead.phone || '').replace(/[\s\-\(\)]/g, '');
  const cleanEmail = (newLead.email || '').trim().toLowerCase();

  return existingLeads.find(lead => {
    const leadTime = new Date(lead.timestamp).getTime();
    if (leadTime < thresholdMs) return false;

    const existingCleanPhone = (lead.phone || '').replace(/[\s\-\(\)]/g, '');
    const existingCleanEmail = (lead.email || '').trim().toLowerCase();

    const samePhone = cleanPhone && existingCleanPhone === cleanPhone;
    const sameEmail = cleanEmail && existingCleanEmail && existingCleanEmail === cleanEmail;
    const sameCategory = !newLead.inquiryCategory || lead.inquiryCategory === newLead.inquiryCategory;

    return (samePhone || sameEmail) && sameCategory;
  });
}

/**
 * Format subject line for lead notifications
 * Format: New UniKhoj Student Lead — [Lead ID] — [Inquiry Type]
 */
export function formatLeadEmailSubject(leadId: string, inquiryType: string): string {
  const cleanType = inquiryType || 'General Inquiry';
  return `New UniKhoj Student Lead — ${leadId} — ${cleanType}`;
}

/**
 * Generate HTML email body for lead notification
 */
export function generateLeadEmailHtml(lead: StudentLead, adminBaseUrl: string = BUSINESS_CONFIG.domain): string {
  const adminUrl = `${adminBaseUrl}/admin?lead=${encodeURIComponent(lead.id)}`;
  const formattedDate = new Date(lead.timestamp).toLocaleString('en-US', {
    timeZone: 'Asia/Kathmandu',
    dateStyle: 'full',
    timeStyle: 'medium'
  });

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 20px; color: #1e293b; }
    .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05); }
    .header { background: #0B2545; color: #ffffff; padding: 24px 30px; }
    .header h1 { margin: 0 0 6px 0; font-size: 20px; font-weight: 800; letter-spacing: -0.5px; }
    .header p { margin: 0; font-size: 13px; color: #94a3b8; }
    .badge { display: inline-block; background: #ea580c; color: #ffffff; padding: 4px 10px; border-radius: 9999px; font-size: 11px; font-weight: bold; margin-bottom: 12px; }
    .content { padding: 30px; }
    .section-title { font-size: 13px; text-transform: uppercase; color: #64748b; font-weight: 700; margin-bottom: 12px; letter-spacing: 0.5px; border-bottom: 1px solid #f1f5f9; padding-bottom: 6px; }
    .info-table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
    .info-table td { padding: 10px 0; font-size: 14px; vertical-align: top; border-bottom: 1px solid #f8fafc; }
    .info-table td.label { width: 38%; color: #64748b; font-weight: 600; }
    .info-table td.value { width: 62%; color: #0f172a; font-weight: 700; }
    .message-box { background: #f1f5f9; border-left: 4px solid #ea580c; padding: 14px 18px; border-radius: 0 8px 8px 0; margin-bottom: 24px; font-size: 14px; color: #334155; line-height: 1.5; }
    .cta-button { display: inline-block; background: #0B2545; color: #ffffff !important; padding: 14px 28px; text-decoration: none; border-radius: 10px; font-weight: 700; font-size: 14px; text-align: center; margin-top: 10px; }
    .footer { background: #f8fafc; padding: 20px 30px; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0; text-align: center; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="badge">NEW STUDENT INQUIRY</div>
      <h1>UniKhoj Lead Notification</h1>
      <p>Lead ID: <strong>${lead.id}</strong> • Received: ${formattedDate} (NPT)</p>
    </div>
    
    <div class="content">
      <div class="section-title">Student Contact Details</div>
      <table class="info-table">
        <tr>
          <td class="label">Full Name:</td>
          <td class="value">${escapeHtml(lead.studentName)}</td>
        </tr>
        <tr>
          <td class="label">Phone / WhatsApp:</td>
          <td class="value"><a href="tel:${escapeHtml(lead.phone)}" style="color: #0284c7; text-decoration: none;">${escapeHtml(lead.phone)}</a></td>
        </tr>
        <tr>
          <td class="label">Email Address:</td>
          <td class="value">${lead.email ? `<a href="mailto:${escapeHtml(lead.email)}" style="color: #0284c7; text-decoration: none;">${escapeHtml(lead.email)}</a>` : '<span style="color:#94a3b8;">Not provided</span>'}</td>
        </tr>
        <tr>
          <td class="label">City / District (Nepal):</td>
          <td class="value">${escapeHtml(lead.cityNepal || 'Nepal')}</td>
        </tr>
      </table>

      <div class="section-title">Inquiry & Academic Preferences</div>
      <table class="info-table">
        <tr>
          <td class="label">Inquiry Category:</td>
          <td class="value" style="color: #ea580c;">${escapeHtml(lead.inquiryCategory)}</td>
        </tr>
        <tr>
          <td class="label">Interested University:</td>
          <td class="value">${escapeHtml(lead.interestedUniversity || 'Open to recommendations')}</td>
        </tr>
        <tr>
          <td class="label">Target Course:</td>
          <td class="value">${escapeHtml(lead.course || 'Undergraduate Degree')}</td>
        </tr>
        <tr>
          <td class="label">Annual Budget:</td>
          <td class="value">${lead.budget ? escapeHtml(String(lead.budget)) : 'Standard SAARC Rate'}</td>
        </tr>
        ${lead.academicDetails?.currentQualification ? `
        <tr>
          <td class="label">Current Qualification:</td>
          <td class="value">${escapeHtml(lead.academicDetails.currentQualification)} (${lead.academicDetails.marksPercentage ? `${lead.academicDetails.marksPercentage}%` : 'Pending'})</td>
        </tr>` : ''}
        <tr>
          <td class="label">Assigned Desk:</td>
          <td class="value">${escapeHtml(lead.assignedStaff)}</td>
        </tr>
        <tr>
          <td class="label">Source Form:</td>
          <td class="value">${escapeHtml(lead.sourcePage)}</td>
        </tr>
      </table>

      ${lead.message ? `
      <div class="section-title">Student Message / Notes</div>
      <div class="message-box">${escapeHtml(lead.message)}</div>
      ` : ''}

      <div style="text-align: center; margin-top: 25px;">
        <a href="${adminUrl}" class="cta-button">Open Lead in UniKhoj Admin &rarr;</a>
      </div>
    </div>

    <div class="footer">
      <p>UniKhoj Lead Management Engine • Birgunj Head Office (${BUSINESS_CONFIG.office})</p>
      <p>Helpline: ${BUSINESS_CONFIG.businessPhoneDisplay} • Official Domain: ${BUSINESS_CONFIG.domain}</p>
    </div>
  </div>
</body>
</html>
  `.trim();
}

/**
 * Generate plain text fallback for emails
 */
export function generateLeadEmailText(lead: StudentLead, adminBaseUrl: string = BUSINESS_CONFIG.domain): string {
  const adminUrl = `${adminBaseUrl}/admin?lead=${encodeURIComponent(lead.id)}`;
  return `
UNIKHOJ NEW STUDENT LEAD
--------------------------------------
Lead ID: ${lead.id}
Time: ${lead.timestamp}
Category: ${lead.inquiryCategory}

STUDENT CONTACT:
Name: ${lead.studentName}
Phone: ${lead.phone}
Email: ${lead.email || 'N/A'}
City: ${lead.cityNepal || 'Nepal'}

INQUIRY DETAILS:
University: ${lead.interestedUniversity || 'General / All'}
Course: ${lead.course || 'General'}
Budget: ${lead.budget || 'N/A'}
Qualification: ${lead.academicDetails?.currentQualification || 'N/A'}
Assigned Staff: ${lead.assignedStaff}
Source: ${lead.sourcePage}

MESSAGE:
${lead.message || 'No additional message.'}

OPEN IN ADMIN DASHBOARD:
${adminUrl}

--
UniKhoj • ${BUSINESS_CONFIG.office}
Helpline: ${BUSINESS_CONFIG.businessPhoneDisplay}
Domain: ${BUSINESS_CONFIG.domain}
  `.trim();
}

/**
 * Export leads array to valid CSV string
 */
export function exportLeadsToCsv(leads: StudentLead[]): string {
  const headers = [
    'Lead ID',
    'Timestamp',
    'Student Name',
    'Phone',
    'Email',
    'City (Nepal)',
    'Category',
    'University',
    'Course',
    'Budget',
    'Status',
    'Assigned Staff',
    'Follow-up Date',
    'Email Notification',
    'Source'
  ];

  const escapeCsv = (val: any) => {
    if (val === null || val === undefined) return '""';
    const str = String(val).replace(/"/g, '""');
    return `"${str}"`;
  };

  const rows = leads.map(l => [
    escapeCsv(l.id),
    escapeCsv(l.timestamp),
    escapeCsv(l.studentName),
    escapeCsv(l.phone),
    escapeCsv(l.email),
    escapeCsv(l.cityNepal),
    escapeCsv(l.inquiryCategory),
    escapeCsv(l.interestedUniversity),
    escapeCsv(l.course),
    escapeCsv(l.budget),
    escapeCsv(l.leadStatus),
    escapeCsv(l.assignedStaff),
    escapeCsv(l.followUpDate),
    escapeCsv(l.emailNotification?.status),
    escapeCsv(l.sourcePage)
  ]);

  return [headers.map(h => `"${h}"`).join(','), ...rows.map(r => r.join(','))].join('\n');
}

function escapeHtml(text: string): string {
  if (!text) return '';
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
