/**
 * UniKhoj Official Business Configuration
 * Domain: https://unikhoj.com
 * Lead Notification: unikhoj.hq@gmail.com
 * Birgunj Head Office & WhatsApp Helpline: +977 980-5007407
 * Office: Birgunj, Nepal
 */

export const DEFAULT_NEW_STUDENT_PHONE = '+977 980-5007407';
export const DEFAULT_NEW_STUDENT_RAW = '9779805007407';

export const DEFAULT_EXISTING_STUDENT_PHONE = '+977 980-5007407';
export const DEFAULT_EXISTING_STUDENT_RAW = '9779805007407';

export const DEFAULT_OFFICIAL_EMAIL = 'unikhoj.hq@gmail.com';

export interface OfficialSocialLink {
  id: 'whatsapp' | 'facebook' | 'linkedin' | 'x' | 'instagram' | 'tiktok';
  name: string;
  url: string;
  ariaLabel: string;
}

export const OFFICIAL_SOCIAL_LINKS: readonly OfficialSocialLink[] = [
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    url: 'https://wa.me/9779805007407',
    ariaLabel: 'Message UniKhoj on WhatsApp'
  },
  {
    id: 'facebook',
    name: 'Facebook',
    url: 'https://www.facebook.com/share/19Ehzz7jUK/',
    ariaLabel: 'Visit UniKhoj on Facebook'
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    url: 'https://www.linkedin.com/in/uni-khoj-254336457',
    ariaLabel: 'Connect with UniKhoj on LinkedIn'
  },
  {
    id: 'x',
    name: 'X (Twitter)',
    url: 'https://x.com/unikhoj',
    ariaLabel: 'Follow UniKhoj on X (Twitter)'
  },
  {
    id: 'instagram',
    name: 'Instagram',
    url: 'https://www.instagram.com/unikhoj',
    ariaLabel: 'Follow UniKhoj on Instagram'
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    url: 'https://www.tiktok.com/@unikhoj3',
    ariaLabel: 'Follow UniKhoj on TikTok'
  }
] as const;

export function cleanPhoneDigits(phone: string, fallback = DEFAULT_NEW_STUDENT_RAW): string {
  const digits = (phone || '').replace(/[^0-9]/g, '');
  if (!digits) return fallback;
  if (digits.length === 10 && digits.startsWith('9')) {
    return `977${digits}`;
  }
  return digits;
}

export function getNewStudentWhatsAppUrl(phoneOverride?: string): string {
  const raw = cleanPhoneDigits(phoneOverride || DEFAULT_NEW_STUDENT_RAW, DEFAULT_NEW_STUDENT_RAW);
  return `https://wa.me/${raw}?text=Namaste%20UniKhoj%20Birgunj%20Desk,%20I%20need%20guidance%20regarding%20admissions/scholarships`;
}

export function getExistingStudentWhatsAppUrl(phoneOverride?: string): string {
  const raw = cleanPhoneDigits(phoneOverride || DEFAULT_EXISTING_STUDENT_RAW, DEFAULT_EXISTING_STUDENT_RAW);
  return `https://wa.me/${raw}?text=Namaste%20UniKhoj%20Birgunj%20Desk,%20I%20need%20guidance%20regarding%20admissions/scholarships`;
}

export const BUSINESS_CONFIG = {
  brand: 'UniKhoj',
  tagline: 'One Dream | One Journey | One Khoj',
  subTagline: 'The Trusted Education Platform for Nepali Students in India',
  domain: 'https://unikhoj.com',
  adminDomain: 'https://admin.unikhoj.com',
  leadNotificationEmail: DEFAULT_OFFICIAL_EMAIL,
  businessPhone: '+9779805007407',
  businessPhoneDisplay: DEFAULT_NEW_STUDENT_PHONE,
  phoneDisplay: DEFAULT_NEW_STUDENT_PHONE,
  whatsappRaw: DEFAULT_NEW_STUDENT_RAW,
  whatsappDisplay: DEFAULT_NEW_STUDENT_PHONE,
  existingStudentPhone: '+9779805007407',
  existingStudentPhoneDisplay: DEFAULT_EXISTING_STUDENT_PHONE,
  existingStudentWhatsappRaw: DEFAULT_EXISTING_STUDENT_RAW,
  office: 'Birgunj, Nepal',
  officeFullAddress: 'Main Road, Birgunj 44300, Parsa, Madhesh Province, Nepal',
  
  desks: [
    {
      id: 'new-student-desk',
      name: 'New Student Admission Desk',
      location: 'Birgunj & Kathmandu Admissions Hub, Nepal',
      phone: DEFAULT_NEW_STUDENT_PHONE,
      whatsapp: DEFAULT_NEW_STUDENT_PHONE,
      email: DEFAULT_OFFICIAL_EMAIL,
      hours: 'Sunday – Friday (9:00 AM – 6:00 PM NPT)',
      badge: 'New Admissions & Scholarships'
    },
    {
      id: 'existing-student-desk',
      name: 'Existing UniKhoj Student Support Desk',
      location: 'Border Transit, Hostel & TU Equivalence Desk',
      phone: DEFAULT_EXISTING_STUDENT_PHONE,
      whatsapp: DEFAULT_EXISTING_STUDENT_PHONE,
      email: DEFAULT_OFFICIAL_EMAIL,
      hours: '24/7 Emergency Transit & Campus Helpline',
      badge: 'Existing Student Support'
    },
    {
      id: 'delhi-desk',
      name: 'India Campus & Embassy Liaison',
      location: 'New Delhi & Partner University Campuses, India',
      phone: DEFAULT_NEW_STUDENT_PHONE,
      whatsapp: DEFAULT_EXISTING_STUDENT_PHONE,
      email: DEFAULT_OFFICIAL_EMAIL,
      hours: 'Monday – Saturday (10:00 AM – 6:00 PM IST)',
      badge: 'Campus Liaison & Welfare'
    }
  ],

  counselors: [
    { id: 'staff-birgunj-1', name: 'Rakesh Patel (Senior Counselor - New Admissions Desk)', office: 'Birgunj' },
    { id: 'staff-birgunj-2', name: 'Pooja Jha (Scholarship Officer - New Admissions Desk)', office: 'Birgunj' },
    { id: 'staff-ktm-1', name: 'Bipin Sharma (Existing Student Support & TU Equivalence)', office: 'Kathmandu' },
    { id: 'staff-delhi-1', name: 'Aarav Verma (Campus & Hostel Welfare Liaison)', office: 'Delhi' }
  ]
};

