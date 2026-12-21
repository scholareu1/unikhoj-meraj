import type { UserAccount, StudentLead } from '../types/index.ts';
import { normalizeStudentProfile } from './careerAdviceFlow.ts';

export interface PasswordValidationResult {
  minLength: boolean;
  hasUppercase: boolean;
  hasLowercase: boolean;
  hasDigit: boolean;
  passedCount: number;
  isValid: boolean;
  errorMessage: string | null;
}

/**
 * Validates password against production security requirements:
 * - At least 8 characters long
 * - At least 1 uppercase letter (A-Z)
 * - At least 1 lowercase letter (a-z)
 * - At least 1 digit (0-9)
 */
export function validatePasswordStrength(password: string): PasswordValidationResult {
  const pwd = password || '';
  const minLength = pwd.length >= 8;
  const hasUppercase = /[A-Z]/.test(pwd);
  const hasLowercase = /[a-z]/.test(pwd);
  const hasDigit = /[0-9]/.test(pwd);

  const checks = [minLength, hasUppercase, hasLowercase, hasDigit];
  const passedCount = checks.filter(Boolean).length;
  const isValid = minLength && hasUppercase && hasLowercase && hasDigit;

  let errorMessage: string | null = null;
  if (!isValid) {
    const missing: string[] = [];
    if (!minLength) missing.push('at least 8 characters');
    if (!hasUppercase) missing.push('1 uppercase letter (A-Z)');
    if (!hasLowercase) missing.push('1 lowercase letter (a-z)');
    if (!hasDigit) missing.push('1 number (0-9)');
    errorMessage = `Password must contain ${missing.join(', ')}.`;
  }

  return {
    minLength,
    hasUppercase,
    hasLowercase,
    hasDigit,
    passedCount,
    isValid,
    errorMessage
  };
}

/**
 * Normalizes clipboard or input text by parsing for a 6-digit numeric string
 * (exact 6 digits, formatted 3-3 digits like "482-910", or embedded 6-digit code in copied text)
 * and returning a fixed-length 6-slot array.
 */
export function parseOtpDigitsArray(rawCode: string, length = 6): string[] {
  const text = rawCode || '';
  if (length === 6) {
    const exactSixMatch = text.match(/\b(\d{6})\b/);
    if (exactSixMatch?.[1]) {
      return Array.from({ length: 6 }, (_, idx) => exactSixMatch[1][idx] || '');
    }
    const groupedSixMatch = text.match(/\b(\d{3})[\s-](\d{3})\b/);
    if (groupedSixMatch?.[1] && groupedSixMatch?.[2]) {
      const combined = `${groupedSixMatch[1]}${groupedSixMatch[2]}`;
      return Array.from({ length: 6 }, (_, idx) => combined[idx] || '');
    }
  }
  const digits = text.replace(/\D/g, '').slice(0, length);
  return Array.from({ length }, (_, idx) => digits[idx] || '');
}

export interface OtpInputUpdateResult {
  digits: string[];
  nextFocusIndex: number;
  rejectedNonDigit: boolean;
  didAdvance: boolean;
}

/**
 * Processes real-time input on an individual 6-digit OTP box:
 * - Strictly accepts only numeric digits (0-9) and flags any non-digit input.
 * - Replaces an existing single digit in the active box when a new digit is typed.
 * - Distributes multi-digit auto-fill/paste across subsequent boxes.
 * - Computes the exact next box index to auto-focus upon valid digit entry.
 */
