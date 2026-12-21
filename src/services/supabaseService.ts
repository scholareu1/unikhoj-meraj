import { supabase, getSupabase, isSupabaseConfigured, SUPABASE_URL, SUPABASE_KEY, CUSTOM_SMTP_SENDER } from './supabaseClient.ts';
import type { UserAccount, University, Scholarship, AdmissionInquiry, SeniorMentor, QuestionAnswer, ApplicationStage } from '../types/index.ts';
import { mergeFeaturedWithSupabaseUniversities, type SupabaseRawUniversityRow } from '../utils/platformEnhancements.ts';
import {
  clearApiCache,
  fetchWithCacheAndDedup,
  paginateAndFilterUniversities,
  type UniversityPaginationParams,
  type PaginatedUniversitiesResult
} from '../utils/performanceOptimization.ts';
import { isLegacyMockInquiry } from '../utils/applicationTrackingSync.ts';
import {
  clearAllUserBrowserStorage,
  isValidUuid,
  readScopedUserCache,
  writeScopedUserCache
} from '../utils/userDataIsolation.ts';
import {
  AUTH_ERROR_MESSAGES,
  classifyAuthError,
  isDuplicateAuthError,
  isDuplicateAuthResponse,
  normalizeAuthEmail,
  type AuthErrorCode
} from '../utils/errorSanitizer.ts';

const SCOPED_USER_PROFILE_PREFIX = 'unikhoj_user_profile';
const SCOPED_USER_APPS_PREFIX = 'unikhoj_user_apps';

// Local storage backup keys for offline resilience
const BACKUP_KEYS = {
  USER_PROFILE: 'unikhoj_supabase_backup_user',
  APPLICATIONS: 'unikhoj_supabase_backup_applications',
  SAVED_UNIS: 'unikhoj_supabase_backup_saved_unis',
  SAVED_COMPARE: 'unikhoj_supabase_backup_compare',
  ADMISSION_INQUIRIES: 'unikhoj_admission_inquiries',
  UNIMATCH_SUBMISSIONS: 'unikhoj_unimatch_submissions',
  SCHOLARSHIP_LEADS: 'unikhoj_scholarship_leads',
  STUDENT_CONNECT_REQUESTS: 'unikhoj_student_connect_requests',
  ONLINE_ADMISSION_APPS: 'unikhoj_online_admission_applications',
  FEATURE_LOGS: 'unikhoj_feature_logs',
  CUSTOM_UNIVERSITIES: 'unikhoj_custom_universities',
  CUSTOM_SCHOLARSHIPS: 'unikhoj_custom_scholarships',
  STUDENT_SESSION_TOKEN: 'unikhoj_student_session_token_v1'
};

let memoryStudentSessionToken = '';

// Purge any legacy raw session token from localStorage (auth now uses HttpOnly cookies + memory fallback)
if (typeof localStorage !== 'undefined') {
  try {
    localStorage.removeItem(BACKUP_KEYS.STUDENT_SESSION_TOKEN);
  } catch {
    // ignore storage errors
  }
}

export function getStudentSessionToken(): string {
  return memoryStudentSessionToken;
}

export function setStudentSessionToken(token?: string | null): void {
  memoryStudentSessionToken = String(token || '').trim();
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(BACKUP_KEYS.STUDENT_SESSION_TOKEN);
    } catch {
      // ignore storage errors
    }
  }
}

/**
 * Non-blocking email notification trigger via backend /api/notify (Resend).
 * Never blocks or fails the user's Supabase form submission.
 */
export function triggerEmailNotify(
  formType:
    | 'admission_inquiry'
    | 'scholarship_lead'
    | 'unimatch_submission'
    | 'student_connect'
    | 'online_admission',
  data: Record<string, any>
): void {
  if (typeof fetch === 'undefined') return;
  fetch('/api/notify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ formType, data })
  }).catch(err => {
    console.warn(`[triggerEmailNotify] Silent email error (${formType}):`, err?.message || err);
  });
}

export function normalizeSourcePage(rawSource?: string): 'explore' | 'compare' | 'unimatch' {
  const s = (rawSource || '').toLowerCase();
  if (s.includes('compare')) return 'compare';
  if (s.includes('unimatch') || s.includes('match')) return 'unimatch';
  return 'explore';
}

export function generateTrackingId(): string {
  const digits = Math.floor(100000 + Math.random() * 900000);
  return `US-${digits}`;
}

export interface AdmissionInquiryPayload {
  id?: string;
  full_name: string;
  student_name?: string;
  phone?: string;
  whatsapp_number?: string;
  email: string;
  percentage_gpa?: string;
  academic_percentage?: string;
  target_course?: string;
  target_university: string;
  university_id?: string;
  country_code?: string;
  country_name?: string;
  source_feature?: string;
  source_page?: 'explore' | 'compare' | 'unimatch' | string;
  message?: string;
  status?: string;
  created_at?: string;
}

export interface ScholarshipLeadPayload {
  id?: string;
  full_name: string;
  whatsapp_number: string;
  email: string;
  target_course: string;
  scholarship_interest?: string;
  source_page?: string;
  created_at?: string;
}

export interface UniMatchSubmissionPayload {
  id?: string;
  full_name?: string;
  student_name?: string;
  email?: string;
  whatsapp_number?: string;
  phone?: string;
  nationality?: string;
  qualification?: string;
  board?: string;
  academic_score?: string;
  percentage_gpa?: string;
  entrance_pathway?: string;
  target_program?: string;
  stream?: string;
  max_annual_budget?: string;
  budget?: string;
  preferred_states?: string[];
  hostel_required?: boolean;
  hostel_preference?: string;
  scholarship_priority?: string;
  career_aspirations?: string;
  matched_universities?: any[];
  created_at?: string;
}

export interface StudentConnectRequestPayload {
  id?: string;
  student_name: string;
  whatsapp_number: string;
  email: string;
  current_education: string;
  mentor_name: string;
  mentor_university: string;
  question_or_message: string;
  created_at?: string;
}

export interface OnlineAdmissionApplicationPayload {
  id?: string;
  user_id?: string;
  requireAuth?: boolean;
  tracking_id?: string;
  target_university: string;
  university_id?: string;
  country_code?: string;
  country_name?: string;
  target_program: string;
  full_name: string;
  email: string;
  whatsapp_number: string;
  permanent_address_nepal: string;
  highest_qualification: string;
  class_12_percentage: number | string;
  class_10_marksheet_url?: string;
  class_12_transcript_url?: string;
  citizenship_or_passport_url?: string;
  application_status?: string;
  created_at?: string;
}

export interface FeatureLogPayload {
  id?: string;
  feature_name: string;
  action_details?: string;
  compared_universities?: any[];
  created_at?: string;
}

// Zero-default rule: never seed fake inquiries, unimatch submissions, or feature logs into client state or storage.

// ==============================================================================
// 1. AUTH SERVICE (Supabase Auth + Custom SendGrid SMTP unikhoj.hq@gmail.com)
// ==============================================================================
export function mapSupabaseUserToUserAccount(
  supaUser: any,
  fallbackProfile?: Partial<UserAccount>
): UserAccount {
  const meta = supaUser?.user_metadata || {};
  const uid = String(supaUser?.id || fallbackProfile?.id || '').trim();
  const email = String(supaUser?.email || fallbackProfile?.email || '').trim().toLowerCase();

  // Only read a cached profile strictly namespaced to THIS exact user ID
  const saved =
    typeof localStorage !== 'undefined' && uid
      ? readScopedUserCache<Partial<UserAccount>>(localStorage, SCOPED_USER_PROFILE_PREFIX, uid)
      : null;
  const savedMatchesUser =
    Boolean(saved) &&
    saved?.id === uid &&
    (!email || !saved?.email || saved.email.trim().toLowerCase() === email);
  const scopedSaved = savedMatchesUser ? saved : null;

  const isAdmin =
    meta.role === 'admin' ||
    fallbackProfile?.role === 'admin';

  const resolvedName =
    meta.full_name ||
    fallbackProfile?.name ||
    scopedSaved?.name ||
    (email ? email.split('@')[0].replace(/[._-]/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()) : '');

  const resolvedAddress =
    meta.address ||
    meta.city_in_nepal ||
    fallbackProfile?.address ||
    fallbackProfile?.cityInNepal ||
    scopedSaved?.address ||
    '';

  const resolvedQualification =
    meta.qualification ||
    fallbackProfile?.qualification ||
    fallbackProfile?.currentEducation ||
    scopedSaved?.qualification ||
    '';

  const resolvedCourseInterest =
    meta.course_interest ||
    fallbackProfile?.courseInterest ||
    scopedSaved?.courseInterest ||
    '';

  // Strict per-user zero-default collections (NEVER pre-populate sample universities, scholarships, apps, or docs)
  const resolvedSavedUniIds = Array.isArray(fallbackProfile?.savedUniversityIds)
    ? fallbackProfile.savedUniversityIds
    : Array.isArray(meta.saved_university_ids)
    ? meta.saved_university_ids
    : Array.isArray(scopedSaved?.savedUniversityIds)
    ? scopedSaved.savedUniversityIds
    : [];

  const resolvedSavedSchIds = Array.isArray(fallbackProfile?.savedScholarshipIds)
    ? fallbackProfile.savedScholarshipIds
    : Array.isArray(meta.saved_scholarship_ids)
    ? meta.saved_scholarship_ids
    : Array.isArray(scopedSaved?.savedScholarshipIds)
    ? scopedSaved.savedScholarshipIds
    : [];

  const resolvedCompareIds = Array.isArray(fallbackProfile?.compareListIds)
    ? fallbackProfile.compareListIds
    : Array.isArray(scopedSaved?.compareListIds)
    ? scopedSaved.compareListIds
    : [];

  const resolvedInquiries = Array.isArray(fallbackProfile?.inquiries)
    ? fallbackProfile.inquiries
    : Array.isArray(scopedSaved?.inquiries)
    ? scopedSaved.inquiries
    : [];

  const hasCompleteFields = Boolean(
    resolvedName && (meta.phone || fallbackProfile?.phone || scopedSaved?.phone) && resolvedAddress && resolvedQualification && resolvedCourseInterest
  );

  return {
    id: uid,
    userIdCode:
      fallbackProfile?.userIdCode ||
      scopedSaved?.userIdCode ||
      (uid ? `UID-NP-${uid.replace(/[^a-zA-Z0-9]/g, '').substring(0, 4).toUpperCase()}` : ''),
    name: resolvedName,
    email,
    phone: meta.phone || fallbackProfile?.phone || scopedSaved?.phone || '',
    role: isAdmin ? 'admin' : 'student',
    cityInNepal: resolvedAddress,
    address: resolvedAddress,
    currentEducation: resolvedQualification,
    qualification: resolvedQualification,
    courseInterest: resolvedCourseInterest,
    isProfileComplete: Boolean(fallbackProfile?.isProfileComplete ?? scopedSaved?.isProfileComplete ?? hasCompleteFields),
    avatar: meta.avatar_url || fallbackProfile?.avatar || scopedSaved?.avatar || '',
    savedUniversityIds: resolvedSavedUniIds,
    savedScholarshipIds: resolvedSavedSchIds,
    compareListIds: resolvedCompareIds,
    inquiries: resolvedInquiries,
    isVerified: Boolean(supaUser?.email_confirmed_at ?? fallbackProfile?.isVerified ?? false),
    last_visit_date:
      meta.last_visit_date ||
      fallbackProfile?.last_visit_date ||
      scopedSaved?.last_visit_date,
    current_streak:
      Number(
        meta.current_streak ??
          fallbackProfile?.current_streak ??
          scopedSaved?.current_streak ??
          0
      ) || undefined,
    unlocked_rewards: Array.isArray(meta.unlocked_rewards)
      ? meta.unlocked_rewards
      : Array.isArray(fallbackProfile?.unlocked_rewards)
      ? fallbackProfile.unlocked_rewards
      : Array.isArray(scopedSaved?.unlocked_rewards)
      ? scopedSaved.unlocked_rewards
      : []
  };
}

/**
 * Logs structured Supabase Auth / DB diagnostics (status + code + message only; never passwords or tokens).
 */
function logAuthError(operation: string, error: unknown): void {
  const errObj = error && typeof error === 'object' ? (error as Record<string, any>) : null;
  console.error(`[Auth][${operation}]`, {
    status: typeof errObj?.status === 'number' ? errObj.status : null,
    code: typeof errObj?.code === 'string' ? errObj.code : null,
    message:
      typeof errObj?.message === 'string'
        ? errObj.message
        : typeof error === 'string'
        ? error
        : 'Unknown auth error'
  });
}

/**
 * Resolves the auth redirect URL strictly from environment variables,
 * falling back to window.location.origin (never hardcodes localhost).
 */
function resolveAuthRedirectUrl(): string | undefined {
  const viteEnv =
    typeof import.meta !== 'undefined' && (import.meta as any).env ? (import.meta as any).env : {};
  const nodeEnv = typeof process !== 'undefined' && process.env ? process.env : {};
  const configured = String(
    viteEnv.VITE_SITE_URL ||
      viteEnv.VITE_APP_URL ||
      viteEnv.NEXT_PUBLIC_SITE_URL ||
      nodeEnv.VITE_SITE_URL ||
      nodeEnv.APP_URL ||
      ''
  )
    .trim()
    .replace(/\/+$/, '');
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured;
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return undefined;
}

