import crypto from 'crypto';
import type express from 'express';
import { z } from 'zod';

export const STUDENT_SESSION_COOKIE = 'unikhoj_student_session';
export const ADMIN_SESSION_COOKIE = 'unikhoj_admin_session';

export const MAX_DOCUMENT_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_DOCUMENT_EXTENSIONS = new Set(['pdf', 'jpg', 'jpeg', 'png']);
export const ALLOWED_DOCUMENT_MIMES = new Set(['application/pdf', 'image/jpeg', 'image/png']);

/**
 * Hashes a raw cryptographic session token with SHA-256 before storing on disk / in cache.
 */
export function hashSessionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(String(rawToken || '')).digest('hex');
}

/**
 * Constant-time SHA-256 digest comparison (prevents password length timing leaks).
 */
export function timingSafeEqualDigest(provided: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(String(provided || ''), 'utf8').digest();
  const b = crypto.createHash('sha256').update(String(expected || ''), 'utf8').digest();
  return crypto.timingSafeEqual(a, b);
}

/**
 * Parses Cookie header cleanly without extra dependencies.
 */
export function parseCookies(cookieHeader?: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

function isSecureRequest(req: express.Request): boolean {
  if (req.secure) return true;
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  if (proto === 'https') return true;
  return process.env.NODE_ENV === 'production';
}

export function setSessionCookie(
  req: express.Request,
  res: express.Response,
  name: string,
  value: string,
  maxAgeMs: number
): void {
  const maxAgeSec = Math.max(0, Math.floor(maxAgeMs / 1000));
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    `Max-Age=${maxAgeSec}`
  ];
  if (isSecureRequest(req)) {
    parts.push('Secure');
  }
  res.append('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(
  req: express.Request,
  res: express.Response,
  name: string
): void {
  const parts = [
    `${name}=`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    'Max-Age=0'
  ];
  if (isSecureRequest(req)) {
    parts.push('Secure');
  }
  res.append('Set-Cookie', parts.join('; '));
}

/**
 * Extracts bearer/header/cookie tokens for auth middleware.
 */
export function extractSessionToken(
  req: express.Request,
  cookieName: string,
  extraHeaders: string[] = []
): string {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const t = authHeader.slice(7).trim();
    if (t) return t;
  }
  for (const h of extraHeaders) {
    const hv = req.headers[h];
    if (typeof hv === 'string' && hv.trim()) return hv.trim();
  }
  const cookies = parseCookies(req.headers.cookie);
  return (cookies[cookieName] || '').trim();
}

/**
 * Validates binary document uploads via extension, MIME type, size (<= 5 MB), and magic bytes.
 */
export function validateDocumentUploadBuffer(params: {
  fileName: string;
  mimeType: string;
  buffer: Buffer;
}): { ok: true; ext: 'pdf' | 'jpg' | 'png'; mimeType: string } | { ok: false; error: string } {
  const { fileName, mimeType, buffer } = params;
  if (!buffer || buffer.length === 0) {
    return { ok: false, error: 'Uploaded file is empty.' };
  }
  if (buffer.length > MAX_DOCUMENT_SIZE_BYTES) {
    return { ok: false, error: 'File size exceeds the 5 MB maximum limit.' };
  }

  const rawExt = String(fileName || '').split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || '';
  if (!ALLOWED_DOCUMENT_EXTENSIONS.has(rawExt)) {
    return { ok: false, error: 'Only PDF, JPEG, and PNG documents are allowed.' };
  }

  const normalizedMime = String(mimeType || '').trim().toLowerCase();
  if (normalizedMime && !ALLOWED_DOCUMENT_MIMES.has(normalizedMime)) {
    return { ok: false, error: 'Unsupported MIME type. Only PDF, JPEG, and PNG are allowed.' };
  }

  const isPdf =
    buffer.length >= 5 &&
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d;

  const isJpeg =
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff;

  const isPng =
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a;

  if (rawExt === 'pdf' && isPdf) {
    return { ok: true, ext: 'pdf', mimeType: 'application/pdf' };
  }
  if ((rawExt === 'jpg' || rawExt === 'jpeg') && isJpeg) {
    return { ok: true, ext: 'jpg', mimeType: 'image/jpeg' };
  }
  if (rawExt === 'png' && isPng) {
    return { ok: true, ext: 'png', mimeType: 'image/png' };
  }

  return { ok: false, error: 'File content does not match a valid PDF, JPEG, or PNG signature.' };
}

// ============================================================================
// ZOD DTO SCHEMAS (Batch 2: applications & public Supabase lead proxy tables)
// ============================================================================

const SafeDocumentRefSchema = z
  .object({
    id: z.string().max(80).optional(),
    name: z.string().max(160).optional(),
    fileName: z.string().max(200).optional(),
    fileSize: z.string().max(40).optional(),
    mimeType: z.string().max(80).optional(),
    status: z.string().max(40).optional(),
    storagePath: z.string().max(300).optional(),
    uploadedAt: z.string().max(60).optional()
  })
  .strip();