export function applyOtpDigitInput(
  currentDigits: string[],
  index: number,
  rawValue: string,
  length = 6
): OtpInputUpdateResult {
  const normalizedCurrent = Array.from({ length }, (_, idx) =>
    (currentDigits[idx] || '').replace(/\D/g, '').slice(0, 1)
  );
  const clampedIndex = Math.max(0, Math.min(length - 1, index));
  const raw = rawValue ?? '';

  if (raw === '') {
    const cleared = [...normalizedCurrent];
    cleared[clampedIndex] = '';
    return {
      digits: cleared,
      nextFocusIndex: clampedIndex,
      rejectedNonDigit: false,
      didAdvance: false
    };
  }

  const hasNonDigit = /\D/.test(raw);
  const cleanDigits = raw.replace(/\D/g, '');
  const existingDigit = normalizedCurrent[clampedIndex];

  // If no digits remain after stripping non-digits, reject without advancing focus
  if (cleanDigits.length === 0) {
    return {
      digits: normalizedCurrent,
      nextFocusIndex: clampedIndex,
      rejectedNonDigit: true,
      didAdvance: false
    };
  }

  // If the box already had a digit and the user typed a non-digit (leaving only the existing digit)
  if (hasNonDigit && cleanDigits === existingDigit) {
    return {
      digits: normalizedCurrent,
      nextFocusIndex: clampedIndex,
      rejectedNonDigit: true,
      didAdvance: false
    };
  }

  // Single replacement digit typed into a box that already contained 1 digit
  if (existingDigit && cleanDigits.length === 2) {
    const replacementDigit =
      cleanDigits[0] === existingDigit ? cleanDigits[1] : cleanDigits[0];
    const nextDigits = [...normalizedCurrent];
    nextDigits[clampedIndex] = replacementDigit;
    const nextFocusIndex = Math.min(length - 1, clampedIndex + 1);
    return {
      digits: nextDigits,
      nextFocusIndex,
      rejectedNonDigit: hasNonDigit,
      didAdvance: clampedIndex < length - 1
    };
  }

  // Multi-digit paste or OTP autofill
  if (cleanDigits.length > 1) {
    const nextDigits = [...normalizedCurrent];
    if (cleanDigits.length >= length) {
      for (let i = 0; i < length; i++) {
        nextDigits[i] = cleanDigits[i];
      }
      return {
        digits: nextDigits,
        nextFocusIndex: length - 1,
        rejectedNonDigit: hasNonDigit,
        didAdvance: true
      };
    }

    for (let i = 0; i < cleanDigits.length && clampedIndex + i < length; i++) {
      nextDigits[clampedIndex + i] = cleanDigits[i];
    }
    const nextFocusIndex = Math.min(length - 1, clampedIndex + cleanDigits.length);
    return {
      digits: nextDigits,
      nextFocusIndex,
      rejectedNonDigit: hasNonDigit,
      didAdvance: nextFocusIndex > clampedIndex
    };
  }

  // Standard single digit entry
  const nextDigits = [...normalizedCurrent];
  nextDigits[clampedIndex] = cleanDigits[0];
  const nextFocusIndex = Math.min(length - 1, clampedIndex + 1);

  return {
    digits: nextDigits,
    nextFocusIndex,
    rejectedNonDigit: hasNonDigit,
    didAdvance: clampedIndex < length - 1
  };
}

export interface OtpRealtimeValidationResult {
  isValid: boolean;
  filledCount: number;
  remainingCount: number;
  joinedCode: string;
  statusType: 'idle' | 'incomplete' | 'invalid_char' | 'valid';
  message: string;
}

/**
 * Evaluates real-time client-side validation state for the 6-digit OTP verification inputs.
 */
export function validateOtpDigitsRealtime(
  digits: string[],
  rejectedNonDigit = false,
  length = 6
): OtpRealtimeValidationResult {
  const sanitized = Array.from({ length }, (_, idx) =>
    (digits[idx] || '').replace(/\D/g, '').slice(0, 1)
  );
  const filledCount = sanitized.filter((d) => /^[0-9]$/.test(d)).length;
  const remainingCount = Math.max(0, length - filledCount);
  const joinedCode = sanitized.join('');
  const isValid = filledCount === length && /^[0-9]{6}$/.test(joinedCode);

  if (rejectedNonDigit) {
    return {
      isValid,
      filledCount,
      remainingCount,
      joinedCode,
      statusType: 'invalid_char',
      message: 'Digits only (0–9) are accepted in verification code boxes.'
    };
  }

  if (isValid) {
    return {
      isValid: true,
      filledCount,
      remainingCount: 0,
      joinedCode,
      statusType: 'valid',
      message: 'All 6 digits entered — ready to verify.'
    };
  }

  if (filledCount > 0) {
    return {
      isValid: false,
      filledCount,
      remainingCount,
      joinedCode,
      statusType: 'incomplete',
      message: `${filledCount} of ${length} digits entered (${remainingCount} remaining).`
    };
  }

  return {
    isValid: false,
    filledCount: 0,
    remainingCount: length,
    joinedCode: '',
    statusType: 'idle',
    message: 'Enter 6 numeric digits (0–9) • Auto-advances to next box'
  };
}

export interface UnifiedStudentSyncInput {
  id?: string;
  userIdCode?: string;
  full_name: string;
  email: string;
  phone?: string;
  city: string;
  qualification: string;
  target_course: string;
  avatar_url?: string;
  savedUniversityIds?: string[];
  savedScholarshipIds?: string[];
  source?: string;
}

export interface StudentProfileValidationResult {
  isValid: boolean;
  errorMessage: string | null;
}

/**
 * Validates required student profile fields strictly against actual user-entered values
 * without relying on hardcoded default fallbacks.
 */
export function validateStudentProfileFields(fields: {
  fullName: string;
  city: string;
  qualification: string;
  targetCourse: string;
}): StudentProfileValidationResult {
  if (!fields.fullName.trim() || fields.fullName.trim().length < 2) {
    return {
      isValid: false,
      errorMessage: 'Please enter your full name (at least 2 characters).'
    };
  }
  if (!fields.city.trim() || fields.city.trim().length < 2) {
    return {
      isValid: false,
      errorMessage: 'Please enter your city in Nepal.'
    };
  }
  if (!fields.qualification.trim()) {
    return {
      isValid: false,
      errorMessage: 'Please select your academic qualification.'
    };
  }
  if (!fields.targetCourse.trim()) {
    return {
      isValid: false,
      errorMessage: 'Please select your target course.'
    };
  }
  return { isValid: true, errorMessage: null };
}