export const authService = {
  // Check whether an email is already registered (case-insensitive) and whether it is still unverified
  async checkEmailExists(email: string): Promise<{ exists: boolean; unverified?: boolean }> {
    const cleanEmail = normalizeAuthEmail(email);
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return { exists: false, unverified: false };
    }

    // 1. Pre-check Supabase students_profile / profiles when configured
    if (isSupabaseConfigured()) {
      for (const table of ['students_profile', 'profiles'] as const) {
        try {
          const { data, error } = await supabase
            .from(table)
            .select('email, is_verified')
            .ilike('email', cleanEmail)
            .limit(1);
          if (!error && Array.isArray(data)) {
            const matched = data.find((row: any) => normalizeAuthEmail(row?.email || '') === cleanEmail);
            if (matched) {
              return { exists: true, unverified: matched.is_verified === false };
            }
          }
        } catch {
          // Table may be restricted by RLS when logged out; fall through to backend check & GoTrue duplicate handling
        }
      }
    }

    // 2. Pre-check backend endpoint (verified users + server-side Supabase lookup)
    if (typeof fetch !== 'undefined') {
      try {
        const res = await fetch('/api/auth/check-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail })
        });
        if (res.ok) {
          const json = await res.json().catch(() => null);
          if (json?.exists === true) {
            return { exists: true, unverified: Boolean(json?.unverified) };
          }
        }
      } catch {
        // Non-blocking safeguard; Supabase Auth duplicate checks still run next
      }
    }

    return { exists: false, unverified: false };
  },

  // Sign up with Email & Password using Supabase Auth as the single source of truth
  async signUpWithEmail(
    email: string,
    password: string,
    fullName: string,
    phone?: string,
    profileMeta?: { address?: string; qualification?: string; courseInterest?: string; role?: 'student' | 'admin' }
  ): Promise<{
    user: UserAccount | null;
    session?: any;
    requiresEmailConfirmation?: boolean;
    error: string | null;
    errorCode?: AuthErrorCode;
    retryAfterSeconds?: number;
  }> {
    const cleanEmail = normalizeAuthEmail(email);
    const cleanPassword = String(password || '');
    const role = profileMeta?.role || 'student';

    if (!cleanEmail || !cleanPassword) {
      return {
        user: null,
        session: null,
        requiresEmailConfirmation: false,
        error: 'Email and password are required to create an account.',
        errorCode: 'weak_password'
      };
    }

    // Safeguard 1: Pre-check confirmed duplicates vs unverified pending accounts
    const preCheck = await this.checkEmailExists(cleanEmail);
    if (preCheck.exists && !preCheck.unverified) {
      return {
        user: null,
        session: null,
        requiresEmailConfirmation: false,
        error: AUTH_ERROR_MESSAGES.EMAIL_EXISTS,
        errorCode: 'email_exists'
      };
    }

    if (!isSupabaseConfigured()) {
      return {
        user: null,
        session: null,
        requiresEmailConfirmation: false,
        error: AUTH_ERROR_MESSAGES.NETWORK_ERROR,
        errorCode: 'network_error'
      };
    }

    // If the user previously registered but never verified their email, resend a fresh 6-digit OTP & redirect to OTP screen
    if (preCheck.exists && preCheck.unverified) {
      const resendRes = await this.resendConfirmationEmail(cleanEmail, fullName, 'signup');
      if (!resendRes.success) {
        return {
          user: null,
          session: null,
          requiresEmailConfirmation: true,
          error: resendRes.message || 'Unable to resend your verification code right now. Please try again.',
          errorCode: resendRes.errorCode || 'email_send_failed',
          retryAfterSeconds: resendRes.retryAfterSeconds || (resendRes.errorCode === 'rate_limited' ? 60 : undefined)
        };
      }
      return {
        user: null,
        session: null,
        requiresEmailConfirmation: true,
        error: null,
        retryAfterSeconds: resendRes.retryAfterSeconds || 60
      };
    }

    const buildAccount = (id: string, verified: boolean): UserAccount =>
      mapSupabaseUserToUserAccount(
        {
          id,
          email: cleanEmail,
          email_confirmed_at: verified ? new Date().toISOString() : null,
          user_metadata: {
            full_name: fullName,
            role,
            phone: phone || '',
            city_in_nepal: profileMeta?.address || '',
            address: profileMeta?.address || '',
            qualification: profileMeta?.qualification || '',
            course_interest: profileMeta?.courseInterest || ''
          }
        },
        {
          name: fullName,
          email: cleanEmail,
          phone: phone || '',
          address: profileMeta?.address,
          cityInNepal: profileMeta?.address,
          qualification: profileMeta?.qualification,
          courseInterest: profileMeta?.courseInterest,
          role
        }
      );

    try {
      const redirectOrigin = resolveAuthRedirectUrl();
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password: cleanPassword,
        options: {
          ...(redirectOrigin ? { emailRedirectTo: redirectOrigin } : {}),
          data: {
            full_name: fullName,
            role,
            phone: phone || '',
            city_in_nepal: profileMeta?.address || '',
            address: profileMeta?.address || '',
            qualification: profileMeta?.qualification || '',
            course_interest: profileMeta?.courseInterest || ''
          }
        }
      });

      // Safeguard 2: Explicit Supabase Auth error (logged with status + message)
      if (error) {
        logAuthError('signUp', error);
        const classified = classifyAuthError(error, 'signup');
        if (classified.code === 'email_not_confirmed') {
          return {
            user: null,
            session: null,
            requiresEmailConfirmation: true,
            error: null
          };
        }
        return {
          user: null,
          session: null,
          requiresEmailConfirmation: false,
          error: classified.message,
          errorCode: classified.code,
          retryAfterSeconds: classified.code === 'rate_limited' ? 60 : undefined
        };
      }

      // Safeguard 3: Supabase silent/obfuscated duplicate response (empty identities array)
      if (isDuplicateAuthResponse(data)) {
        logAuthError('signUp_duplicate_identities', {
          status: 409,
          code: 'user_already_exists',
          message: 'User already registered (empty identities array)'
        });
        return {
          user: null,
          session: null,
          requiresEmailConfirmation: false,
          error: AUTH_ERROR_MESSAGES.EMAIL_EXISTS,
          errorCode: 'email_exists'
        };
      }

      if (data?.user) {
        const isConfirmed = Boolean(data.user.email_confirmed_at && data.session);
        if (isConfirmed) {
          const userAccount = buildAccount(data.user.id, true);
          writeScopedUserCache(localStorage, SCOPED_USER_PROFILE_PREFIX, userAccount.id, userAccount);
          setStudentSessionToken(data.session?.access_token);
          return {
            user: userAccount,
            session: data.session,
            requiresEmailConfirmation: false,
            error: null
          };
        }
        return {
          user: null,
          session: null,
          requiresEmailConfirmation: true,
          error: null
        };
      }

      return {
        user: null,
        session: null,
        requiresEmailConfirmation: false,
        error: AUTH_ERROR_MESSAGES.NETWORK_ERROR,
        errorCode: 'network_error'
      };
    } catch (err: any) {
      logAuthError('signUp_exception', err);
      const classified = classifyAuthError(err, 'signup');
      return {
        user: null,
        session: null,
        requiresEmailConfirmation: false,
        error: classified.message,
        errorCode: classified.code,
        retryAfterSeconds: classified.code === 'rate_limited' ? 60 : undefined
      };
    }
  },

  // Dispatch 6-digit OTP verification email via backend (/api/auth/send-otp)
  async sendEmailOtpCode(params: {
    email: string;
    fullName?: string;
    phone?: string;
    city?: string;
    qualification?: string;
    targetCourse?: string;
    password?: string;
    purpose?: 'signup' | 'recovery' | 'signin';
  }): Promise<{
    success: boolean;
    message: string;
    error: string | null;
    errorCode?: AuthErrorCode;
    retryAfterSeconds?: number;
  }> {
    const cleanEmail = normalizeAuthEmail(params.email || '');
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return { success: false, message: 'Please provide a valid email address.', error: 'Email required' };
    }
    try {
      const response = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...params,
          email: cleanEmail
        })
      });
      const json = await response.json().catch(() => null);
      if (response.ok && json?.success) {
        return {
          success: true,
          message: `6-digit verification code sent to ${cleanEmail}! Please check your inbox and spam folder.`,
          error: null
        };
      }
      if (response.status === 409 || json?.code === 'email_exists' || isDuplicateAuthError(json?.error)) {
        return {
          success: false,
          message: AUTH_ERROR_MESSAGES.EMAIL_EXISTS,
          error: AUTH_ERROR_MESSAGES.EMAIL_EXISTS,
          errorCode: 'email_exists'
        };
      }
      const rawErr = json?.error || 'Could not dispatch verification email.';
      const classified = classifyAuthError({ message: rawErr, code: json?.code, status: response.status }, params.purpose === 'recovery' ? 'forgot_password' : 'signup');
      return {
        success: false,
        message: classified.message,
        error: classified.message,
        errorCode: classified.code,
        retryAfterSeconds: typeof json?.retryAfterSeconds === 'number' ? json.retryAfterSeconds : undefined
      };
    } catch (err: any) {
      const classified = classifyAuthError(err, 'signup');
      const msg = classified.code === 'network_error' ? AUTH_ERROR_MESSAGES.NETWORK_ERROR : classified.message;
      return { success: false, message: msg, error: msg, errorCode: classified.code };
    }
  },

  // Resend Signup Confirmation Email (Supabase Auth when configured, backend OTP fallback otherwise)
  async resendConfirmationEmail(
    email: string,
    fullName?: string,
    purpose: 'signup' | 'recovery' | 'signin' = 'signup'
  ): Promise<{
    success: boolean;
    message: string;
    error: string | null;
    errorCode?: AuthErrorCode;
    retryAfterSeconds?: number;
  }> {
    const cleanEmail = normalizeAuthEmail(email);
    if (!cleanEmail) {
      return { success: false, message: 'Please provide a valid email address.', error: 'Email required' };
    }
    try {
      if (isSupabaseConfigured() && purpose === 'recovery') {
        return this.resetPasswordForEmail(cleanEmail);
      }
      if (isSupabaseConfigured() && purpose === 'signup') {
        const redirectOrigin = resolveAuthRedirectUrl();
        const { error } = await supabase.auth.resend({
          type: 'signup',
          email: cleanEmail,
          ...(redirectOrigin ? { options: { emailRedirectTo: redirectOrigin } } : {})
        });
        if (!error) {
          return {
            success: true,
            message: `A fresh 6-digit confirmation code has been sent to ${cleanEmail}. Please check your inbox and spam folder.`,
            error: null,
            retryAfterSeconds: 60
          };
        }
        logAuthError('resend_signup', error);
        const classified = classifyAuthError(error, 'signup');
        return {
          success: false,
          message: classified.message,
          error: classified.message,
          errorCode: classified.code,
          retryAfterSeconds: classified.code === 'rate_limited' ? 60 : undefined
        };
      }

      const backendOtpRes = await this.sendEmailOtpCode({ email: cleanEmail, fullName, purpose });
      if (backendOtpRes.success) {
        return {
          success: true,
          message: `Confirmation email resent from ${CUSTOM_SMTP_SENDER}! Please check your inbox and spam folder.`,
          error: null,
          retryAfterSeconds: 60
        };
      }
      return {
        success: false,
        message: backendOtpRes.message || 'Could not resend confirmation email.',
        error: backendOtpRes.error || 'Resend failed',
        errorCode: backendOtpRes.errorCode,
        retryAfterSeconds: backendOtpRes.retryAfterSeconds
      };
    } catch (err: any) {
      logAuthError('resend_exception', err);
      const classified = classifyAuthError(err, 'signup');
      return {
        success: false,
        message: classified.message,
        error: classified.message,
        errorCode: classified.code,
        retryAfterSeconds: classified.code === 'rate_limited' ? 60 : undefined
      };
    }
  },

  // Sign in with Email & Password (Supabase Auth is single source of truth when configured)
  async signInWithEmail(
    email: string,
    password: string
  ): Promise<{
    user: UserAccount | null;
    session?: any;
    requiresEmailConfirmation?: boolean;
    error: string | null;
    errorCode?: AuthErrorCode;
    retryAfterSeconds?: number;
  }> {
    const cleanEmail = normalizeAuthEmail(email);

    try {
      // 1. When Supabase Auth is configured, use it as the SINGLE source of truth for credentials & sessions
      if (isSupabaseConfigured()) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password
        });

        if (error) {
          logAuthError('signInWithPassword', error);
          const classified = classifyAuthError(error, 'signin');
          return {
            user: null,
            requiresEmailConfirmation: classified.code === 'email_not_confirmed',
            error: classified.message,
            errorCode: classified.code,
            retryAfterSeconds: classified.code === 'rate_limited' ? 60 : undefined
          };
        }

        if (data?.user) {
          if (!data.user.email_confirmed_at) {
            await supabase.auth.signOut().catch(() => {});
            return {
              user: null,
              requiresEmailConfirmation: true,
              error: AUTH_ERROR_MESSAGES.EMAIL_NOT_CONFIRMED,
              errorCode: 'email_not_confirmed'
            };
          }
          if (data.session?.access_token) {
            setStudentSessionToken(data.session.access_token);
          }
          const dbProfile = await studentService.fetchProfileByAuthId(data.user.id);
          const userAccount = mapSupabaseUserToUserAccount(data.user, dbProfile || undefined);
          writeScopedUserCache(localStorage, SCOPED_USER_PROFILE_PREFIX, userAccount.id, userAccount);
          return { user: userAccount, session: data.session, error: null };
        }

        return {
          user: null,
          error: AUTH_ERROR_MESSAGES.INVALID_CREDENTIALS,
          errorCode: 'invalid_credentials'
        };
      }

      // 2. Local backend mode (only when Supabase env vars are not configured)
      if (typeof fetch !== 'undefined') {
        const backendRes = await fetch('/api/auth/signin-student', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail, password })
        });

        const backendJson = await backendRes.json().catch(() => null);
        if (backendRes.ok && backendJson?.success && backendJson?.user) {
          if (backendJson.sessionToken) {
            setStudentSessionToken(backendJson.sessionToken);
          }
          const userAccount = mapSupabaseUserToUserAccount(
            {
              id: backendJson.user.id,
              email: cleanEmail,
              email_confirmed_at: backendJson.user.verifiedAt || new Date().toISOString(),
              user_metadata: {
                full_name: backendJson.user.name,
                phone: backendJson.user.phone,
                address: backendJson.user.address || backendJson.user.cityInNepal,
                qualification: backendJson.user.qualification,
                course_interest: backendJson.user.courseInterest,
                role: backendJson.user.role || 'student'
              }
            },
            backendJson.user
          );
          writeScopedUserCache(localStorage, SCOPED_USER_PROFILE_PREFIX, userAccount.id, userAccount);
          return {
            user: userAccount,
            session: { user: userAccount, token: backendJson.sessionToken },
            error: null
          };
        }
        if (backendRes.status === 403 && backendJson?.requiresEmailConfirmation) {
          return {
            user: null,
            requiresEmailConfirmation: true,
            error: AUTH_ERROR_MESSAGES.EMAIL_NOT_CONFIRMED,
            errorCode: 'email_not_confirmed'
          };
        }
        if (backendRes.status === 401) {
          return {
            user: null,
            error: AUTH_ERROR_MESSAGES.INVALID_CREDENTIALS,
            errorCode: 'invalid_credentials'
          };
        }
        if (backendRes.status === 429) {
          return {
            user: null,
            error: backendJson?.error || 'Too many attempts detected. Please wait a moment before trying again.',
            errorCode: 'rate_limited'
          };
        }
        if (backendRes.status >= 500) {
          return {
            user: null,
            error: AUTH_ERROR_MESSAGES.NETWORK_ERROR,
            errorCode: 'network_error'
          };
        }
        const classified = classifyAuthError(backendJson?.error || '', 'signin');
        return { user: null, error: classified.message, errorCode: classified.code };
      }

      return {
        user: null,
        error: AUTH_ERROR_MESSAGES.NETWORK_ERROR,
        errorCode: 'network_error'
      };
    } catch (err: any) {
      const classified = classifyAuthError(err, 'signin');
      return {
        user: null,
        error: classified.code === 'unknown' ? AUTH_ERROR_MESSAGES.NETWORK_ERROR : classified.message,
        errorCode: classified.code === 'unknown' ? 'network_error' : classified.code
      };
    }
  },

  // Passwordless Sign-In via Email Magic Link / OTP (Supabase Auth single source of truth when configured)
  async signInWithMagicLink(email: string): Promise<{
    success: boolean;
    message: string;
    error: string | null;
    errorCode?: AuthErrorCode;
    retryAfterSeconds?: number;
  }> {
    const cleanEmail = normalizeAuthEmail(email);
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return { success: false, message: 'Please enter a valid email address.', error: 'Invalid email' };
    }
    try {
      if (isSupabaseConfigured()) {
        const redirectOrigin = resolveAuthRedirectUrl();
        const { error } = await supabase.auth.signInWithOtp({
          email: cleanEmail,
          options: {
            shouldCreateUser: false,
            ...(redirectOrigin ? { emailRedirectTo: redirectOrigin } : {})
          }
        });
        if (error) {
          logAuthError('signInWithOtp', error);
          const classified = classifyAuthError(error, 'signin');
          return {
            success: false,
            message: classified.message,
            error: classified.message,
            errorCode: classified.code,
            retryAfterSeconds: classified.code === 'rate_limited' ? 60 : undefined
          };
        }
        return {
          success: true,
          message: `A 6-digit login code has been sent to ${cleanEmail}. Please check your inbox and spam folder.`,
          error: null,
          retryAfterSeconds: 60
        };
      }

      const otpEmailRes = await this.sendEmailOtpCode({ email: cleanEmail, purpose: 'signin' });
      if (!otpEmailRes.success) {
        return {
          success: false,
          message: otpEmailRes.message,
          error: otpEmailRes.error,
          errorCode: otpEmailRes.errorCode,
          retryAfterSeconds: otpEmailRes.retryAfterSeconds
        };
      }
      return {
        success: true,
        message: `6-digit login code sent to ${cleanEmail}. Check your inbox and spam folder.`,
        error: null,
        retryAfterSeconds: 60
      };
    } catch (err: any) {
      logAuthError('signInWithMagicLink_exception', err);
      const classified = classifyAuthError(err, 'signin');
      return {
        success: false,
        message: classified.message,
        error: classified.message,
        errorCode: classified.code,
        retryAfterSeconds: classified.code === 'rate_limited' ? 60 : undefined
      };
    }
  },

  // Verify 6-digit Email OTP strictly via Supabase Auth when configured
  async verifyEmailOtp(
    email: string,
    token: string,
    otpType: 'signup' | 'email' | 'magiclink' | 'recovery' = 'signup'
  ): Promise<{
    user: UserAccount | null;
    session?: any;
    resetToken?: string;
    error: string | null;
    errorCode?: AuthErrorCode;
  }> {
    const cleanEmail = normalizeAuthEmail(email);
    const cleanToken = String(token || '').trim();

    if (!cleanEmail || !/^\d{6}$/.test(cleanToken)) {
      return {
        user: null,
        error: 'Please enter the exact 6-digit numeric verification code sent to your email.',
        errorCode: 'invalid_otp'
      };
    }

    try {
      // 1. Use backend OTP store strictly when Supabase Auth is not configured
      if (!isSupabaseConfigured() && typeof fetch !== 'undefined') {
        const backendRes = await fetch('/api/auth/verify-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: cleanEmail,
            token: cleanToken,
            purpose: otpType === 'recovery' ? 'recovery' : 'signup'
          })
        }).catch(() => null);

        if (backendRes) {
          const backendJson = await backendRes.json().catch(() => null);
          if (backendRes.ok && backendJson?.success && backendJson?.user) {
            if (backendJson.sessionToken) {
              setStudentSessionToken(backendJson.sessionToken);
            }
            const userAccount = mapSupabaseUserToUserAccount(
              {
                id: backendJson.user.id || `usr-${Date.now()}`,
                email: cleanEmail,
                email_confirmed_at: new Date().toISOString(),
                user_metadata: {
                  full_name: backendJson.user.name,
                  phone: backendJson.user.phone,
                  address: backendJson.user.address || backendJson.user.cityInNepal,
                  qualification: backendJson.user.qualification,
                  course_interest: backendJson.user.courseInterest,
                  role: backendJson.user.role || 'student'
                }
              },
              backendJson.user
            );
            if (otpType !== 'recovery') {
              writeScopedUserCache(localStorage, SCOPED_USER_PROFILE_PREFIX, userAccount.id, userAccount);
            }
            return {
              user: userAccount,
              session: backendJson.sessionToken ? { token: backendJson.sessionToken, user: userAccount } : undefined,
              resetToken: backendJson.resetToken,
              error: null
            };
          }

          const errStr = String(backendJson?.error || '');
          if (!errStr.toLowerCase().includes('no active verification code found')) {
            return {
              user: null,
              error: errStr || 'Invalid or expired 6-digit verification code.',
              errorCode: backendRes.status === 429 ? 'rate_limited' : 'invalid_otp'
            };
          }
        }
      }

      // 2. Supabase Auth GoTrue OTP verification — strictly match the flow's exact OTP type (no duplicate fallback call)
      const { data, error } = await supabase.auth.verifyOtp({
        email: cleanEmail,
        token: cleanToken,
        type: otpType
      });

      if (error || !data?.user) {
        if (error) logAuthError(`verifyOtp_${otpType}`, error);
        const classified = error ? classifyAuthError(error, 'otp') : null;
        return {
          user: null,
          error: classified?.message || AUTH_ERROR_MESSAGES.OTP_INVALID,
          errorCode: classified?.code || 'invalid_otp'
        };
      }

      if (data.session?.access_token) {
        setStudentSessionToken(data.session.access_token);
      }
      const dbProfile =
        otpType !== 'recovery' ? await studentService.fetchProfileByAuthId(data.user.id) : null;
      const userAccount = mapSupabaseUserToUserAccount(data.user, dbProfile || undefined);
      if (otpType !== 'recovery') {
        writeScopedUserCache(localStorage, SCOPED_USER_PROFILE_PREFIX, userAccount.id, userAccount);
      }
      return { user: userAccount, session: data.session, error: null };
    } catch (err: any) {
      logAuthError('verifyOtp_exception', err);
      const classified = classifyAuthError(err, 'otp');
      return { user: null, error: classified.message, errorCode: classified.code };
    }
  },

  // Trigger Password Recovery (Supabase Auth when configured; backend OTP fallback otherwise)
  async resetPasswordForEmail(
    email: string
  ): Promise<{
    success: boolean;
    message: string;
    error: string | null;
    errorCode?: AuthErrorCode;
    retryAfterSeconds?: number;
  }> {
    const cleanEmail = normalizeAuthEmail(email);
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return { success: false, message: 'Please enter your registered email address.', error: 'Invalid email' };
    }
    if (isSupabaseConfigured()) {
      try {
        const redirectTo = resolveAuthRedirectUrl();
        const { error } = await supabase.auth.resetPasswordForEmail(
          cleanEmail,
          redirectTo ? { redirectTo } : undefined
        );
        if (error) {
          logAuthError('resetPasswordForEmail', error);
          const classified = classifyAuthError(error, 'forgot_password');
          return {
            success: false,
            message: classified.message,
            error: classified.message,
            errorCode: classified.code,
            retryAfterSeconds: classified.code === 'rate_limited' ? 60 : undefined
          };
        }
        return {
          success: true,
          message: `Password reset email sent to ${cleanEmail}. Check your inbox and spam folder for the reset link or 6-digit recovery code.`,
          error: null,
          retryAfterSeconds: 60
        };
      } catch (err: any) {
        logAuthError('resetPasswordForEmail_exception', err);
        const classified = classifyAuthError(err, 'forgot_password');
        return {
          success: false,
          message: classified.message,
          error: classified.message,
          errorCode: classified.code,
          retryAfterSeconds: classified.code === 'rate_limited' ? 60 : undefined
        };
      }
    }
    return this.sendEmailOtpCode({ email: cleanEmail, purpose: 'recovery' });
  },

  // Update User Password after OTP Verification or Verified Recovery Link
  async updatePassword(
    newPassword: string,
    email?: string,
    verifiedUser?: UserAccount | null,
    resetToken?: string
  ): Promise<{ success: boolean; user: UserAccount | null; error: string | null }> {
    if (!newPassword || newPassword.length < 8) {
      return {
        success: false,
        user: null,
        error: 'New password must contain at least 8 characters, 1 uppercase, 1 lowercase, and 1 number.'
      };
    }
    const cleanEmail = normalizeAuthEmail(email || verifiedUser?.email || '');
    try {
      if (isSupabaseConfigured()) {
        const { data: supaSession, error: sessErr } = await supabase.auth.getSession();
        if (sessErr) logAuthError('updatePassword_getSession', sessErr);
        const supabaseAccessToken = supaSession?.session?.access_token || '';
        if (!supabaseAccessToken) {
          return {
            success: false,
            user: null,
            error:
              'Your password reset session is missing or expired. Please open the recovery link or verify your recovery code from your email again.'
          };
        }
        const { data: updatedData, error: supaUpdateErr } = await supabase.auth.updateUser({
          password: newPassword
        });
        if (supaUpdateErr) {
          logAuthError('updateUser_password', supaUpdateErr);
          const classified = classifyAuthError(supaUpdateErr, 'reset_password');
          return {
            success: false,
            user: null,
            error: classified.message
          };
        }
        if (updatedData?.user) {
          setStudentSessionToken(supabaseAccessToken);
          const dbProfile = await studentService.fetchProfileByAuthId(updatedData.user.id);
          const updatedUser = mapSupabaseUserToUserAccount(updatedData.user, dbProfile || undefined);
          writeScopedUserCache(localStorage, SCOPED_USER_PROFILE_PREFIX, updatedUser.id, updatedUser);
          return { success: true, user: updatedUser, error: null };
        }
        return {
          success: false,
          user: null,
          error: 'Could not update your password. Please request a new recovery email and try again.'
        };
      }

      if (!resetToken) {
        return {
          success: false,
          user: null,
          error: 'Password reset authorization missing or expired. Please verify your 6-digit recovery OTP again.'
        };
      }

      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          resetToken,
          newPassword
        })
      });

      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success || !json?.user) {
        return {
          success: false,
          user: null,
          error: json?.error || 'Failed to update password. Please verify your recovery OTP again.'
        };
      }

      if (json.sessionToken) {
        setStudentSessionToken(json.sessionToken);
      }

      const updatedUser = mapSupabaseUserToUserAccount(
        {
          id: json.user.id,
          email: json.user.email || cleanEmail,
          email_confirmed_at: new Date().toISOString(),
          user_metadata: {
            full_name: json.user.name,
            phone: json.user.phone,
            address: json.user.address || json.user.cityInNepal,
            qualification: json.user.qualification,
            course_interest: json.user.courseInterest,
            role: json.user.role || 'student'
          }
        },
        json.user
      );

      try {
        writeScopedUserCache(localStorage, SCOPED_USER_PROFILE_PREFIX, updatedUser.id, updatedUser);
      } catch {
        // ignore storage quota errors
      }
      return { success: true, user: updatedUser, error: null };
    } catch (err: any) {
      logAuthError('updatePassword_exception', err);
      const classified = classifyAuthError(err, 'reset_password');
      return { success: false, user: null, error: classified.message };
    }
  },

  // Get current Supabase session once on mount and hydrate profile strictly by auth.uid()
  async getSessionAndUser(): Promise<{ session: any; user: UserAccount | null }> {
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) {
        logAuthError('getSession', error);
        return { session: null, user: null };
      }
      if (!data?.session?.user || !data.session.user.email_confirmed_at) {
        return { session: null, user: null };
      }
      if (data.session.access_token) {
        setStudentSessionToken(data.session.access_token);
      }
      const dbProfile = await studentService.fetchProfileByAuthId(data.session.user.id);
      const mapped = mapSupabaseUserToUserAccount(data.session.user, dbProfile || undefined);
      writeScopedUserCache(localStorage, SCOPED_USER_PROFILE_PREFIX, mapped.id, mapped);
      return { session: data.session, user: mapped };
    } catch (err) {
      logAuthError('getSession_exception', err);
      return { session: null, user: null };
    }
  },

  async sendPhoneOtp(_phoneNumber: string) {
    return {
      success: false,
      message: 'SMS OTP is not configured. Please use Email + 6-Digit OTP verification.'
    };
  },

  async verifyPhoneOtp(_phoneNumber: string, _token: string) {
    return {
      user: null,
      error: 'Phone OTP verification is disabled until an SMS provider is configured.'
    };
  },

  async signInWithGoogle() {
    return {
      user: null,
      error: 'Google sign-in requires OAuth configuration. Please use Email + 6-Digit OTP.'
    };
  },

  // Sign out: revoke server cookie session, clear memory token, and wipe only active session/local UI caches
  // NEVER deletes or modifies auth.users or database profile/application records.
  async signOut() {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
    const { error } = await supabase.auth.signOut().catch((err) => ({ error: err }));
    if (error) {
      logAuthError('signOut', error);
    }
    setStudentSessionToken(null);
    clearAllUserBrowserStorage();
  }
};

