/**
 * Pure business logic for the "Free Expert Career Advice" workflow on UniKhoj.
 *
 * Requirements:
 * 1. If not logged in, redirect to Sign Up/Login and ask to complete student profile.
 * 2. Save profile details (name, phone, email, address, qualification, course interest) in Supabase.
 * 3. If already logged in, use existing profile without asking again.
 * 4. Automatically open WhatsApp at +9779805007407 with a pre-filled message containing profile details & inquiry.
 * 5. Send inquiry details to Supabase lead database and notify unikhoj.hq@gmail.com.
 * 6. Make lead visible in the Admin Panel.
 */

import type { UserAccount, StudentLead } from '../types/index.ts';
import type { AdmissionInquiryPayload } from '../services/supabaseService.ts';
import { BUSINESS_CONFIG, DEFAULT_NEW_STUDENT_RAW, DEFAULT_OFFICIAL_EMAIL } from '../config/business.ts';

export const CAREER_ADVICE_WHATSAPP_NUMBER = DEFAULT_NEW_STUDENT_RAW; // '9779805007407'
export const CAREER_ADVICE_NOTIFICATION_EMAIL = DEFAULT_OFFICIAL_EMAIL; // 'unikhoj.hq@gmail.com'
export const CAREER_ADVICE_CATEGORY = 'Free Expert Career Advice';

export interface StudentProfileInput {
  id?: string;
  userIdCode?: string;
  name: string;
  phone?: string;
  email: string;
  address?: string;
  cityInNepal?: string;
  qualification: string;
  courseInterest: string;
  marksPercentage?: number;
  role?: 'student' | 'admin' | 'counselor' | 'mentor' | 'owner';
}

/**
 * Checks whether a user is genuinely logged in and has a completed student profile
 * containing name, email, city/address, qualification, and target course.
 */
export function isStudentProfileComplete(user: UserAccount | null | undefined): boolean {
  if (!user) return false;

  // Reject unauthenticated demo placeholder if profile completion was not explicitly confirmed
  if (user.id === 'usr-demo-nepali' && !user.isProfileComplete) {
    return false;
  }

  const name = (user.name || '').trim();
  const email = (user.email || '').trim();
  const address = (user.address || user.cityInNepal || '').trim();
  const qualification = (user.qualification || user.currentEducation || user.savedMatchProfile?.currentQualification || '').trim();
  const courseInterest = (user.courseInterest || user.savedMatchProfile?.preferredDegree || '').trim();

  if (name.length < 2) return false;
  if (!email.includes('@')) return false;
  if (address.length < 2) return false;
  if (qualification.length < 2) return false;
  if (courseInterest.length < 2) return false;

  return true;
}

/**
 * Normalizes a partial or newly submitted student profile into a complete UserAccount object.
 */
export function normalizeStudentProfile(
  input: StudentProfileInput,
  existing?: UserAccount | null
): UserAccount {
  const cleanName = (input.name || '').trim();
  const cleanPhone = (input.phone || existing?.phone || '').trim();
  const cleanEmail = (input.email || '').trim();
  const cleanAddress = (input.address || input.cityInNepal || existing?.address || existing?.cityInNepal || '').trim();
  const cleanQualification = (input.qualification || '').trim();
  const cleanCourseInterest = (input.courseInterest || '').trim();

  const id = input.id || existing?.id || `usr-student-${Date.now()}`;
  const userIdCode =
    input.userIdCode ||
    existing?.userIdCode ||
    `UID-NP-${Math.floor(1000 + Math.random() * 9000)}`;

  return {
    id,
    userIdCode,
    name: cleanName,
    email: cleanEmail,
    phone: cleanPhone,
    role: input.role || existing?.role || 'student',
    cityInNepal: cleanAddress,
    address: cleanAddress,
    currentEducation: cleanQualification,
    qualification: cleanQualification,
    courseInterest: cleanCourseInterest,
    marksPercentage: input.marksPercentage ?? existing?.marksPercentage ?? 75,
    avatar: existing?.avatar,
    savedUniversityIds: existing?.savedUniversityIds || [],
    savedScholarshipIds: existing?.savedScholarshipIds || [],
    compareListIds: existing?.compareListIds || [],
    savedMatchProfile: existing?.savedMatchProfile || {
      studentName: cleanName,
      studentEmail: cleanEmail,
      studentPhone: cleanPhone,
      nationality: 'Nepali',
      currentQualification: cleanQualification,
      percentage: input.marksPercentage ?? 75,
      preferredDegree: cleanCourseInterest,
      preferredStream: cleanCourseInterest,
      preferredStates: ['All India'],
      annualTuitionBudgetINR: 200000,
      hostelPreference: 'Any',
      englishTestStatus: 'Not Required by University',
      scholarshipNeed: 'High Priority',
      careerInterests: [cleanCourseInterest]
    },
    inquiries: existing?.inquiries || [],
    isVerified: true,
    isProfileComplete: true
  };
}