/**
 * Generate formatted WhatsApp click-to-chat URL with inquiry context
 */
export function getWhatsAppUrl(
  params:
    | string
    | {
        topic?: string;
        studentName?: string;
        studentCity?: string;
        universityName?: string;
        courseName?: string;
        isExistingStudent?: boolean;
      }
): string {
  if (typeof params === 'string') {
    return `https://wa.me/${BUSINESS_CONFIG.whatsappRaw}?text=${encodeURIComponent(params)}`;
  }
  if (params.isExistingStudent) {
    return getExistingStudentWhatsAppUrl();
  }
  if (!params.topic && !params.studentName && !params.universityName) {
    return getNewStudentWhatsAppUrl();
  }

  const parts: string[] = ['Hi UniKhoj, I am a new student looking for admission and scholarship guidance.'];

  if (params.studentName) {
    parts.push(`My name is ${params.studentName}${params.studentCity ? ` from ${params.studentCity}` : ''}.`);
  }

  if (params.universityName) {
    parts.push(`I am interested in admission at *${params.universityName}*${params.courseName ? ` for *${params.courseName}*` : ''}.`);
  } else if (params.topic) {
    parts.push(`Topic: *${params.topic}*.`);
  }

  const text = encodeURIComponent(parts.join(' '));
  return `https://wa.me/${BUSINESS_CONFIG.whatsappRaw}?text=${text}`;
}

/**
 * Sanitizes a student's phone number for WhatsApp routing (strips spaces, dashes, parentheses, and '+').
 * Automatically prefixes '977' if a 10-digit Nepali mobile number (starting with 97 or 98) is provided.
 */
export function sanitizeStudentWhatsAppPhone(rawPhone?: string | null): string {
  if (!rawPhone) return '';
  const digits = String(rawPhone).replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.length === 10 && (digits.startsWith('98') || digits.startsWith('97') || digits.startsWith('9'))) {
    return `977${digits}`;
  }
  if (digits.startsWith('00')) {
    return digits.slice(2);
  }
  return digits;
}

/**
 * Builds the exact Admin-to-Student WhatsApp URL required by Module 3:
 * https://wa.me/${sanitizedStudentPhone}?text=${encodeURIComponent("Namaste " + studentName + ", I am contacting you from the UniKhoj Admissions Desk regarding your inquiry for " + targetUniversity + " (" + targetCourse + "). How can I help you today?")}
 */
export function getAdminToStudentWhatsAppUrl(params: {
  studentPhone?: string | null;
  studentName?: string | null;
  targetUniversity?: string | null;
  targetCourse?: string | null;
}): string {
  const sanitizedStudentPhone = sanitizeStudentWhatsAppPhone(params.studentPhone) || BUSINESS_CONFIG.whatsappRaw;
  const studentName = (params.studentName || 'Student').trim();
  const targetUniversity = (params.targetUniversity || 'Indian University Admissions').trim();
  const targetCourse = (params.targetCourse || 'Higher Studies').trim();
  const text = `Namaste ${studentName}, I am contacting you from the UniKhoj Admissions Desk regarding your inquiry for ${targetUniversity} (${targetCourse}). How can I help you today?`;
  return `https://wa.me/${sanitizedStudentPhone}?text=${encodeURIComponent(text)}`;
}

/**
 * Builds a clean tel: link to directly dial the student's phone number.
 */
export function getStudentCallUrl(rawPhone?: string | null): string {
  if (!rawPhone) return `tel:${BUSINESS_CONFIG.businessPhone}`;
  const cleaned = String(rawPhone).replace(/[^\d+]/g, '');
  if (!cleaned) return `tel:${BUSINESS_CONFIG.businessPhone}`;
  if (!cleaned.startsWith('+') && cleaned.length === 10 && cleaned.startsWith('9')) {
    return `tel:+977${cleaned}`;
  }
  if (!cleaned.startsWith('+') && cleaned.startsWith('977')) {
    return `tel:+${cleaned}`;
  }
  return `tel:${cleaned}`;
}