// ==============================================================================
// 2. ADMISSION INQUIRIES SERVICE (`public.admission_inquiries` table)
// ==============================================================================
export const inquiryService = {
  async submitAdmissionInquiry(payload: AdmissionInquiryPayload): Promise<{ success: boolean; data?: any; error?: string }> {
    const client = getSupabase();
    const resolvedName = (payload.full_name || payload.student_name || '').trim();
    const resolvedWhatsapp = (payload.whatsapp_number || payload.phone || '').trim();
    const resolvedAcademicPct = (payload.academic_percentage || payload.percentage_gpa || '').trim();
    const resolvedSourcePage = payload.source_page
      ? normalizeSourcePage(payload.source_page)
      : normalizeSourcePage(payload.source_feature);

    const record: AdmissionInquiryPayload = {
      ...payload,
      id: payload.id || `inq-${Date.now()}`,
      full_name: resolvedName,
      student_name: resolvedName,
      phone: resolvedWhatsapp,
      whatsapp_number: resolvedWhatsapp,
      academic_percentage: resolvedAcademicPct,
      percentage_gpa: resolvedAcademicPct,
      source_page: resolvedSourcePage,
      source_feature: payload.source_feature || resolvedSourcePage,
      status: payload.status || 'Pending',
      created_at: payload.created_at || new Date().toISOString()
    };

    // Save to local storage cache immediately
    try {
      const existing = JSON.parse(localStorage.getItem(BACKUP_KEYS.ADMISSION_INQUIRIES) || '[]');
      existing.unshift(record);
      localStorage.setItem(BACKUP_KEYS.ADMISSION_INQUIRIES, JSON.stringify(existing));
    } catch (e) {
      console.warn('Local storage write error:', e);
    }

    const dbRow: Record<string, any> = {
      full_name: resolvedName,
      phone: resolvedWhatsapp,
      email: record.email,
      percentage_gpa: resolvedAcademicPct,
      target_course: record.target_course || '',
      target_university: record.target_university,
      ...(record.university_id ? { university_id: record.university_id } : {}),
      ...(record.country_code ? { country_code: record.country_code } : {}),
      ...(record.country_name ? { country_name: record.country_name } : {}),
      source_feature: record.source_feature || resolvedSourcePage,
      message: record.message || '',
      status: record.status || 'Pending'
    };

    if (client) {
      try {
        let { data, error } = await client
          .from('admission_inquiries')
          .insert([dbRow])
          .select();

        // Fallback if migration columns haven't been added to admission_inquiries yet
        if (error && (dbRow.country_code || dbRow.country_name || dbRow.university_id)) {
          const { country_code: _cc, country_name: _cn, university_id: _uid, ...legacyRow } = dbRow;
          const retry = await client.from('admission_inquiries').insert([legacyRow]).select();
          data = retry.data;
          error = retry.error;
        }

        if (!error && data?.[0]) {
          Object.assign(record, data[0]);
        }
      } catch (err: any) {
        console.warn('Supabase inquiry caught error (persisted locally):', err?.message);
      }
    }

    // Asynchronously trigger backend Resend email notification (never blocks or fails)
    triggerEmailNotify('admission_inquiry', {
      ...dbRow,
      student_name: resolvedName,
      whatsapp_number: resolvedWhatsapp,
      academic_percentage: resolvedAcademicPct,
      source_page: resolvedSourcePage
    });

    return {
      success: true,
      data: record
    };
  },

  async fetchAdmissionInquiries(): Promise<AdmissionInquiryPayload[]> {
    const client = getSupabase();
    let localData: AdmissionInquiryPayload[] = [];
    try {
      localData = JSON.parse(localStorage.getItem(BACKUP_KEYS.ADMISSION_INQUIRIES) || '[]');
      if (!Array.isArray(localData)) localData = [];
    } catch {
      localData = [];
    }

    if (!client) return localData;

    try {
      const { data, error } = await client
        .from('admission_inquiries')
        .select('id,full_name,phone,email,percentage_gpa,target_course,target_university,source_feature,message,status,created_at')
        .order('created_at', { ascending: false })
        .limit(100);

      if (error || !data || data.length === 0) {
        return localData;
      }
      return data.map((row: any) => ({
        ...row,
        full_name: row.full_name || row.student_name || 'Student',
        phone: row.whatsapp_number || row.phone || '',
        percentage_gpa: row.percentage_gpa || row.academic_percentage || '',
        source_feature: row.source_feature || row.source_page || 'Explore Universities'
      })) as AdmissionInquiryPayload[];
    } catch {
      return localData;
    }
  },

  async updateInquiryStatus(id: string, status: string): Promise<boolean> {
    const client = getSupabase();
    try {
      const existing: AdmissionInquiryPayload[] = JSON.parse(localStorage.getItem(BACKUP_KEYS.ADMISSION_INQUIRIES) || '[]');
      const updated = existing.map(item => item.id === id ? { ...item, status } : item);
      localStorage.setItem(BACKUP_KEYS.ADMISSION_INQUIRIES, JSON.stringify(updated));
    } catch (e) {
      console.warn(e);
    }

    if (!client) return true;

    try {
      await client.from('admission_inquiries').update({ status }).eq('id', id);
      return true;
    } catch {
      return true;
    }
  },

  async deleteInquiry(id: string): Promise<boolean> {
    const client = getSupabase();
    try {
      const existing: AdmissionInquiryPayload[] = JSON.parse(localStorage.getItem(BACKUP_KEYS.ADMISSION_INQUIRIES) || '[]');
      const filtered = existing.filter(item => item.id !== id);
      localStorage.setItem(BACKUP_KEYS.ADMISSION_INQUIRIES, JSON.stringify(filtered));
    } catch (e) {
      console.warn(e);
    }

    if (!client) return true;

    try {
      await client.from('admission_inquiries').delete().eq('id', id);
      return true;
    } catch {
      return true;
    }
  }
};