/**
 * Formats the pre-filled WhatsApp message containing the student's profile details and inquiry.
 */
export function buildCareerAdviceWhatsAppMessage(user: UserAccount, leadId?: string): string {
  const name = (user.name || 'Nepali Student').trim();
  const phone = (user.phone || '').trim();
  const email = (user.email || '').trim();
  const address = (user.address || user.cityInNepal || 'Nepal').trim();
  const qualification = (user.qualification || user.currentEducation || 'Class 12 / +2').trim();
  const courseInterest = (user.courseInterest || user.savedMatchProfile?.preferredDegree || 'Undergraduate Program').trim();

  const lines = [
    `Namaste UniKhoj Counseling Desk (+977 9805007407),`,
    ``,
    `I would like *Free Expert Career Advice* for my higher education in India. Here are my student profile details:`,
    `• *Full Name:* ${name}`,
    `• *Phone:* ${phone}`,
    `• *Email:* ${email}`,
    `• *Address:* ${address}`,
    `• *Qualification:* ${qualification}`,
    `• *Course Interest:* ${courseInterest}`
  ];

  if (leadId) {
    lines.push(`• *Inquiry Ref:* ${leadId}`);
  }

  lines.push(
    ``,
    `Please guide me on suitable Indian universities, SAARC/COMPEX scholarships, fee structure, and admission steps.`
  );

  return lines.join('\n');
}

/**
 * Builds the official WhatsApp click-to-chat URL for +9779805007407 with the pre-filled student profile message.
 */
export function buildCareerAdviceWhatsAppUrl(user: UserAccount, leadId?: string): string {
  const message = buildCareerAdviceWhatsAppMessage(user, leadId);
  return `https://wa.me/${CAREER_ADVICE_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

/**
 * Builds the payloads for:
 * 1. Backend CRM & Email Notification (/api/leads -> notifies contact@unikhoj.com & populates Admin Panel)
 * 2. Supabase `admission_inquiries` table (`inquiryService.submitAdmissionInquiry`)
 */
export function buildCareerAdviceLeadPayloads(
  user: UserAccount,
  sourcePage = 'Free Expert Career Advice'
): {
  apiLeadPayload: Partial<StudentLead>;
  supabaseInquiryPayload: AdmissionInquiryPayload;
} {
  const name = (user.name || 'Nepali Student').trim();
  const phone = (user.phone || '').trim();
  const email = (user.email || '').trim();
  const address = (user.address || user.cityInNepal || 'Nepal').trim();
  const qualification = (user.qualification || user.currentEducation || 'Class 12 / +2').trim();
  const courseInterest = (user.courseInterest || user.savedMatchProfile?.preferredDegree || 'Undergraduate Program').trim();
  const marks = user.marksPercentage ?? user.savedMatchProfile?.percentage ?? 75;

  const summaryMessage = `Free Expert Career Advice request from student profile. Name: ${name}, Phone: ${phone}, Email: ${email}, Address: ${address}, Qualification: ${qualification}, Course Interest: ${courseInterest}.`;

  const apiLeadPayload: Partial<StudentLead> = {
    studentName: name,
    phone,
    email,
    cityNepal: address,
    inquiryCategory: CAREER_ADVICE_CATEGORY,
    interestedUniversity: 'Open to Verified Indian Universities (Career Advice)',
    course: courseInterest,
    budget: 'SAARC Merit / Scholarship Guided',
    academicDetails: {
      currentQualification: qualification,
      marksPercentage: marks,
      stream: courseInterest
    },
    message: summaryMessage,
    sourcePage,
    consentStatus: true
  };

  const supabaseInquiryPayload: AdmissionInquiryPayload = {
    full_name: name,
    phone,
    email,
    percentage_gpa: `${qualification}${marks ? ` (${marks}%)` : ''}`,
    target_course: courseInterest,
    target_university: 'Career Counseling & University Shortlisting',
    source_feature: CAREER_ADVICE_CATEGORY,
    message: `Address: ${address} | Qualification: ${qualification} | Course Interest: ${courseInterest}`,
    status: 'Pending'
  };

  return {
    apiLeadPayload,
    supabaseInquiryPayload
  };
}
