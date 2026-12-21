/**
 * Pure helpers to sanitize backend/auth/database messages before displaying them
 * anywhere in the UniKhoj frontend UI, ensuring internal infrastructure names
 * (such as Supabase, GoTrue, PostgREST, or raw SQL/JWT codes) never leak to users.
 */

export type AuthErrorMode =
  | 'signin'
  | 'signup'
  | 'forgot_password'
  | 'otp'
  | 'reset_password';

export type AuthErrorCode =
  | 'invalid_credentials'
  | 'email_not_confirmed'
  | 'email_exists'
  | 'weak_password'
  | 'rate_limited'
  | 'invalid_otp'
  | 'email_send_failed'
  | 'network_error'
  | 'unknown';

export const AUTH_ERROR_MESSAGES = {
  INVALID_CREDENTIALS: 'Invalid email or password. Please try again.',
  EMAIL_NOT_CONFIRMED: 'Please verify your email address before signing in.',
  EMAIL_EXISTS: 'An account with this email already exists. Please sign in instead.',
  OTP_INVALID: 'The 6-digit verification code is incorrect. Please check the latest email and try again.',
  OTP_EXPIRED: 'This verification code has expired. Please request a new 6-digit code.',
  RATE_LIMITED_OTP: 'Too many OTP requests were sent. Please wait 60 seconds before retrying.',
  RATE_LIMITED_GENERIC: 'Too many attempts detected. Please wait 60 seconds before trying again.',
  NETWORK_ERROR: 'Connection error. Please try again in a moment.'
} as const;

const PROVIDER_JARGON_REGEX =
  /\b(supabase|gotrue|postgrest|pgrst\d*|postgres(?:ql)?|row-level security|rls policy|authapierror)\b/i;

/**
 * Normalizes emails consistently across Sign Up, Sign In, and Password Recovery.
 */
export function normalizeAuthEmail(email: string): string {
  return String(email || '').trim().toLowerCase();
}

/**
 * Extracts a safe string message/code from an unknown auth error value.
 */
function extractErrorParts(rawError: unknown): { message: string; code: string; status: number | null } {
  if (typeof rawError === 'string') {
    return { message: rawError.trim(), code: '', status: null };
  }
  if (rawError && typeof rawError === 'object') {
    const obj = rawError as { message?: unknown; error?: unknown; code?: unknown; status?: unknown };
    const message =
      typeof obj.message === 'string'
        ? obj.message.trim()
        : typeof obj.error === 'string'
        ? obj.error.trim()
        : '';
    const code = typeof obj.code === 'string' ? obj.code.trim().toLowerCase() : '';
    const status = typeof obj.status === 'number' ? obj.status : null;
    return { message, code, status };
  }
  return { message: '', code: '', status: null };
}

/**
 * Detects duplicate-email / already-registered errors across Supabase Auth,
 * backend HTTP 409 responses, and sanitized UI messages.
 */
export function isDuplicateAuthError(rawError: unknown): boolean {
  const { message, code, status } = extractErrorParts(rawError);
  if (status === 409) return true;
  if (
    code === 'email_exists' ||
    code === 'user_already_exists' ||
    code === 'email_already_exists' ||
    code === '23505'
  ) {
    return true;
  }
  const lower = message.toLowerCase();
  return (
    lower.includes('user already registered') ||
    lower.includes('already registered') ||
    lower.includes('already exists') ||
    lower.includes('email already in use') ||
    lower.includes('duplicate key value')
  );
}

/**
 * Detects Supabase Auth's silent/obfuscated duplicate-email signup response
 * when email confirmations are enabled (empty `identities` array).
 */
export function isDuplicateAuthResponse(
  data: { user?: { identities?: unknown } | null } | null | undefined
): boolean {
  return Boolean(
    data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0
  );
}

/**
 * Classifies an authentication error accurately without collapsing everything into
 * "Incorrect password."
 */