// ==============================================================================
// 2B. SCHOLARSHIP LEADS SERVICE (`public.scholarship_leads` table)
// ==============================================================================
export const scholarshipLeadService = {
  async submitScholarshipLead(payload: ScholarshipLeadPayload): Promise<{ success: boolean; data?: any; error?: string }> {
    const client = getSupabase();
    const row = {
      full_name: payload.full_name.trim(),
      whatsapp_number: payload.whatsapp_number.trim(),
      email: payload.email.trim(),
      target_course: payload.target_course.trim(),
      scholarship_interest: payload.scholarship_interest || '50+ Verified Global & Indian Scholarships Pack (COMPEX / ICCR / SAARC)',
      source_page: payload.source_page || 'scholarships'
    };

    const localRecord = {
      ...row,
      id: payload.id || `sch-lead-${Date.now()}`,
      created_at: payload.created_at || new Date().toISOString()
    };

    try {
      const existing = JSON.parse(localStorage.getItem(BACKUP_KEYS.SCHOLARSHIP_LEADS) || '[]');
      existing.unshift(localRecord);
      localStorage.setItem(BACKUP_KEYS.SCHOLARSHIP_LEADS, JSON.stringify(existing));
    } catch (e) {
      console.warn('Local scholarship_leads write warning:', e);
    }

    if (client) {
      try {
        const { data, error } = await client
          .from('scholarship_leads')
          .insert([row])
          .select();
        if (!error && data?.[0]) {
          Object.assign(localRecord, data[0]);
        } else if (error) {
          console.warn('Supabase scholarship_leads insert warning:', error.message);
        }
      } catch (err: any) {
        console.warn('Supabase scholarship_leads error:', err?.message);
      }
    }

    // Trigger Resend email notification asynchronously
    triggerEmailNotify('scholarship_lead', row);

    return { success: true, data: localRecord };
  }
};

// ==============================================================================
// 3. UNIMATCH SUBMISSIONS SERVICE (`public.unimatch_submissions` table)
// ==============================================================================
export const unimatchService = {
  async submitUniMatchData(payload: UniMatchSubmissionPayload): Promise<{ success: boolean; data?: any; error?: string }> {
    const client = getSupabase();
    const resolvedFullName = (payload.full_name || payload.student_name || 'Student').trim();
    const resolvedWhatsapp = (payload.whatsapp_number || payload.phone || '').trim();
    const resolvedEmail = (payload.email || '').trim();
    const resolvedQualification = payload.qualification || payload.board || 'NEB +2';
    const resolvedScore = payload.academic_score || payload.percentage_gpa || '';
    const resolvedEntrance = payload.entrance_pathway || 'Direct Admission';
    const resolvedProgram = payload.target_program || payload.stream || 'Undergraduate Program';
    const resolvedBudget = payload.max_annual_budget || payload.budget || '';
    const resolvedStates = Array.isArray(payload.preferred_states)
      ? payload.preferred_states
      : ['Any State in India'];
    const resolvedHostel =
      payload.hostel_required !== undefined
        ? Boolean(payload.hostel_required)
        : Boolean(payload.hostel_preference);
    const resolvedScholarshipPriority = payload.scholarship_priority || 'High';

    const masterSqlRow = {
      full_name: resolvedFullName,
      email: resolvedEmail,
      whatsapp_number: resolvedWhatsapp,
      qualification: resolvedQualification,
      academic_score: resolvedScore,
      entrance_pathway: resolvedEntrance,
      target_program: resolvedProgram,
      max_annual_budget: resolvedBudget,
      preferred_states: resolvedStates,
      hostel_required: resolvedHostel,
      scholarship_priority: resolvedScholarshipPriority,
      matched_universities: payload.matched_universities || []
    };

    const record: UniMatchSubmissionPayload = {
      ...payload,
      ...masterSqlRow,
      student_name: resolvedFullName,
      phone: resolvedWhatsapp,
      id: payload.id || `um-${Date.now()}`,
      created_at: payload.created_at || new Date().toISOString()
    };

    // Save locally
    try {
      const existing = JSON.parse(localStorage.getItem(BACKUP_KEYS.UNIMATCH_SUBMISSIONS) || '[]');
      existing.unshift(record);
      localStorage.setItem(BACKUP_KEYS.UNIMATCH_SUBMISSIONS, JSON.stringify(existing));
    } catch (e) {
      console.warn('Local storage write error:', e);
    }

    if (client) {
      try {
        const careerAspirationsArray = Array.isArray(payload.career_aspirations)
          ? payload.career_aspirations
          : [String(payload.career_aspirations || resolvedEntrance)];

        const { data, error } = await client
          .from('unimatch_submissions')
          .insert([
            {
              student_name: resolvedFullName,
              phone: resolvedWhatsapp || '+977',
              nationality: payload.nationality || 'Nepal',
              board: resolvedQualification,
              percentage_gpa: resolvedScore,
              stream: resolvedProgram,
              budget: resolvedBudget,
              hostel_preference: resolvedHostel ? 'Hostel Required' : 'Day Scholar',
              career_aspirations: careerAspirationsArray,
              matched_universities: payload.matched_universities || []
            }
          ])
          .select();

        if (!error && data?.[0]) {
          Object.assign(record, data[0]);
        }
      } catch (err: any) {
        console.warn('Supabase unimatch insert error:', err?.message);
      }
    }

    // Trigger Resend email notification asynchronously
    triggerEmailNotify('unimatch_submission', masterSqlRow);

    return { success: true, data: record };
  },

  async fetchUniMatchSubmissions(): Promise<UniMatchSubmissionPayload[]> {
    const client = getSupabase();
    let localData: UniMatchSubmissionPayload[] = [];
    try {
      localData = JSON.parse(localStorage.getItem(BACKUP_KEYS.UNIMATCH_SUBMISSIONS) || '[]');
      if (!Array.isArray(localData)) localData = [];
    } catch {
      localData = [];
    }

    if (!client) return localData;

    try {
      const { data, error } = await client
        .from('unimatch_submissions')
        .select('*')
        .order('created_at', { ascending: false });

      if (error || !data || data.length === 0) return localData;
      return data.map((row: any) => ({
        ...row,
        student_name: row.student_name || row.full_name || 'Student',
        phone: row.phone || row.whatsapp_number || '',
        board: row.board || row.qualification || '',
        percentage_gpa: row.percentage_gpa || row.academic_score || '',
        stream: row.stream || row.target_program || '',
        budget: row.budget || row.max_annual_budget || ''
      })) as UniMatchSubmissionPayload[];
    } catch {
      return localData;
    }
  }
};

// ==============================================================================
// 3B. STUDENT CONNECT REQUESTS & CWS SERVICE (`student_connect_requests`, `mentors`, `community_questions`)
// ==============================================================================
export const studentConnectService = {
  async submitConnectRequest(payload: StudentConnectRequestPayload): Promise<{ success: boolean; data?: any; error?: string }> {
    const client = getSupabase();
    const row = {
      student_name: payload.student_name.trim(),
      whatsapp_number: payload.whatsapp_number.trim(),
      email: payload.email.trim(),
      current_education: payload.current_education.trim(),
      mentor_name: payload.mentor_name.trim(),
      mentor_university: payload.mentor_university.trim(),
      question_or_message: payload.question_or_message.trim()
    };

    const localRecord = {
      ...row,
      id: payload.id || `cws-${Date.now()}`,
      created_at: payload.created_at || new Date().toISOString()
    };

    try {
      const existing = JSON.parse(localStorage.getItem(BACKUP_KEYS.STUDENT_CONNECT_REQUESTS) || '[]');
      existing.unshift(localRecord);
      localStorage.setItem(BACKUP_KEYS.STUDENT_CONNECT_REQUESTS, JSON.stringify(existing));
    } catch (e) {
      console.warn('Local student_connect_requests write warning:', e);
    }

    if (client) {
      try {
        const { data, error } = await client
          .from('student_connect_requests')
          .insert([row])
          .select();
        if (!error && data?.[0]) {
          Object.assign(localRecord, data[0]);
        } else if (error) {
          console.warn('Supabase student_connect_requests insert warning:', error.message);
        }
      } catch (err: any) {
        console.warn('Supabase student_connect_requests error:', err?.message);
      }
    }

    // Trigger Resend email notification asynchronously
    triggerEmailNotify('student_connect', row);

    return { success: true, data: localRecord };
  },

  async fetchConnectRequests(): Promise<StudentConnectRequestPayload[]> {
    let localData: StudentConnectRequestPayload[] = [];
    try {
      localData = JSON.parse(localStorage.getItem(BACKUP_KEYS.STUDENT_CONNECT_REQUESTS) || '[]');
    } catch {
      localData = [];
    }

    try {
      const { data, error } = await supabase
        .from('student_connect_requests')
        .select('id,student_name,whatsapp_number,email,current_education,mentor_name,mentor_university,question_or_message,created_at')
        .order('created_at', { ascending: false })
        .limit(50);

      if (error || !Array.isArray(data) || data.length === 0) {
        return localData;
      }
      return data as StudentConnectRequestPayload[];
    } catch {
      return localData;
    }
  },

  async fetchMentors(_fallbackMentors: SeniorMentor[] = []): Promise<SeniorMentor[]> {
    try {
      const resp = await fetch('/api/mentors', { cache: 'no-store' });
      if (!resp.ok) return [];
      const data = await resp.json();
      if (!Array.isArray(data?.mentors)) return [];
      return data.mentors;
    } catch {
      return [];
    }
  },

  async fetchCommunityQuestions(fallbackQuestions: QuestionAnswer[]): Promise<QuestionAnswer[]> {
    return fetchWithCacheAndDedup(
      'community_questions_list',
      async () => {
        try {
          const { data, error } = await supabase
            .from('community_questions')
            .select('id,question,asked_by,asked_date,category,answers,created_at')
            .order('created_at', { ascending: false });
          if (error || !Array.isArray(data) || data.length === 0) {
            return fallbackQuestions;
          }
          return data.map((row: any) => ({
            id: row.id,
            question: row.question,
            askedBy: row.asked_by || row.askedBy || 'Nepali Student',
            askedDate: row.asked_date || (row.created_at ? row.created_at.split('T')[0] : '2026-03-01'),
            category: row.category || 'Admission & Visas',
            answers: Array.isArray(row.answers) ? row.answers : []
          }));
        } catch {
          return fallbackQuestions;
        }
      },
      { ttlMs: 15 * 60 * 1000, staleWhileRevalidate: true, persistSession: true }
    );
  },

  async upsertCommunityQuestion(q: QuestionAnswer): Promise<void> {
    try {
      await supabase.from('community_questions').upsert({
        id: q.id,
        question: q.question,
        asked_by: q.askedBy,
        asked_date: q.askedDate,
        category: q.category,
        answers: q.answers
      });
    } catch {
      // Gracefully ignore if table has not been migrated yet
    }
  }
};

