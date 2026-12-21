/**
 * Strict Nepal Phone Number Validation & Input Sanitization Utilities
 *
 * Rules:
 * - Standard format: strictly 10 digits (e.g., 9841234567).
 * - Optional Nepal country code prefix (+977): 4-character prefix followed
 *   strictly by 10 digits (max 14 characters total, e.g., +9779841234567).
 * - Disallows unlimited typing, non-digit characters (except optional leading +),
 *   and prevents form submission whenever the core number is not strictly 10 digits.
 */

export const NEPAL_PHONE_ERROR = 'Invalid phone number. Please enter a 10-digit number.';
export const NEPAL_COUNTRY_CODE = '+977';
export const NEPAL_CORE_DIGITS_LENGTH = 10;
export const NEPAL_PHONE_MAX_WITH_CODE = 14; // "+977" (4) + 10 digits

export interface NepalPhoneValidationResult {
  valid: boolean;
  normalized: string;
  coreDigits: string;
  error: string | null;
}

/**
 * Strips spaces, hyphens, and parentheses while leaving an optional leading '+'.
 */
export function compactPhoneString(raw: string): string {
  return String(raw || '').replace(/[\s\-()]/g, '').trim();
}

/**
 * Sanitizes live user input so they cannot type unlimited characters:
 * - Without '+': keeps digits only, strictly capped at 10 characters.
 * - With leading '+': keeps leading '+' followed by digits, capped at 14 characters
 *   (and strictly caps core digits after '+977' at 10).
 */
export function sanitizeNepalPhoneInput(raw: string): string {
  const input = String(raw || '').replace(/[\s\-()]/g, '');
  if (!input) return '';

  if (input.startsWith('+')) {
    const digitsOnly = input.slice(1).replace(/\D/g, '');
    if (digitsOnly.startsWith('977')) {
      const core = digitsOnly.slice(3, 3 + NEPAL_CORE_DIGITS_LENGTH);
      return `${NEPAL_COUNTRY_CODE}${core}`;
    }
    return `+${digitsOnly.slice(0, NEPAL_PHONE_MAX_WITH_CODE - 1)}`;
  }

  return input.replace(/\D/g, '').slice(0, NEPAL_CORE_DIGITS_LENGTH);
}

/**
 * Sanitizes a core phone field when "+977" is selected via a separate dropdown.
 * If the user pastes "+977 9841234567" or "9779841234567", strips the prefix cleanly
 * and caps the remaining core digits strictly at 10.
 */
export function sanitizeNepalCoreDigits(raw: string): string {
  const compact = compactPhoneString(raw);
  if (compact.startsWith('+977')) {
    return compact.slice(4).replace(/\D/g, '').slice(0, NEPAL_CORE_DIGITS_LENGTH);
  }
  const digits = compact.replace(/\D/g, '');
  if (digits.startsWith('977') && digits.length > NEPAL_CORE_DIGITS_LENGTH) {
    return digits.slice(3, 3 + NEPAL_CORE_DIGITS_LENGTH);
  }
  return digits.slice(0, NEPAL_CORE_DIGITS_LENGTH);
}

/**
 * Returns the HTML maxLength attribute matching the user's current prefix:
 * - 14 characters when starting with '+' (+977 + 10 digits)
 * - 10 characters otherwise (strictly 10 digits)
 */
export function getNepalPhoneMaxLength(value: string): number {
  return String(value || '').trimStart().startsWith('+')
    ? NEPAL_PHONE_MAX_WITH_CODE
    : NEPAL_CORE_DIGITS_LENGTH;
}

/**
 * Strictly validates a phone string against Nepal format:
 * - Exactly 10 digits (e.g., "9841234567"), OR
 * - "+977" followed by exactly 10 digits (e.g., "+9779841234567" or "+977 9841234567").
 */
export function validateNepalPhone(value: string): NepalPhoneValidationResult {
  const compact = compactPhoneString(value);

  if (/^\+977\d{10}$/.test(compact)) {
    return {
      valid: true,
      normalized: compact,
      coreDigits: compact.slice(4),
      error: null
    };
  }

  if (/^\d{10}$/.test(compact)) {
    return {
      valid: true,
      normalized: compact,
      coreDigits: compact,
      error: null
    };
  }

  return {
    valid: false,
    normalized: compact,
    coreDigits: compact.replace(/^\+?977/, '').replace(/\D/g, ''),
    error: NEPAL_PHONE_ERROR
  };
}