export function classifyAuthError(
  rawError: unknown,
  mode: AuthErrorMode = 'signin'
): { code: AuthErrorCode; message: string } {
  const { message, code, status } = extractErrorParts(rawError);
  const lower = message.toLowerCase();

  if (isDuplicateAuthError(rawError)) {
    return {
      code: 'email_exists',
      message: AUTH_ERROR_MESSAGES.EMAIL_EXISTS
    };
  }

  if (
    code === 'email_not_confirmed' ||
    lower.includes('email not confirmed') ||
    lower.includes('not verified') ||
    lower.includes('verify your email address')
  ) {
    return {
      code: 'email_not_confirmed',
      message: AUTH_ERROR_MESSAGES.EMAIL_NOT_CONFIRMED
    };
  }

  if (
    code === 'invalid_credentials' ||
    code === 'invalid_grant' ||
    lower.includes('invalid login credentials') ||
    lower.includes('invalid_credentials') ||
    lower.includes('invalid email or password') ||
    lower.includes('incorrect email or password') ||
    lower.includes('wrong password') ||
    lower.includes('invalid password')
  ) {
    return {
      code: 'invalid_credentials',
      message: AUTH_ERROR_MESSAGES.INVALID_CREDENTIALS
    };
  }

  if (
    code === 'weak_password' ||
    lower.includes('password should be at least') ||
    lower.includes('weak password')
  ) {
    return {
      code: 'weak_password',
      message: 'Password must be at least 8 characters and include 1 uppercase, 1 lowercase, and 1 number.'
    };
  }

  if (
    status === 429 ||
    code === 'over_email_send_rate_limit' ||
    code === 'over_request_rate_limit' ||
    lower.includes('rate limit') ||
    lower.includes('too many requests') ||
    lower.includes('too many attempts') ||
    lower.includes('over_email_send_rate_limit')
  ) {
    const isEmailRateLimit =
      code === 'over_email_send_rate_limit' ||
      lower.includes('over_email_send_rate_limit') ||
      lower.includes('email rate limit') ||
      lower.includes('for security purposes, you can only request this after');
    return {
      code: 'rate_limited',
      message: isEmailRateLimit
        ? AUTH_ERROR_MESSAGES.RATE_LIMITED_OTP
        : AUTH_ERROR_MESSAGES.RATE_LIMITED_GENERIC
    };
  }

  if (
    code === 'otp_expired' ||
    lower.includes('otp_expired') ||
    lower.includes('token has expired') ||
    lower.includes('code has expired') ||
    lower.includes('expired otp')
  ) {
    return {
      code: 'invalid_otp',
      message: AUTH_ERROR_MESSAGES.OTP_EXPIRED
    };
  }

  if (
    lower.includes('invalid otp') ||
    lower.includes('invalid token') ||
    lower.includes('invalid verification code') ||
    lower.includes('token is invalid')
  ) {
    return {
      code: 'invalid_otp',
      message: AUTH_ERROR_MESSAGES.OTP_INVALID
    };
  }

  if (
    lower.includes('error sending confirmation email') ||
    lower.includes('error sending recovery email') ||
    lower.includes('error sending magic link') ||
    lower.includes('error sending') ||
    lower.includes('sender identity') ||
    lower.includes('smtp')
  ) {
    return {
      code: 'email_send_failed',
      message:
        'Unable to send the verification email right now. Please check your spam folder or try again shortly.'
    };
  }

  if (
    (status !== null && status >= 500) ||
    code === 'network_error' ||
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed') ||
    lower.includes('load failed') ||
    lower.includes('service unavailable') ||
    lower.includes('status 5') ||
    lower.includes('unable to connect') ||
    lower.includes('connection error') ||
    lower.includes('timeout') ||
    lower.includes('econnrefused')
  ) {
    return {
      code: 'network_error',
      message: AUTH_ERROR_MESSAGES.NETWORK_ERROR
    };
  }

  const defaultByMode: Record<AuthErrorMode, string> = {
    signin: 'Sign in failed. Please check your email and password and try again.',
    signup: 'Unable to complete registration at this time. Please try again.',
    forgot_password: 'Unable to send a password reset code right now. Please try again.',
    otp: 'Unable to verify your code right now. Please try again.',
    reset_password: 'Unable to update your password right now. Please try again.'
  };

  if (!message) {
    return { code: 'unknown', message: defaultByMode[mode] };
  }

  // Never expose raw infrastructure/provider error strings to users
  if (PROVIDER_JARGON_REGEX.test(message) || lower.includes('jwt') || lower.includes('status 5')) {
    return { code: 'unknown', message: defaultByMode[mode] };
  }

  return {
    code: 'unknown',
    message: sanitizeUserFacingText(message) || defaultByMode[mode]
  };
}

/**
 * Strips or neutralizes any legacy provider branding inside user-visible text
 * (e.g., previously persisted counselor notes or status banners).
 */
export function sanitizeUserFacingText(text?: string | null): string {
  if (!text) return '';
  return String(text)
    .replace(/\blogged in supabase\b/gi, 'securely logged')
    .replace(/\bsaved to supabase database\b/gi, 'saved securely')
    .replace(/\bsaved to supabase\b/gi, 'saved securely')
    .replace(/\bsynced (?:from|with) supabase\b/gi, 'synced')
    .replace(/\s*\(synced from supabase\)/gi, '')
    .replace(/\bsupabase email authentication\b/gi, 'Email Authentication')
    .replace(/\bsupabase\b/gi, 'UniKhoj Cloud')
    .replace(/\bgotrue\b/gi, 'authentication service')
    .replace(/\bpostgrest\b/gi, 'data service')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Maps raw authentication errors into clean, student-friendly messages while
 * guaranteeing zero internal provider names leak into the UI.
 */
export function formatAuthErrorMessage(
  rawMessage: unknown,
  mode: AuthErrorMode = 'signin',
  _options?: {
    senderDisplayName?: string;
    verifiedSmtpSender?: string;
  }
): string {
  return classifyAuthError(rawMessage, mode).message;
}

/**
 * General-purpose UI error sanitizer for forms, database actions, and toasts.
 */
export function sanitizeUserFacingError(
  rawMessage: unknown,
  fallback = 'Something went wrong. Please try again.'
): string {
  const raw =
    typeof rawMessage === 'string'
      ? rawMessage.trim()
      : rawMessage && typeof (rawMessage as { message?: unknown }).message === 'string'
      ? String((rawMessage as { message: string }).message).trim()
      : '';

  if (!raw) return fallback;

  const lower = raw.toLowerCase();
  if (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed')
  ) {
    return 'Connection issue detected. Please check your internet and try again.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Too many requests right now. Please wait a moment and try again.';
  }
  if (
    PROVIDER_JARGON_REGEX.test(raw) ||
    lower.includes('jwt') ||
    lower.includes('violates') ||
    lower.includes('relation "') ||
    lower.includes('permission denied for')
  ) {
    return fallback;
  }

  return sanitizeUserFacingText(raw) || fallback;
}