// ==============================================================================
// 3C. ONLINE ADMISSION APPLICATIONS & REAL-TIME TRACKING (`public.online_admission_applications`)
// ==============================================================================
export function mapOnlineAdmissionRowToInquiry(row: any): AdmissionInquiry {
  const trackingId = row.tracking_id || row.id || `US-${Math.floor(100000 + Math.random() * 900000)}`;
  const validStages: ApplicationStage[] = [
    'Inquiry Submitted',
    'Under Counselor Review',
    'Documents Verified',
    'Offer Letter Issued',
    'Enrolled'
  ];
  const rawStatus = String(row.application_status || 'Inquiry Submitted');
  const resolvedStage: ApplicationStage = validStages.includes(rawStatus as ApplicationStage)
    ? (rawStatus as ApplicationStage)
    : 'Inquiry Submitted';

  const hasDoc10 = Boolean(row.class_10_marksheet_url);
  const hasDoc12 = Boolean(row.class_12_transcript_url);
  const hasDocCit = Boolean(row.citizenship_or_passport_url);
  const hasDocPhoto = Boolean(row.passport_photo_url);
  const hasDocCc = Boolean(row.character_certificate_url);
  const hasDocMigr = Boolean(row.migration_certificate_url);

  const documents = [
    {
      id: 'doc-see',
      name: 'SEE / Class 10 Marksheet & Character Certificate',
      description: 'Certified copy of SEE marksheet',
      required: true,
      status: hasDoc10 ? ('Uploaded' as const) : ('Not Uploaded' as const),
      fileName: hasDoc10 ? 'SEE_Class10_Marksheet.pdf' : undefined,
      fileSize: hasDoc10 ? '1.1 MB' : undefined,
      previewUrl: hasDoc10 ? String(row.class_10_marksheet_url) : undefined
    },
    {
      id: 'doc-12-trans',
      name: 'Class 12 (NEB) Transcript / Grade-sheet',
      description: 'Showing subject-wise marks or internet result copy',
      required: true,
      status: hasDoc12 ? ('Uploaded' as const) : ('Not Uploaded' as const),
      fileName: hasDoc12 ? 'NEB_Class12_Transcript.pdf' : undefined,
      fileSize: hasDoc12 ? '1.4 MB' : undefined,
      previewUrl: hasDoc12 ? String(row.class_12_transcript_url) : undefined
    },
    {
      id: 'doc-cit',
      name: 'Nepali Citizenship Certificate or Passport',
      description: 'Front & back scan of Nagarikta or Passport info page',
      required: true,
      status: hasDocCit ? ('Uploaded' as const) : ('Not Uploaded' as const),
      fileName: hasDocCit ? 'Nepali_Citizenship.pdf' : undefined,
      fileSize: hasDocCit ? '950 KB' : undefined,
      previewUrl: hasDocCit ? String(row.citizenship_or_passport_url) : undefined
    },
    {
      id: 'doc-photo',
      name: 'Passport Size Color Photograph',
      description: 'Recent photograph with white background',
      required: false,
      status: hasDocPhoto ? ('Uploaded' as const) : ('Not Uploaded' as const),
      fileName: hasDocPhoto ? 'Passport_Photo.jpg' : undefined,
      fileSize: hasDocPhoto ? '420 KB' : undefined,
      previewUrl: hasDocPhoto ? String(row.passport_photo_url) : undefined
    },
    {
      id: 'doc-cc',
      name: 'Character Certificate (CC)',
      description: 'Class 12 / College Character Certificate',
      required: false,
      status: hasDocCc ? ('Uploaded' as const) : ('Not Uploaded' as const),
      fileName: hasDocCc ? 'Character_Certificate.pdf' : undefined,
      fileSize: hasDocCc ? '760 KB' : undefined,
      previewUrl: hasDocCc ? String(row.character_certificate_url) : undefined
    },
    {
      id: 'doc-migr',
      name: 'Migration / Transfer Certificate',
      description: 'Required before final university registration',
      required: false,
      status: hasDocMigr ? ('Uploaded' as const) : ('Not Uploaded' as const),
      fileName: hasDocMigr ? 'Migration_Certificate.pdf' : undefined,
      fileSize: hasDocMigr ? '880 KB' : undefined,
      previewUrl: hasDocMigr ? String(row.migration_certificate_url) : undefined
    }
  ];

  const missingDocumentsCount = documents.filter(
    (d) => d.required && d.status !== 'Uploaded'
  ).length;

  return {
    id: trackingId,
    userId: row.user_id || '',
    studentName: row.full_name || '',
    studentEmail: row.email || '',
    studentPhone: row.whatsapp_number || '',
    permanentAddressNepal: row.permanent_address_nepal || '',
    selectedUniversityId: row.selected_university_id || '',
    selectedUniversityName: row.target_university || '',
    selectedCourseId: 'course-live',
    selectedCourseName: row.target_program || '',
    currentQualification: row.highest_qualification || '',
    marksPercentage: Number(row.class_12_percentage) || 0,
    status: resolvedStage,
    counselorNotes:
      row.notes ||
      `Tracking ID: ${trackingId}. Live application received and assigned to Senior Counselor Ankit at Birgunj Head Office (+977 9805007407).`,
    documents,
    missingDocumentsCount,
    consentGiven: true,
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || row.created_at || new Date().toISOString()
  };
}

export const onlineAdmissionService = {
  /**
   * Uploads a document file (10th marksheet, 12th transcript, citizenship/passport)
   * through the server-validated private `student-documents` bucket and returns a short-lived signed URL.
   * Never generates fake fallback URLs or exposes public URLs for sensitive documents.
   */
  async uploadDocumentFile(file: File, _studentName: string, docKey: string): Promise<string> {
    const allowedMimes = new Set(['application/pdf', 'image/jpeg', 'image/png']);
    const maxBytes = 5 * 1024 * 1024;
    if (file.size > maxBytes) {
      throw new Error('File exceeds the 5 MB maximum size limit.');
    }
    if (file.type && !allowedMimes.has(file.type.toLowerCase())) {
      throw new Error('Only PDF, JPEG, and PNG documents are allowed.');
    }

    const base64Data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read selected file.'));
      reader.readAsDataURL(file);
    });

    const sessionToken = getStudentSessionToken();
    const res = await fetch('/api/documents/upload', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {})
      },
      body: JSON.stringify({
        fileName: file.name || `${docKey}.pdf`,
        mimeType: file.type || 'application/octet-stream',
        base64Data,
        docType: docKey
      })
    });

    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success || !data?.signedUrl) {
      throw new Error(data?.error || 'Unable to upload document securely. Please sign in and try again.');
    }

    return data.signedUrl;
  },

  /**
   * Inserts a full online admission application into `public.online_admission_applications`,
   * returns the auto-generated `tracking_id` (e.g., `US-XXXXXX`), and dispatches the urgent Resend email.
   */
  async submitOnlineAdmission(
    payload: OnlineAdmissionApplicationPayload
  ): Promise<{ success: boolean; tracking_id: string; data: OnlineAdmissionApplicationPayload }> {
    const client = getSupabase();
    const fallbackTrackingId = payload.tracking_id || generateTrackingId();

    let activeAuthUserId: string | undefined = isValidUuid(payload.user_id) ? payload.user_id : undefined;
    if (client && !activeAuthUserId) {
      try {
        const { data: sessData } = await client.auth.getSession();
        if (sessData?.session?.user?.id && isValidUuid(sessData.session.user.id)) {
          activeAuthUserId = sessData.session.user.id;
        }
      } catch {
        // ignore
      }
    }

    if (payload.requireAuth && !activeAuthUserId) {
      throw new Error('Please sign in or create an account to add and track your details.');
    }

    const insertRow: Record<string, any> = {
      ...(activeAuthUserId ? { user_id: activeAuthUserId } : {}),
      target_university: payload.target_university,
      ...(payload.university_id ? { university_id: payload.university_id } : {}),
      ...(payload.country_code ? { country_code: payload.country_code } : {}),
      ...(payload.country_name ? { country_name: payload.country_name } : {}),
      target_program: payload.target_program,
      full_name: payload.full_name.trim(),
      email: payload.email.trim(),
      whatsapp_number: payload.whatsapp_number.trim(),
      permanent_address_nepal: payload.permanent_address_nepal.trim(),
      highest_qualification: payload.highest_qualification,
      class_12_percentage: Number(payload.class_12_percentage) || 0,
      class_10_marksheet_url: payload.class_10_marksheet_url || '',
      class_12_transcript_url: payload.class_12_transcript_url || '',
      citizenship_or_passport_url: payload.citizenship_or_passport_url || '',
      application_status: payload.application_status || 'Inquiry Submitted'
    };

    let finalTrackingId = fallbackTrackingId;
    let savedRow: OnlineAdmissionApplicationPayload = {
      ...insertRow,
      id: payload.id || `oaa-${Date.now()}`,
      tracking_id: fallbackTrackingId,
      created_at: new Date().toISOString()
    } as OnlineAdmissionApplicationPayload;

    if (client) {
      try {
        let { data, error } = await client
          .from('online_admission_applications')
          .insert([insertRow])
          .select();

        if (error && (insertRow.country_code || insertRow.country_name || insertRow.university_id)) {
          const { country_code: _cc, country_name: _cn, university_id: _uid, ...legacyInsert } = insertRow;
          const retry = await client.from('online_admission_applications').insert([legacyInsert]).select();
          data = retry.data;
          error = retry.error;
        }

        if (!error && data?.[0]) {
          finalTrackingId = data[0].tracking_id || fallbackTrackingId;
          savedRow = {
            ...savedRow,
            ...data[0],
            tracking_id: finalTrackingId
          };
        } else if (error) {
          console.warn('Supabase online_admission_applications insert warning:', error.message);
        }
      } catch (err: any) {
        console.warn('Supabase online_admission_applications error:', err?.message);
      }
    }

    // Store temporary client cache ONLY under a user-scoped key (never global unscoped key)
    if (typeof localStorage !== 'undefined' && activeAuthUserId) {
      const existing =
        readScopedUserCache<OnlineAdmissionApplicationPayload[]>(
          localStorage,
          SCOPED_USER_APPS_PREFIX,
          activeAuthUserId
        ) || [];
      writeScopedUserCache(localStorage, SCOPED_USER_APPS_PREFIX, activeAuthUserId, [
        savedRow,
        ...existing
      ]);
    }

    // Trigger urgent Resend email notification with clickable document links
    triggerEmailNotify('online_admission', {
      ...insertRow,
      tracking_id: finalTrackingId
    });

    return {
      success: true,
      tracking_id: finalTrackingId,
      data: savedRow
    };
  },

  /**
   * Fetches live rows from `public.online_admission_applications` and maps them into AdmissionInquiry objects.
   * When `filterEmail` is provided, scopes the query to that specific user's email and filters out legacy test rows.
   */
  async fetchOnlineAdmissionApplications(
    filterEmail?: string,
    filterUserId?: string
  ): Promise<AdmissionInquiry[]> {
    const cleanEmail = (filterEmail || '').trim().toLowerCase();
    const cleanUserId = (filterUserId || '').trim();
    const useUuidFilter = isValidUuid(cleanUserId);
    const cacheKey = useUuidFilter
      ? `online_admission_applications_uid_${cleanUserId}`
      : cleanEmail
      ? `online_admission_applications_list_${cleanEmail}`
      : 'online_admission_applications_list';

    return fetchWithCacheAndDedup(
      cacheKey,
      async () => {
        try {
          let query = supabase
            .from('online_admission_applications')
            .select(
              'id,user_id,tracking_id,target_university,target_program,full_name,email,whatsapp_number,permanent_address_nepal,highest_qualification,class_12_percentage,class_10_marksheet_url,class_12_transcript_url,citizenship_or_passport_url,application_status,created_at'
            )
            .order('created_at', { ascending: false })
            .limit(100);

          if (useUuidFilter) {
            query = query.eq('user_id', cleanUserId);
          } else if (cleanEmail) {
            query = query.ilike('email', cleanEmail);
          }

          const { data, error } = await query;

          if (error || !Array.isArray(data) || data.length === 0) {
            return [];
          }
          return data
            .map(mapOnlineAdmissionRowToInquiry)
            .filter((inq) => !isLegacyMockInquiry(inq, cleanEmail));
        } catch {
          return [];
        }
      },
      { ttlMs: 15 * 1000, staleWhileRevalidate: true }
    );
  },

  /**
   * Updates `application_status` (and optional counselor `notes`) in `public.online_admission_applications`.
   */
  async updateOnlineAdmissionStatus(
    trackingIdOrId: string,
    status: ApplicationStage | string,
    notes?: string
  ): Promise<boolean> {
    const clean = trackingIdOrId.trim();
    if (!clean) return false;
    try {
      const updatePayload: Record<string, any> = { application_status: status };
      if (notes !== undefined) {
        updatePayload.notes = notes;
      }
      const { error } = await supabase
        .from('online_admission_applications')
        .update(updatePayload)
        .or(`tracking_id.ilike.${clean},id.eq.${clean}`);
      return !error;
    } catch {
      return false;
    }
  },

  /**
   * Deletes an application from `public.online_admission_applications` by `tracking_id` or `id`.
   */
  async deleteOnlineAdmissionApplication(trackingIdOrId: string): Promise<boolean> {
    const clean = trackingIdOrId.trim();
    if (!clean) return false;
    try {
      const { error } = await supabase
        .from('online_admission_applications')
        .delete()
        .or(`tracking_id.ilike.${clean},id.eq.${clean}`);
      return !error;
    } catch {
      return false;
    }
  },

  /**
   * Real-time channel subscription (`supabase.channel()`) for `public.online_admission_applications`
   * so status changes, new submissions, and deletions update instantaneously in the UI without page reloads.
   */
  subscribeToOnlineAdmissions(
    onEvent: (event: {
      eventType: 'INSERT' | 'UPDATE' | 'DELETE' | string;
      newRow: any;
      oldRow: any;
      mappedInquiry: AdmissionInquiry | null;
    }) => void
  ): () => void {
    const channel = supabase
      .channel('online-admission-tracking-live')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'online_admission_applications'
        },
        (payload: any) => {
          const eventType = payload.eventType || payload.event || 'UPDATE';
          const newRow = payload.new || null;
          const oldRow = payload.old || null;
          const mappedInquiry = newRow && Object.keys(newRow).length > 0
            ? mapOnlineAdmissionRowToInquiry(newRow)
            : null;
          onEvent({
            eventType,
            newRow,
            oldRow,
            mappedInquiry
          });
        }
      )
      .subscribe((status: string) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          supabase.removeChannel(channel).catch(() => {});
        }
      });

    return () => {
      supabase.removeChannel(channel).catch(() => {});
    };
  },

  /**
   * Queries `public.online_admission_applications` by `tracking_id` (e.g. `US-XXXXXX`)
   * for the Track Status tab.
   */
  async getApplicationByTrackingId(
    trackingId: string
  ): Promise<OnlineAdmissionApplicationPayload | null> {
    const cleanId = trackingId.trim().toUpperCase();
    if (!cleanId) return null;

    const client = getSupabase();
    if (client) {
      try {
        const { data, error } = await client
          .from('online_admission_applications')
          .select('*')
          .ilike('tracking_id', cleanId)
          .limit(1);

        if (!error && data && data.length > 0) {
          return data[0] as OnlineAdmissionApplicationPayload;
        }
      } catch {
        // fall through to local backup
      }
    }

    try {
      const existing: OnlineAdmissionApplicationPayload[] = JSON.parse(
        localStorage.getItem(BACKUP_KEYS.ONLINE_ADMISSION_APPS) || '[]'
      );
      const found = existing.find(
        item => (item.tracking_id || '').toUpperCase() === cleanId
      );
      return found || null;
    } catch {
      return null;
    }
  }
};