export const ApplicationCreateSchema = z
  .object({
    studentName: z.string().trim().min(2).max(120),
    studentEmail: z.string().trim().email().max(160).optional().or(z.literal('')),
    studentPhone: z.string().trim().min(7).max(24),
    permanentAddressNepal: z.string().trim().max(240).optional(),
    selectedUniversityId: z.string().trim().max(120).optional(),
    selectedUniversityName: z.string().trim().max(200).optional(),
    selectedCourseId: z.string().trim().max(120).optional(),
    selectedCourseName: z.string().trim().max(200).optional(),
    countryCode: z.string().trim().max(12).optional(),
    countryName: z.string().trim().max(80).optional(),
    currentQualification: z.string().trim().max(120).optional(),
    marksPercentage: z.coerce.number().min(0).max(100).optional(),
    counselorNotes: z.string().trim().max(1000).optional(),
    documents: z.array(SafeDocumentRefSchema).max(10).optional(),
    consentGiven: z.boolean().optional()
  })
  .strip();

const AdmissionInquiryDto = z
  .object({
    full_name: z.string().trim().min(1).max(120),
    phone: z.string().trim().min(5).max(30),
    email: z.string().trim().email().max(160),
    percentage_gpa: z.string().trim().max(40).optional(),
    target_course: z.string().trim().max(160).optional(),
    target_university: z.string().trim().min(1).max(200),
    university_id: z.string().trim().max(120).optional(),
    country_code: z.string().trim().max(12).optional(),
    country_name: z.string().trim().max(80).optional(),
    source_feature: z.string().trim().min(1).max(80),
    message: z.string().trim().max(2000).optional()
  })
  .strip();

const ScholarshipLeadDto = z
  .object({
    full_name: z.string().trim().min(1).max(120),
    whatsapp_number: z.string().trim().min(5).max(30),
    email: z.string().trim().email().max(160),
    neb_gpa: z.string().trim().max(40).optional(),
    scholarship_name: z.string().trim().min(1).max(200),
    target_course: z.string().trim().max(160).optional()
  })
  .strip();

const UniMatchSubmissionDto = z
  .object({
    student_name: z.string().trim().min(1).max(120),
    phone: z.string().trim().min(5).max(30),
    nationality: z.string().trim().max(60).optional(),
    board: z.string().trim().max(80).optional(),
    percentage_gpa: z.string().trim().max(40).optional(),
    stream: z.string().trim().max(80).optional(),
    budget: z.string().trim().max(80).optional(),
    hostel_preference: z.string().trim().max(120).optional(),
    career_aspirations: z.string().trim().max(500).optional(),
    matched_universities: z.array(z.any()).max(20).optional()
  })
  .strip();

const StudentConnectRequestDto = z
  .object({
    student_name: z.string().trim().min(1).max(120),
    whatsapp_number: z.string().trim().min(5).max(30),
    email: z.string().trim().email().max(160),
    current_education: z.string().trim().max(120).optional(),
    mentor_name: z.string().trim().min(1).max(120),
    mentor_university: z.string().trim().min(1).max(200),
    question_or_message: z.string().trim().min(1).max(2000)
  })
  .strip();

const OnlineAdmissionDto = z
  .object({
    tracking_id: z.string().trim().max(40).optional(),
    full_name: z.string().trim().min(1).max(120),
    whatsapp_number: z.string().trim().min(5).max(30),
    email: z.string().trim().email().max(160),
    city_district: z.string().trim().max(120).optional(),
    latest_qualification: z.string().trim().max(120).optional(),
    overall_gpa_percentage: z.string().trim().max(40).optional(),
    target_university: z.string().trim().min(1).max(200),
    preferred_course: z.string().trim().min(1).max(160),
    marksheet_10th_url: z.string().trim().max(500).optional(),
    marksheet_12th_url: z.string().trim().max(500).optional(),
    id_proof_url: z.string().trim().max(500).optional(),
    additional_notes: z.string().trim().max(1000).optional()
  })
  .strip();

const FeatureLogDto = z
  .object({
    feature_name: z.string().trim().min(1).max(120),
    action_details: z.string().trim().max(500).optional(),
    compared_universities: z.array(z.string().max(160)).max(20).optional()
  })
  .strip();

export const PUBLIC_SUPABASE_TABLE_SCHEMAS: Record<string, z.ZodTypeAny> = {
  admission_inquiries: AdmissionInquiryDto,
  scholarship_leads: ScholarshipLeadDto,
  unimatch_submissions: UniMatchSubmissionDto,
  student_connect_requests: StudentConnectRequestDto,
  online_admission_applications: OnlineAdmissionDto,
  feature_logs: FeatureLogDto
};
