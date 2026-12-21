import crypto from 'crypto';

export const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
export const OTP_MAX_ATTEMPTS = 5;
export const RESET_TOKEN_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const STUDENT_SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

export interface OtpChallengeRecord {
  email: string;
  purpose: 'signup' | 'recovery' | 'signin';
  otpHash: string;
  otpSalt: string;
  expiresAt: number;
  lastSentAt: number;
  attempts: number;
  createdAt: string;
  fullName?: string;
  phone?: string;
  city?: string;
  qualification?: string;
  targetCourse?: string;
  passwordHash?: string;
}

export function normalizeEmailKey(email: string): string {
  return String(email || '').trim().toLowerCase();
}

export function generateSecureSixDigitOtp(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

export function generateOtpSalt(): string {
  return crypto.randomBytes(16).toString('hex');
}

export function hashOtpCode(email: string, otpCode: string, salt: string): string {
  const cleanEmail = normalizeEmailKey(email);
  const cleanCode = String(otpCode || '').replace(/\D/g, '').trim();
  return crypto
    .createHmac('sha256', salt)
    .update(`${cleanEmail}:${cleanCode}`)
    .digest('hex');
}

export function verifyOtpHash(
  email: string,
  otpCode: string,
  salt: string,
  expectedHash: string
): boolean {
  if (!salt || !expectedHash) return false;
  const candidate = hashOtpCode(email, otpCode, salt);
  const candidateBuf = Buffer.from(candidate, 'hex');
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (candidateBuf.length === 0 || candidateBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(candidateBuf, expectedBuf);
}

export const SCRYPT_HASH_PREFIX = 'scrypt$';

export function isAlreadyScryptHash(value: unknown): boolean {
  if (typeof value !== 'string' || !value.startsWith(SCRYPT_HASH_PREFIX)) {
    return false;
  }
  const parts = value.split('$');
  return parts.length === 3 && parts[1].length >= 16 && parts[2].length >= 64;
}

export function hashPasswordScrypt(password: string): string {
  const raw = String(password || '');
  if (!raw) {
    throw new Error('Password cannot be empty');
  }
  if (isAlreadyScryptHash(raw)) {
    throw new Error('Refusing to double-hash an already scrypt-hashed password');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(raw, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPasswordScrypt(password: string, storedHash: string): boolean {
  if (!password || !storedHash || !storedHash.startsWith(SCRYPT_HASH_PREFIX)) {
    return false;
  }
  const parts = storedHash.split('$');
  if (parts.length !== 3) return false;
  const [, salt, hashHex] = parts;
  if (!salt || !hashHex) return false;
  const derivedBuf = crypto.scryptSync(String(password), salt, 64);
  const storedBuf = Buffer.from(hashHex, 'hex');
  if (derivedBuf.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, storedBuf);
}

export function verifyStoredUserPassword(
  password: string,
  user: { passwordHash?: string; password?: string } | null | undefined
): { valid: boolean; needsMigration: boolean; reason: 'ok' | 'missing_user' | 'missing_hash' | 'invalid_password' } {
  if (!user) return { valid: false, needsMigration: false, reason: 'missing_user' };
  if (!password) return { valid: false, needsMigration: false, reason: 'invalid_password' };
  if (user.passwordHash) {
    const valid = verifyPasswordScrypt(password, user.passwordHash);
    return {
      valid,
      needsMigration: false,
      reason: valid ? 'ok' : 'invalid_password'
    };
  }
  if (user.password) {
    if (String(user.password).startsWith(SCRYPT_HASH_PREFIX)) {
      const valid = verifyPasswordScrypt(password, String(user.password));
      return {
        valid,
        needsMigration: valid,
        reason: valid ? 'ok' : 'invalid_password'
      };
    }
    const provided = Buffer.from(String(password));
    const expected = Buffer.from(String(user.password));
    const valid = provided.length === expected.length && crypto.timingSafeEqual(provided, expected);
    return { valid, needsMigration: valid, reason: valid ? 'ok' : 'invalid_password' };
  }
  return { valid: false, needsMigration: false, reason: 'missing_hash' };
}

/**
 * Safely preserves an existing passwordHash verbatim across profile/login updates,
 * or migrates a legacy plaintext/scrypt `password` field ONCE into `passwordHash`
 * without ever wiping credentials to undefined or double-hashing.
 */
export function preserveOrMigratePasswordFields(
  target: Record<string, any>,
  existing?: { passwordHash?: string; password?: string } | null
): { migrated: boolean; preserved: boolean } {
  const existingHash =
    typeof existing?.passwordHash === 'string' && existing.passwordHash.trim()
      ? existing.passwordHash.trim()
      : '';
  const targetHash =
    typeof target.passwordHash === 'string' && target.passwordHash.trim()
      ? target.passwordHash.trim()
      : '';

  if (targetHash) {
    delete target.password;
    return { migrated: false, preserved: true };
  }

  if (existingHash) {
    target.passwordHash = existingHash;
    delete target.password;
    return { migrated: false, preserved: true };
  }

  const legacyPassword =
    typeof existing?.password === 'string' && existing.password
      ? existing.password
      : typeof target.password === 'string' && target.password
      ? target.password
      : '';

  if (legacyPassword) {
    target.passwordHash = isAlreadyScryptHash(legacyPassword)
      ? legacyPassword
      : hashPasswordScrypt(legacyPassword);
    delete target.password;
    return { migrated: true, preserved: false };
  }

  delete target.password;
  return { migrated: false, preserved: false };
}

/**
 * Returns secret-free password storage diagnostics safe for server logs
 * (never emits raw passwords, salts, or full digests).
 */
export function getPasswordDiagnostics(
  user?: { passwordHash?: string; password?: string } | null
): {
  hasPasswordHash: boolean;
  hashLen: number;
  hashPrefix: string;
  hasLegacyPassword: boolean;
} {
  const rawHash = typeof user?.passwordHash === 'string' ? user.passwordHash : '';
  const hashPrefix = rawHash
    ? rawHash.startsWith(SCRYPT_HASH_PREFIX)
      ? SCRYPT_HASH_PREFIX
      : 'other'
    : 'none';
  return {
    hasPasswordHash: Boolean(rawHash),
    hashLen: rawHash.length,
    hashPrefix,
    hasLegacyPassword: Boolean(typeof user?.password === 'string' && user.password.length > 0)
  };
}

export function generateStudentSessionToken(): string {
  return `stu_${crypto.randomBytes(24).toString('hex')}`;
}

export function generatePasswordResetToken(): string {
  return `rst_${crypto.randomBytes(24).toString('hex')}`;
}

export function generateFreeAdviceTicketId(): string {
  return `UK-ADV-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

export function evaluateOtpSendCooldown(
  existing: Pick<OtpChallengeRecord, 'lastSentAt'> | null | undefined,
  now: number = Date.now()
): { allowed: boolean; retryAfterSeconds: number } {
  if (!existing || !existing.lastSentAt) {
    return { allowed: true, retryAfterSeconds: 0 };
  }
  const elapsed = now - Number(existing.lastSentAt);
  if (elapsed < OTP_RESEND_COOLDOWN_MS) {
    const remainingMs = OTP_RESEND_COOLDOWN_MS - elapsed;
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil(remainingMs / 1000))
    };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

export function evaluateOtpVerificationAttempt(
  challenge: OtpChallengeRecord | null | undefined,
  email: string,
  token: string,
  now: number = Date.now()
): {
  ok: boolean;
  status: 'verified' | 'missing' | 'expired' | 'locked' | 'invalid';
  error?: string;
} {
  const cleanToken = String(token || '').replace(/\D/g, '').trim();
  if (!challenge) {
    return {
      ok: false,
      status: 'missing',
      error: 'No active verification code found. Please request a new 6-digit code.'
    };
  }

  if (now > Number(challenge.expiresAt || 0)) {
    return {
      ok: false,
      status: 'expired',
      error: 'Verification code has expired. Please click Resend Code to get a new 6-digit code.'
    };
  }

  if (Number(challenge.attempts || 0) >= OTP_MAX_ATTEMPTS) {
    return {
      ok: false,
      status: 'locked',
      error: 'Too many invalid OTP attempts. Please request a fresh 6-digit verification code.'
    };
  }

  if (cleanToken.length !== 6) {
    return {
      ok: false,
      status: 'invalid',
      error: 'Please enter a valid 6-digit verification code.'
    };
  }

  const matched = verifyOtpHash(email, cleanToken, challenge.otpSalt, challenge.otpHash);
  if (!matched) {
    const nextAttempts = Number(challenge.attempts || 0) + 1;
    if (nextAttempts >= OTP_MAX_ATTEMPTS) {
      return {
        ok: false,
        status: 'locked',
        error: 'Too many invalid OTP attempts. Please request a fresh 6-digit verification code.'
      };
    }
    return {
      ok: false,
      status: 'invalid',
      error: `Invalid 6-digit verification code (${OTP_MAX_ATTEMPTS - nextAttempts} attempt${
        OTP_MAX_ATTEMPTS - nextAttempts === 1 ? '' : 's'
      } remaining).`
    };
  }

  return { ok: true, status: 'verified' };
}

export function sanitizeUserForPublicResponse<T extends Record<string, any>>(user: T): Omit<T, 'password' | 'passwordHash'> {
  if (!user || typeof user !== 'object') return user;
  const { password: _pw, passwordHash: _pwh, ...safe } = user;
  return safe as Omit<T, 'password' | 'passwordHash'>;
}