// ==============================================================================
// 4. FEATURE LOGS TRACKING (`feature_logs` table)
// ==============================================================================
export const featureLogService = {
  async logFeatureActivity(payload: FeatureLogPayload): Promise<{ success: boolean }> {
    const client = getSupabase();
    const record: FeatureLogPayload = {
      ...payload,
      id: payload.id || `fl-${Date.now()}`,
      created_at: payload.created_at || new Date().toISOString()
    };

    // Save locally
    try {
      const existing = JSON.parse(localStorage.getItem(BACKUP_KEYS.FEATURE_LOGS) || '[]');
      existing.unshift(record);
      // Keep last 100 items locally
      if (existing.length > 100) existing.length = 100;
      localStorage.setItem(BACKUP_KEYS.FEATURE_LOGS, JSON.stringify(existing));
    } catch (e) {
      console.warn('Local log write error:', e);
    }

    if (!client) return { success: true };

    try {
      await client.from('feature_logs').insert([
        {
          feature_name: record.feature_name,
          action_details: record.action_details || '',
          compared_universities: record.compared_universities || []
        }
      ]);
      return { success: true };
    } catch {
      return { success: true };
    }
  },

  async fetchFeatureLogs(): Promise<FeatureLogPayload[]> {
    const client = getSupabase();
    let localLogs: FeatureLogPayload[] = [];
    try {
      localLogs = JSON.parse(localStorage.getItem(BACKUP_KEYS.FEATURE_LOGS) || '[]');
      if (!Array.isArray(localLogs)) localLogs = [];
    } catch {
      localLogs = [];
    }

    if (!client) return localLogs;

    try {
      const { data, error } = await client
        .from('feature_logs')
        .select('id,feature_name,action_details,compared_universities,created_at')
        .order('created_at', { ascending: false })
        .limit(50);

      if (error || !data || data.length === 0) return localLogs;
      return data as FeatureLogPayload[];
    } catch {
      return localLogs;
    }
  }
};

// ==============================================================================
// 5. UNIVERSITY & SCHOLARSHIP CATALOG SERVICE (`universities`, `scholarships`)
// ==============================================================================
const SUPABASE_RAW_SESSION_KEY = 'unikhoj_supabase_raw_universities_v2';
let memoryCachedRawRows: SupabaseRawUniversityRow[] | null = null;
let inflightRawRowsPromise: Promise<SupabaseRawUniversityRow[]> | null = null;

export const catalogService = {
  /**
   * Fetches all 780+ university records from the live Supabase `universities` table
   * in a single batched query once per session (with in-memory, sessionStorage, and single-flight deduplication).
   */
  async fetchLiveSupabaseUniversities(
    featuredUniversities: University[],
    deletedIds: string[] = []
  ): Promise<University[]> {
    // 0. Instant In-Memory & sessionStorage Cache Check
    if (memoryCachedRawRows && memoryCachedRawRows.length > 0) {
      return mergeFeaturedWithSupabaseUniversities(featuredUniversities, memoryCachedRawRows, deletedIds);
    }

    if (typeof window !== 'undefined' && typeof sessionStorage !== 'undefined') {
      try {
        const winCache = (window as any).__UNIKHOJ_UNIVERSITIES_RAW_CACHE__;
        if (Array.isArray(winCache) && winCache.length > 0) {
          memoryCachedRawRows = winCache;
          return mergeFeaturedWithSupabaseUniversities(featuredUniversities, winCache, deletedIds);
        }
        const sessionRaw = sessionStorage.getItem(SUPABASE_RAW_SESSION_KEY);
        if (sessionRaw) {
          const parsed = JSON.parse(sessionRaw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            memoryCachedRawRows = parsed;
            (window as any).__UNIKHOJ_UNIVERSITIES_RAW_CACHE__ = parsed;
            return mergeFeaturedWithSupabaseUniversities(featuredUniversities, parsed, deletedIds);
          }
        }
      } catch {
        // Ignore sessionStorage parse issues and proceed to network fetch
      }
    }

    // Deduplicate concurrent calls so only 1 network request ever fires per session
    if (!inflightRawRowsPromise) {
      inflightRawRowsPromise = (async (): Promise<SupabaseRawUniversityRow[]> => {
        let rows: SupabaseRawUniversityRow[] = [];

        // 1. Primary: Fetch via backend Express proxy in a single batched request
        if (typeof fetch !== 'undefined') {
          try {
            const res = await fetch('/api/supabase/universities');
            if (res.ok) {
              const payload = await res.json();
              if (Array.isArray(payload?.universities) && payload.universities.length > 0) {
                rows = payload.universities;
              }
            }
          } catch {
            // Fallback below
          }
        }

        // 2. Fallback: @supabase/supabase-js client (extended country-isolated columns with graceful legacy fallback)
        if (rows.length === 0) {
          const client = getSupabase();
          if (client) {
            try {
              const extCols =
                'id,name,location,country,country_code,country_name,ranking,ranking_type,ranking_value,currency,yearly_fee_min,yearly_fee_max,yearly_fee_display,tuition_fee,scholarship_info,courses,highlights,logo_url,status,is_featured';
              const firstRes = await client
                .from('universities')
                .select(extCols)
                .limit(2000);
              let data: any[] | null = firstRes.data as any[] | null;
              let error = firstRes.error;
              if (error) {
                const legacy = await client
                  .from('universities')
                  .select('id,name,location,country,ranking,tuition_fee,scholarship_info,courses,highlights,logo_url')
                  .limit(2000);
                data = legacy.data as any[] | null;
                error = legacy.error;
              }
              if (!error && Array.isArray(data) && data.length > 0) {
                rows = data as SupabaseRawUniversityRow[];
              }
            } catch {
              // ignore
            }
          }
        }

        if (rows.length > 0) {
          memoryCachedRawRows = rows;
          if (typeof window !== 'undefined') {
            (window as any).__UNIKHOJ_UNIVERSITIES_RAW_CACHE__ = rows;
            try {
              sessionStorage.setItem(SUPABASE_RAW_SESSION_KEY, JSON.stringify(rows));
            } catch {
              // Ignore storage quota warning
            }
          }
        }

        return rows;
      })().finally(() => {
        inflightRawRowsPromise = null;
      });
    }

    const rawRows = await inflightRawRowsPromise;
    return mergeFeaturedWithSupabaseUniversities(featuredUniversities, rawRows, deletedIds);
  },

  /**
   * Fetches a server-side paginated & filtered slice of universities (10-20 per page, default 15)
   * with multi-tier API caching and single-flight request deduplication.
   */
  async fetchPaginatedUniversities(
    params: UniversityPaginationParams,
    fallbackCatalog: University[] = []
  ): Promise<PaginatedUniversitiesResult> {
    const query = new URLSearchParams();
    query.set('page', String(params.page || 1));
    query.set('limit', String(params.limit || 15));
    if (params.search) query.set('search', params.search);
    if (params.state && params.state !== 'All') query.set('state', params.state);
    if (params.stream && params.stream !== 'All') query.set('stream', params.stream);
    if (params.degree && params.degree !== 'All') query.set('degree', params.degree);
    if (params.type && params.type !== 'All') query.set('type', params.type);
    if (params.maxBudgetINR && params.maxBudgetINR < 450000) query.set('maxBudgetINR', String(params.maxBudgetINR));
    if (params.hasNepaliCommunity) query.set('hasNepaliCommunity', 'true');
    if (params.sortBy) query.set('sortBy', params.sortBy);

    const cacheKey = `uni_paginated:${query.toString()}`;

    return fetchWithCacheAndDedup(
      cacheKey,
      async (signal) => {
        if (typeof fetch !== 'undefined') {
          try {
            const res = await fetch(`/api/universities/paginated?${query.toString()}`, { signal });
            if (res.ok) {
              const data = await res.json();
              if (data?.success && Array.isArray(data.universities)) {
                return {
                  universities: data.universities,
                  page: data.page,
                  limit: data.limit,
                  total: data.total,
                  totalPages: data.totalPages,
                  hasMore: data.hasMore
                };
              }
            }
          } catch {
            // Fallback to local pagination below
          }
        }
        return paginateAndFilterUniversities(fallbackCatalog, params);
      },
      { ttlMs: 15 * 60 * 1000, staleWhileRevalidate: true, persistSession: true }
    );
  },

  /**
   * Lazy-loads full university details (courses, fee structure, hostel & placement stats) on demand.
   */
  async fetchUniversityDetails(id: string, fallbackUni?: University | null): Promise<University | null> {
    const cleanId = (id || '').trim();
    if (!cleanId) return fallbackUni || null;

    return fetchWithCacheAndDedup(
      `uni_detail:${cleanId}`,
      async (signal) => {
        if (typeof fetch !== 'undefined') {
          try {
            const res = await fetch(`/api/universities/${encodeURIComponent(cleanId)}/details`, { signal });
            if (res.ok) {
              const payload = await res.json();
              if (payload?.success && payload.university) {
                return payload.university as University;
              }
            }
          } catch {
            // Fallback below
          }
        }
        return fallbackUni || null;
      },
      { ttlMs: 15 * 60 * 1000, staleWhileRevalidate: true, persistSession: true }
    );
  },

  async fetchUniversities(): Promise<University[] | null> {
    if (memoryCachedRawRows && memoryCachedRawRows.length > 0) {
      return memoryCachedRawRows as any[];
    }
    if (typeof fetch !== 'undefined') {
      try {
        const res = await fetch('/api/supabase/universities');
        if (res.ok) {
          const payload = await res.json();
          if (Array.isArray(payload?.universities) && payload.universities.length > 0) {
            memoryCachedRawRows = payload.universities;
            return payload.universities as any[];
          }
        }
      } catch {
        // fallback below
      }
    }

    const client = getSupabase();
    if (!client) {
      const custom = localStorage.getItem(BACKUP_KEYS.CUSTOM_UNIVERSITIES);
      return custom ? JSON.parse(custom) : null;
    }

    try {
      const { data, error } = await client
        .from('universities')
        .select('id,name,location,country,ranking,tuition_fee,scholarship_info,courses,highlights,logo_url')
        .limit(1500);
      if (error || !data || data.length === 0) {
        const custom = localStorage.getItem(BACKUP_KEYS.CUSTOM_UNIVERSITIES);
        return custom ? JSON.parse(custom) : null;
      }
      return data as any[];
    } catch {
      const custom = localStorage.getItem(BACKUP_KEYS.CUSTOM_UNIVERSITIES);
      return custom ? JSON.parse(custom) : null;
    }
  },

  invalidateUniversityCaches(): void {
    clearApiCache('uni_');
    if (typeof window !== 'undefined' && typeof sessionStorage !== 'undefined') {
      try {
        sessionStorage.removeItem('unikhoj_merged_universities_session_v3');
        sessionStorage.removeItem('unikhoj_merged_universities_session_v4');
      } catch {
        // ignore
      }
    }
  },

  /**
   * Real-time Supabase subscription (`supabase.channel()`) for `public.universities`
   * so database-level inserts, updates, or featured status changes trigger immediate cache invalidation and UI re-sync.
   */
  subscribeToRealtimeUniversities(
    onEvent: (event: {
      eventType: 'INSERT' | 'UPDATE' | 'DELETE' | string;
      newRow: any;
      oldRow: any;
    }) => void
  ): () => void {
    const channel = supabase
      .channel('public-universities-live-sync')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'universities'
        },
        (payload: any) => {
          this.invalidateUniversityCaches();
          const eventType = payload.eventType || payload.event || 'UPDATE';
          const newRow = payload.new || null;
          const oldRow = payload.old || null;
          if (newRow && memoryCachedRawRows) {
            const idx = memoryCachedRawRows.findIndex(
              (r) => String(r.id) === String(newRow.id)
            );
            if (idx >= 0) {
              memoryCachedRawRows[idx] = { ...memoryCachedRawRows[idx], ...newRow };
            } else if (eventType === 'INSERT') {
              memoryCachedRawRows.unshift(newRow);
            }
          }
          onEvent({ eventType, newRow, oldRow });
        }
      )
      .subscribe((status: string) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          supabase.removeChannel(channel).catch(() => {});
        }
      });

    return () => {
      supabase.removeChannel(channel).catch(() => {});
    };
  },

  async upsertUniversity(uni: Partial<University>): Promise<{ success: boolean; error?: string }> {
    this.invalidateUniversityCaches();
    const client = getSupabase();
    const id = uni.id || `uni-${Date.now()}`;
    const isFeaturedFlag = Boolean(uni.isFeatured === true || (uni as any).is_featured === true);
    const resolvedCountryCode = String(uni.countryCode || (uni.country && uni.country.toLowerCase() !== 'india' ? uni.country : 'IN')).toUpperCase();
    const isIntl = resolvedCountryCode !== 'IN';
    const payload: Record<string, any> = {
      id,
      name: uni.name || 'University Name',
      location: uni.city || (uni as any).location || (isIntl ? '' : 'India'),
      state: uni.state || (isIntl ? '' : 'Punjab'),
      country: uni.countryName || uni.country || 'India',
      country_code: resolvedCountryCode === 'UK' ? 'GB' : resolvedCountryCode,
      country_name: uni.countryName || uni.country || 'India',
      ranking_type: uni.rankingType || (isIntl ? 'QS' : 'NIRF'),
      ranking_value: uni.rankingValue ?? uni.nirfRanking ?? null,
      currency: uni.currency || (isIntl ? 'USD' : 'INR'),
      yearly_fee_min: uni.yearlyFeeMin ?? null,
      yearly_fee_max: uni.yearlyFeeMax ?? null,
      yearly_fee_display: uni.yearlyFeeDisplay ?? uni.tuitionFeeText ?? null,
      status: uni.publishStatus || 'published',
      website: uni.officialWebsite || (uni as any).website || 'https://www.unikhoj.com',
      courses: uni.courses || [],
      fee_structure: (uni as any).fee_structure || {},
      rankings: (uni as any).rankings || {},
      accredition: uni.naacGrade || (uni as any).accredition || (isIntl ? 'QS Listed' : 'NAAC A+'),
      tu_equivalence_recognized: uni.nepalSupport?.equivalenceSupport ?? !isIntl,
      nepal_student_association: Boolean(uni.nepalSupport?.nepaliAssociation),
      is_verified: true,
      is_featured: isFeaturedFlag
    };

    // Save custom university locally
    try {
      const existing: any[] = JSON.parse(localStorage.getItem(BACKUP_KEYS.CUSTOM_UNIVERSITIES) || '[]');
      const index = existing.findIndex(u => u.id === id);
      if (index >= 0) existing[index] = { ...existing[index], ...payload, isFeatured: isFeaturedFlag };
      else existing.unshift({ ...payload, isFeatured: isFeaturedFlag });
      localStorage.setItem(BACKUP_KEYS.CUSTOM_UNIVERSITIES, JSON.stringify(existing));
    } catch (e) {
      console.warn(e);
    }

    if (!client) return { success: true };

    try {
      const { error } = await client.from('universities').upsert(payload);
      if (error) {
        const { is_featured: _omit, ...fallbackPayload } = payload;
        const retry = await client.from('universities').upsert(fallbackPayload);
        if (retry.error) return { success: false, error: retry.error.message };
      }
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message };
    }
  },

  async deleteUniversity(id: string): Promise<{ success: boolean }> {
    this.invalidateUniversityCaches();
    const client = getSupabase();
    try {
      const existing: any[] = JSON.parse(localStorage.getItem(BACKUP_KEYS.CUSTOM_UNIVERSITIES) || '[]');
      const updated = existing.filter(u => u.id !== id);
      localStorage.setItem(BACKUP_KEYS.CUSTOM_UNIVERSITIES, JSON.stringify(updated));
    } catch (e) {
      console.warn(e);
    }

    if (!client) return { success: true };

    try {
      await client.from('universities').delete().eq('id', id);
      return { success: true };
    } catch {
      return { success: true };
    }
  },

  async fetchScholarships(): Promise<Scholarship[] | null> {
    const client = getSupabase();
    if (!client) {
      const custom = localStorage.getItem(BACKUP_KEYS.CUSTOM_SCHOLARSHIPS);
      return custom ? JSON.parse(custom) : null;
    }

    return fetchWithCacheAndDedup(
      'scholarships_catalog_list',
      async () => {
        try {
          const { data, error } = await client
            .from('scholarships')
            .select('*');
          if (error || !data || data.length === 0) {
            const custom = localStorage.getItem(BACKUP_KEYS.CUSTOM_SCHOLARSHIPS);
            return custom ? JSON.parse(custom) : null;
          }
      return data.map((row: any) => ({
        id: row.id || `sch-${Date.now()}`,
        title: row.title || 'Scholarship Grant',
        provider: row.provider || 'Embassy of India',
        providerLogoUrl:
          row.provider_logo_url ||
          row.providerLogoUrl ||
          'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=120&q=80',
        fundingAmount: row.grant_amount || row.fundingAmount || '100% Tuition Waiver',
        coverageSummary:
          row.coverage_summary ||
          row.coverageSummary ||
          row.grant_amount ||
          'Full or partial tuition waiver for verified Nepali students.',
        eligibilityCriteria: Array.isArray(row.eligibility_criteria)
          ? row.eligibility_criteria
          : Array.isArray(row.eligibilityCriteria)
          ? row.eligibilityCriteria
          : ['Nepali Citizenship required', 'Minimum 60% in Class 12 / NEB +2'],
        applicationOpeningDate: row.application_opening_date || '2026-01-15',
        applicationClosingDate: row.deadline || row.applicationClosingDate || '2026-12-31',
        status: row.is_active === false ? 'Closed' : (row.status || 'Open Now'),
        requiredDocuments: Array.isArray(row.required_documents)
          ? row.required_documents
          : ['SEE & Class 12 Transcripts', 'Nepali Citizenship Certificate / Passport'],
        applicationProcessSteps: Array.isArray(row.application_process_steps)
          ? row.application_process_steps
          : ['Register online on official portal', 'Upload verified NEB transcripts'],
        applicableUniversities: Array.isArray(row.applicable_universities)
          ? row.applicable_universities
          : ['All Partner Indian Universities'],
        officialLink: row.official_portal_url || row.officialLink || 'https://www.indembkathmandu.gov.in',
        targetCountry: row.target_country || 'India',
        degreeLevels: Array.isArray(row.degree_levels) ? row.degree_levels : ['Undergraduate', 'Postgraduate'],
        fundingType: row.funding_type || 'Full Scholarship',
        publishStatus: 'published'
      })) as unknown as Scholarship[];
        } catch {
          const custom = localStorage.getItem(BACKUP_KEYS.CUSTOM_SCHOLARSHIPS);
          return custom ? JSON.parse(custom) : null;
        }
      },
      { ttlMs: 15 * 60 * 1000, staleWhileRevalidate: true, persistSession: true }
    );
  },

  async upsertScholarship(scholarship: Partial<Scholarship>): Promise<{ success: boolean; error?: string }> {
    const client = getSupabase();
    const id = scholarship.id || `sch-${Date.now()}`;
    const payload = {
      id,
      title: scholarship.title || 'Scholarship Grant',
      type_compex_iccr_saarc: (scholarship as any).type_compex_iccr_saarc || (scholarship.title?.includes('COMPEX') ? 'COMPEX' : scholarship.title?.includes('ICCR') ? 'ICCR' : 'SAARC'),
      provider: scholarship.provider || 'Embassy of India',
      deadline: scholarship.applicationClosingDate || new Date(Date.now() + 86400000 * 60).toISOString().split('T')[0],
      eligibility_criteria: scholarship.eligibilityCriteria || [],
      grant_amount: scholarship.fundingAmount || '100% Tuition + Living Stipend',
      official_portal_url: (scholarship as any).official_portal_url || scholarship.officialLink || 'https://www.indembkathmandu.gov.in',
      is_active: true
    };

    // Save custom scholarship locally
    try {
      const existing: any[] = JSON.parse(localStorage.getItem(BACKUP_KEYS.CUSTOM_SCHOLARSHIPS) || '[]');
      const index = existing.findIndex(s => s.id === id);
      if (index >= 0) existing[index] = { ...existing[index], ...payload };
      else existing.unshift(payload);
      localStorage.setItem(BACKUP_KEYS.CUSTOM_SCHOLARSHIPS, JSON.stringify(existing));
    } catch (e) {
      console.warn(e);
    }

    if (!client) return { success: true };

    try {
      const { error } = await client.from('scholarships').upsert(payload);
      if (error) return { success: false, error: error.message };
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message };
    }
  },

  async deleteScholarship(id: string): Promise<{ success: boolean }> {
    const client = getSupabase();
    try {
      const existing: any[] = JSON.parse(localStorage.getItem(BACKUP_KEYS.CUSTOM_SCHOLARSHIPS) || '[]');
      const updated = existing.filter(s => s.id !== id);
      localStorage.setItem(BACKUP_KEYS.CUSTOM_SCHOLARSHIPS, JSON.stringify(updated));
    } catch (e) {
      console.warn(e);
    }

    if (!client) return { success: true };

    try {
      await client.from('scholarships').delete().eq('id', id);
      return { success: true };
    } catch {
      return { success: true };
    }
  }
};