export const STRICT_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Validates normalized email format consistently across Sign Up, Sign In, and Recovery.
 */
export function isValidEmailFormat(email: string): boolean {
  const normalized = String(email || '').trim().toLowerCase();
  return STRICT_EMAIL_REGEX.test(normalized);
}

/**
 * Strictly validates every required Sign-Up field including password strength and Confirm Password match.
 */
export function validateSignUpFormFields(fields: {
  fullName: string;
  email: string;
  city: string;
  qualification: string;
  targetCourse: string;
  password: string;
  confirmPassword: string;
}): StudentProfileValidationResult {
  const profileCheck = validateStudentProfileFields({
    fullName: fields.fullName,
    city: fields.city,
    qualification: fields.qualification,
    targetCourse: fields.targetCourse
  });
  if (!profileCheck.isValid) {
    return profileCheck;
  }

  if (!isValidEmailFormat(fields.email)) {
    return {
      isValid: false,
      errorMessage: 'Please enter a valid email address (e.g., student@gmail.com).'
    };
  }

  if (!fields.password) {
    return {
      isValid: false,
      errorMessage: 'Please enter a password (at least 8 characters).'
    };
  }

  const passwordCheck = validatePasswordStrength(fields.password);
  if (!passwordCheck.isValid) {
    return {
      isValid: false,
      errorMessage:
        passwordCheck.errorMessage ||
        'Password must contain at least 8 characters, 1 uppercase letter (A-Z), 1 lowercase letter (a-z), and 1 number (0-9).'
    };
  }

  if (!fields.confirmPassword) {
    return {
      isValid: false,
      errorMessage: 'Please confirm your password.'
    };
  }

  if (fields.password !== fields.confirmPassword) {
    return {
      isValid: false,
      errorMessage: 'Passwords do not match. Please ensure Password and Confirm Password are identical.'
    };
  }

  return { isValid: true, errorMessage: null };
}

/**
 * Deduplicates and merges lead/inquiry form details with an existing or new Student Account Profile.
 */
export function mergeLeadAndStudentProfile(
  input: UnifiedStudentSyncInput,
  existingUser?: UserAccount | null
): UserAccount {
  const cleanEmail = (input.email || existingUser?.email || '').trim().toLowerCase();
  const cleanName = (input.full_name || existingUser?.name || '').trim();
  const cleanPhone = (input.phone ?? existingUser?.phone ?? '').trim();
  const cleanCity = (input.city || existingUser?.address || existingUser?.cityInNepal || '').trim();
  const cleanQual = (
    input.qualification ||
    existingUser?.qualification ||
    existingUser?.currentEducation ||
    ''
  ).trim();
  const cleanCourse = (
    input.target_course ||
    existingUser?.courseInterest ||
    existingUser?.savedMatchProfile?.preferredDegree ||
    ''
  ).trim();

  const normalized = normalizeStudentProfile(
    {
      id: input.id || existingUser?.id,
      userIdCode: input.userIdCode || existingUser?.userIdCode,
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      address: cleanCity,
      cityInNepal: cleanCity,
      qualification: cleanQual,
      courseInterest: cleanCourse,
      role: existingUser?.role === 'admin' ? 'admin' : 'student'
    },
    existingUser
  );

  return {
    ...normalized,
    avatar: input.avatar_url || existingUser?.avatar || normalized.avatar,
    savedUniversityIds: input.savedUniversityIds || existingUser?.savedUniversityIds || normalized.savedUniversityIds,
    savedScholarshipIds: input.savedScholarshipIds || existingUser?.savedScholarshipIds || normalized.savedScholarshipIds
  };
}

/**
 * Deduplicates a list of StudentLeads by normalized email + inquiryCategory,
 * updating the existing lead in place when the same student updates their profile or re-submits.
 */
export function upsertDeduplicatedStudentLead(
  leads: StudentLead[],
  incomingLead: StudentLead
): StudentLead[] {
  const normEmail = (incomingLead.email || '').trim().toLowerCase();
  if (!normEmail) {
    return [incomingLead, ...leads];
  }

  const existingIndex = leads.findIndex(
    (l) =>
      (l.email || '').trim().toLowerCase() === normEmail &&
      (l.id === incomingLead.id || l.inquiryCategory === incomingLead.inquiryCategory)
  );

  if (existingIndex === -1) {
    return [incomingLead, ...leads];
  }

  const updated = [...leads];
  updated[existingIndex] = {
    ...updated[existingIndex],
    ...incomingLead,
    id: updated[existingIndex].id,
    timestamp: incomingLead.timestamp || new Date().toISOString()
  };
  return updated;
}