// ==============================================================================
// ==============================================================================
// 6. STUDENT PROFILE, AVATAR UPLOAD & LEAD-TO-ACCOUNT AUTO-SYNC SERVICE
// ==============================================================================
export const studentService = {
  /**
   * Uploads a student avatar image (JPG/PNG/WebP) to the Supabase `avatars` storage bucket,
   * persists `avatar_url` to `profiles` and Supabase Auth metadata, and returns the URL.
   */
  async uploadAvatar(
    file: File,
    student: UserAccount
  ): Promise<{ success: boolean; avatarUrl: string; error?: string }> {
    const client = getSupabase();

    // Generate immediate data-URL preview/fallback so avatar renders 100% reliably
    const readAsDataUrl = (f: File): Promise<string> =>
      new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image file'));
        reader.readAsDataURL(f);
      });

    let resolvedUrl = '';
    try {
      resolvedUrl = await readAsDataUrl(file);
    } catch {
      resolvedUrl = student.avatar || '';
    }

    if (client) {
      try {
        const ext = (file.name.split('.').pop() || 'webp').toLowerCase().replace(/[^a-z0-9]/g, '');
        const cleanId = (student.id || student.email || 'student').replace(/[^a-zA-Z0-9_-]/g, '_');
        const filePath = `${cleanId}/avatar-${Date.now()}.${ext}`;

        const { data: uploadData, error: uploadError } = await client.storage
          .from('avatars')
          .upload(filePath, file, {
            cacheControl: '3600',
            upsert: true,
            contentType: file.type || 'image/webp'
          });

        if (!uploadError && uploadData?.path) {
          const { data: pubData } = client.storage.from('avatars').getPublicUrl(uploadData.path);
          if (pubData?.publicUrl) {
            resolvedUrl = pubData.publicUrl;
          }
        }
      } catch {
        // Fallback to data-URL if Supabase storage bucket is private or not yet provisioned
      }
    }

    const updatedStudent: UserAccount = {
      ...student,
      avatar: resolvedUrl
    };
    await this.syncStudentProfile(updatedStudent);

    return {
      success: Boolean(resolvedUrl),
      avatarUrl: resolvedUrl
    };
  },

  /**
   * Reads the authenticated user's own row from public.students_profile keyed strictly by auth.uid().
   * Never throws or blocks login on RLS/network errors.
   */
  async fetchProfileByAuthId(authUserId: string): Promise<Partial<UserAccount> | null> {
    const client = getSupabase();
    const uid = String(authUserId || '').trim();
    if (!client || !uid) return null;

    try {
      const { data: sessionData } = await client.auth.getSession();
      if (!sessionData?.session?.user?.id || sessionData.session.user.id !== uid) {
        return null;
      }

      const { data, error } = await client
        .from('students_profile')
        .select('id, full_name, email, phone, city_in_nepal, address, qualification, course_interest, is_verified')
        .eq('id', uid)
        .maybeSingle();

      if (error) {
        logAuthError('students_profile_select', error);
        return null;
      }
      if (!data) return null;

      return {
        id: data.id,
        name: data.full_name || undefined,
        email: data.email || undefined,
        phone: data.phone || undefined,
        cityInNepal: data.city_in_nepal || data.address || undefined,
        address: data.address || data.city_in_nepal || undefined,
        qualification: data.qualification || undefined,
        currentEducation: data.qualification || undefined,
        courseInterest: data.course_interest || undefined,
        isVerified: Boolean(data.is_verified)
      };
    } catch (err) {
      logAuthError('students_profile_select_exception', err);
      return null;
    }
  },

  /**
   * Syncs and upserts the student's profile into Supabase `students_profile` (keyed by auth.uid(), onConflict: 'id'),
   * `auth.users` metadata, and backend `/api/auth/register-student` without duplicate-key errors or blocking login.
   */
  async syncStudentProfile(student: UserAccount, syncToLeadTable = true) {
    const client = getSupabase();
    const cleanEmail = normalizeAuthEmail(student.email || '');
    const resolvedCity = (student.address || student.cityInNepal || '').trim();
    const resolvedQualification = (student.qualification || student.currentEducation || '').trim();
    const resolvedCourse = (student.courseInterest || student.savedMatchProfile?.preferredDegree || '').trim();

    const normalizedStudent: UserAccount = {
      ...student,
      email: cleanEmail || student.email,
      cityInNepal: resolvedCity,
      address: resolvedCity,
      currentEducation: resolvedQualification,
      qualification: resolvedQualification,
      courseInterest: resolvedCourse,
      isProfileComplete: Boolean(
        student.name && resolvedCity && resolvedQualification && resolvedCourse
      )
    };

    if (typeof localStorage !== 'undefined' && normalizedStudent.id) {
      writeScopedUserCache(
        localStorage,
        SCOPED_USER_PROFILE_PREFIX,
        normalizedStudent.id,
        normalizedStudent
      );
    }

    // Sync to backend student registry using HttpOnly session cookie (plus memory Bearer fallback)
    try {
      const sessionToken = getStudentSessionToken();
      await fetch('/api/auth/register-student', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {})
        },
        body: JSON.stringify({
          id: normalizedStudent.id,
          userIdCode: normalizedStudent.userIdCode,
          name: normalizedStudent.name,
          email: normalizedStudent.email,
          phone: normalizedStudent.phone,
          address: normalizedStudent.address,
          cityInNepal: normalizedStudent.cityInNepal,
          qualification: normalizedStudent.qualification,
          currentQualification: normalizedStudent.qualification,
          courseInterest: normalizedStudent.courseInterest,
          targetDegree: normalizedStudent.courseInterest,
          avatar: normalizedStudent.avatar,
          savedUniversityIds: normalizedStudent.savedUniversityIds || [],
          savedScholarshipIds: normalizedStudent.savedScholarshipIds || [],
          savedMatchProfile: normalizedStudent.savedMatchProfile,
          last_visit_date: normalizedStudent.last_visit_date,
          current_streak: normalizedStudent.current_streak,
          unlocked_rewards: normalizedStudent.unlocked_rewards || [],
          syncToLeadTable
        })
      }).catch(() => {});
    } catch {
      // non-blocking
    }

    if (!client) return { synced: false, localSaved: true, profile: normalizedStudent };

    try {
      // 1. Wait for an active authenticated session (auth.uid()) before touching protected Supabase tables
      const { data: sessionData, error: sessionErr } = await client.auth.getSession();
      if (sessionErr) {
        logAuthError('syncStudentProfile_getSession', sessionErr);
        return { synced: false, localSaved: true, profile: normalizedStudent };
      }
      const authUser = sessionData?.session?.user;
      if (!authUser?.id) {
        return { synced: false, localSaved: true, profile: normalizedStudent };
      }

      const authUid = authUser.id;
      const syncedWithAuthId: UserAccount = {
        ...normalizedStudent,
        id: authUid,
        email: cleanEmail || normalizeAuthEmail(authUser.email || '')
      };

      // 2. Safely upsert profile row into public.students_profile keyed strictly by auth.uid()
      // (role & is_verified are intentionally omitted so privilege-escalation triggers keep them server-managed)
      const { error: upsertError } = await client.from('students_profile').upsert(
        {
          id: authUid,
          full_name: syncedWithAuthId.name || syncedWithAuthId.email.split('@')[0],
          email: syncedWithAuthId.email,
          phone: syncedWithAuthId.phone || '',
          city_in_nepal: syncedWithAuthId.cityInNepal || '',
          address: syncedWithAuthId.address || '',
          qualification: syncedWithAuthId.qualification || '',
          course_interest: syncedWithAuthId.courseInterest || '',
          updated_at: new Date().toISOString()
        },
        { onConflict: 'id' }
      );
      if (upsertError) {
        logAuthError('students_profile_upsert', upsertError);
      }

      // 3. Update Supabase Auth user_metadata for instant session hydration
      const { error: metaErr } = await client.auth.updateUser({
        data: {
          full_name: syncedWithAuthId.name,
          phone: syncedWithAuthId.phone,
          city: syncedWithAuthId.cityInNepal,
          address: syncedWithAuthId.address,
          city_in_nepal: syncedWithAuthId.cityInNepal,
          qualification: syncedWithAuthId.qualification,
          target_course: syncedWithAuthId.courseInterest,
          course_interest: syncedWithAuthId.courseInterest,
          avatar_url: syncedWithAuthId.avatar || '',
          saved_university_ids: syncedWithAuthId.savedUniversityIds || [],
          saved_scholarship_ids: syncedWithAuthId.savedScholarshipIds || [],
          saved_match_profile: syncedWithAuthId.savedMatchProfile || null,
          last_visit_date: syncedWithAuthId.last_visit_date || '',
          current_streak: syncedWithAuthId.current_streak || 1,
          unlocked_rewards: syncedWithAuthId.unlocked_rewards || []
        }
      });
      if (metaErr) {
        logAuthError('updateUser_metadata', metaErr);
      }

      // 4. Non-blocking feature log (errors never block login or profile save)
      void client
        .from('feature_logs')
        .insert([
          {
            feature_name: 'Student Profile Saved',
            action_details: `${syncedWithAuthId.name} (${syncedWithAuthId.phone} | ${syncedWithAuthId.email}) — ${syncedWithAuthId.address} | ${syncedWithAuthId.qualification} -> ${syncedWithAuthId.courseInterest}`,
            compared_universities: [
              syncedWithAuthId.qualification || '',
              syncedWithAuthId.courseInterest || '',
              syncedWithAuthId.address || ''
            ]
          }
        ])
        .then(({ error: logErr }) => {
          if (logErr) logAuthError('feature_logs_insert', logErr);
        });

      return { synced: !upsertError, localSaved: true, profile: syncedWithAuthId };
    } catch (err) {
      logAuthError('syncStudentProfile_exception', err);
      return { synced: false, localSaved: true, profile: normalizedStudent };
    }
  },

  /**
   * Dynamically fetches the student's actual persisted profile, applications, saved universities,
   * saved scholarships, and verification documents from Supabase & backend.
   */
  async fetchStudentDashboardData(student: UserAccount): Promise<{
    profile: Partial<UserAccount> | null;
    applications: AdmissionInquiry[];
  }> {
    const client = getSupabase();
    const cleanEmail = (student.email || '').trim().toLowerCase();
    if (!cleanEmail) {
      return { profile: null, applications: [] };
    }

    let fetchedProfile: Partial<UserAccount> | null = null;
    const fetchedApplications: AdmissionInquiry[] = [];

    try {
      // 1. Fetch persisted profile from authenticated backend endpoint
      const sessionToken = getStudentSessionToken();
      const res = await fetch(`/api/student/profile?email=${encodeURIComponent(cleanEmail)}`, {
        credentials: 'include',
        headers: sessionToken ? { Authorization: `Bearer ${sessionToken}` } : undefined
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.profile) {
          const p = data.profile;
          const rawSavedUnis = Array.isArray(p.saved_university_ids)
            ? p.saved_university_ids
            : Array.isArray(p.savedUniversityIds)
            ? p.savedUniversityIds
            : [];
          const rawSavedSchs = Array.isArray(p.saved_scholarship_ids)
            ? p.saved_scholarship_ids
            : Array.isArray(p.savedScholarshipIds)
            ? p.savedScholarshipIds
            : [];
          fetchedProfile = {
            name: p.full_name || p.name || student.name,
            phone: p.phone ?? student.phone,
            address: p.city || p.address || student.address,
            cityInNepal: p.city || p.cityInNepal || p.address || student.cityInNepal,
            qualification: p.qualification || student.qualification,
            currentEducation: p.qualification || student.currentEducation,
            courseInterest: p.target_course || p.courseInterest || student.courseInterest,
            avatar: p.avatar_url || p.avatar || student.avatar,
            savedUniversityIds: rawSavedUnis,
            savedScholarshipIds: rawSavedSchs,
            savedMatchProfile:
              (p.savedMatchProfile && typeof p.savedMatchProfile === 'object'
                ? p.savedMatchProfile
                : p.saved_match_profile && typeof p.saved_match_profile === 'object'
                ? p.saved_match_profile
                : undefined),
            last_visit_date: p.last_visit_date || student.last_visit_date,
            current_streak:
              typeof p.current_streak === 'number' && p.current_streak > 0
                ? p.current_streak
                : student.current_streak,
            unlocked_rewards: Array.isArray(p.unlocked_rewards)
              ? p.unlocked_rewards
              : student.unlocked_rewards
          };
        }
      }
    } catch {
      // ignore
    }

    // Fetch backend-scoped applications strictly for this authenticated student
    try {
      const sessionToken = getStudentSessionToken();
      const appRes = await fetch('/api/applications', {
        credentials: 'include',
        headers: sessionToken ? { Authorization: `Bearer ${sessionToken}` } : undefined
      });
      if (appRes.ok) {
        const appJson = await appRes.json().catch(() => null);
        if (Array.isArray(appJson?.applications)) {
          const seenIds = new Set(fetchedApplications.map((a) => a.id.toUpperCase()));
          for (const item of appJson.applications) {
            if (!item || !item.id) continue;
            const upper = String(item.id).toUpperCase();
            if (!seenIds.has(upper) && !isLegacyMockInquiry(item, cleanEmail, student.name)) {
              seenIds.add(upper);
              fetchedApplications.push(item as AdmissionInquiry);
            }
          }
        }
      }
    } catch {
      // ignore
    }

    // Also check strictly user-scoped local cache for this exact userId (never unscoped global cache)
    if (typeof localStorage !== 'undefined' && student.id) {
      const scopedRows =
        readScopedUserCache<OnlineAdmissionApplicationPayload[]>(
          localStorage,
          SCOPED_USER_APPS_PREFIX,
          student.id
        ) || [];
      const seenIds = new Set(fetchedApplications.map((a) => a.id.toUpperCase()));
      for (const row of scopedRows) {
        const matchesUser =
          (row.user_id && row.user_id === student.id) ||
          (!row.user_id && (row.email || '').trim().toLowerCase() === cleanEmail);
        if (!matchesUser) continue;
        const mapped = mapOnlineAdmissionRowToInquiry(row);
        if (!seenIds.has(mapped.id.toUpperCase()) && !isLegacyMockInquiry(mapped, cleanEmail, student.name)) {
          seenIds.add(mapped.id.toUpperCase());
          fetchedApplications.push(mapped);
        }
      }
    }

    if (!client) {
      return { profile: fetchedProfile, applications: fetchedApplications };
    }

    try {
      // 2. Fetch student's online admission applications strictly scoped by user_id (UUID) or email
      let appQuery = client
        .from('online_admission_applications')
        .select('*')
        .order('created_at', { ascending: false });
      if (isValidUuid(student.id)) {
        appQuery = appQuery.eq('user_id', student.id);
      } else {
        appQuery = appQuery.ilike('email', cleanEmail);
      }
      const { data: appRows } = await appQuery;

      if (Array.isArray(appRows)) {
        const seenIds = new Set(fetchedApplications.map((a) => a.id.toUpperCase()));
        for (const row of appRows) {
          const mapped = mapOnlineAdmissionRowToInquiry(row);
          if (
            !seenIds.has(mapped.id.toUpperCase()) &&
            !isLegacyMockInquiry(mapped, cleanEmail, student.name)
          ) {
            seenIds.add(mapped.id.toUpperCase());
            fetchedApplications.push(mapped);
          }
        }
      }
    } catch {
      // ignore
    }

    return {
      profile: fetchedProfile,
      applications: fetchedApplications
    };
  },

  /**
   * Uploads a verification document (Marksheet, Transcript, Citizenship/Passport)
   * through the server-validated private `student-documents` bucket and returns a short-lived signed URL.
   */
  async uploadVerificationDocument(
    file: File,
    student: UserAccount,
    docType: string
  ): Promise<{ fileName: string; fileSize: string; fileUrl?: string; storagePath?: string }> {
    const allowedMimes = new Set(['application/pdf', 'image/jpeg', 'image/png']);
    const maxBytes = 5 * 1024 * 1024;
    if (file.size > maxBytes) {
      throw new Error('File exceeds the 5 MB maximum size limit.');
    }
    if (file.type && !allowedMimes.has(file.type.toLowerCase())) {
      throw new Error('Only PDF, JPEG, and PNG documents are allowed.');
    }

    const sizeKB = Math.max(1, Math.round(file.size / 1024));
    const formattedSize = sizeKB > 1024 ? `${(sizeKB / 1024).toFixed(1)} MB` : `${sizeKB} KB`;

    const base64Data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read selected file.'));
      reader.readAsDataURL(file);
    });

    const sessionToken = getStudentSessionToken();
    const res = await fetch('/api/documents/upload', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {})
      },
      body: JSON.stringify({
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        base64Data,
        docType
      })
    });

    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      throw new Error(data?.error || 'Unable to upload verification document securely.');
    }

    featureLogService
      .logFeatureActivity({
        feature_name: 'Student Verification Document Uploaded',
        action_details: `${student.name} uploaded ${docType} (${formattedSize})`,
        compared_universities: [docType]
      })
      .catch(() => {});

    return {
      fileName: file.name,
      fileSize: formattedSize,
      fileUrl: data.signedUrl || '',
      storagePath: data.storagePath || ''
    };
  },

  /**
   * Requests a short-lived signed URL for an authorized private document in `student-documents`.
   */
  async getDocumentSignedUrl(storagePath: string): Promise<string | null> {
    if (!storagePath) return null;
    try {
      const sessionToken = getStudentSessionToken();
      const res = await fetch('/api/documents/signed-url', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {})
        },
        body: JSON.stringify({ storagePath })
      });
      if (!res.ok) return null;
      const data = await res.json().catch(() => null);
      return data?.signedUrl || null;
    } catch {
      return null;
    }
  },

  async backupApplication(studentId: string, inquiry: AdmissionInquiry) {
    return inquiryService.submitAdmissionInquiry({
      full_name: inquiry.studentName,
      phone: inquiry.studentPhone,
      email: inquiry.studentEmail,
      percentage_gpa: inquiry.marksPercentage ? `${inquiry.marksPercentage}%` : '',
      target_course: inquiry.selectedCourseName || 'General Program',
      target_university: inquiry.selectedUniversityName || inquiry.selectedUniversityId || 'Direct Admission',
      source_feature: 'Admission Assistance',
      message: inquiry.counselorNotes || '',
      status: inquiry.status
    });
  },

  async backupComparison(studentId: string, universityIds: string[]) {
    return featureLogService.logFeatureActivity({
      feature_name: 'Compare Universities',
      action_details: `Student saved comparison of ${universityIds.length} universities`,
      compared_universities: universityIds
    });
  }
};

export const universityService = {
  async fetchUniversitiesFromCloud(): Promise<University[] | null> {
    return catalogService.fetchUniversities();
  },

  async seedLocalLibraryToSupabase(universities: University[], scholarships: Scholarship[]) {
    const client = getSupabase();
    if (!client) return { success: false, message: 'Cloud database is not configured with live credentials.' };

    try {
      const uniPayload = universities.map(u => ({
        id: u.id,
        name: u.name,
        location: u.city,
        state: u.state,
        website: u.officialWebsite,
        courses: u.courses,
        accredition: u.naacGrade,
        tu_equivalence_recognized: u.nepalSupport?.equivalenceSupport ?? true,
        nepal_student_association: Boolean(u.nepalSupport?.nepaliAssociation)
      }));

      const { error: uniError } = await client.from('universities').upsert(uniPayload);
      if (uniError) return { success: false, message: uniError.message };

      const schPayload = scholarships.map(s => ({
        id: s.id,
        title: s.title,
        type_compex_iccr_saarc: s.title.includes('COMPEX') ? 'COMPEX' : s.title.includes('ICCR') ? 'ICCR' : 'SAARC',
        provider: s.provider,
        deadline: s.applicationClosingDate,
        eligibility_criteria: s.eligibilityCriteria,
        grant_amount: s.fundingAmount
      }));

      const { error: schError } = await client.from('scholarships').upsert(schPayload);
      if (schError) return { success: false, message: schError.message };

      return { success: true, message: 'All local universities & scholarships synced to cloud database successfully!' };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Cloud backup failed' };
    }
  }
};
