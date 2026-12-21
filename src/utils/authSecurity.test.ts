import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  OTP_TTL_MS,
  OTP_RESEND_COOLDOWN_MS,
  OTP_MAX_ATTEMPTS,
  generateSecureSixDigitOtp,
  generateOtpSalt,
  hashOtpCode,
  verifyOtpHash,
  hashPasswordScrypt,
  verifyPasswordScrypt,
  verifyStoredUserPassword,
  isAlreadyScryptHash,
  preserveOrMigratePasswordFields,
  getPasswordDiagnostics,
  generateStudentSessionToken,
  generatePasswordResetToken,
  generateFreeAdviceTicketId,
  evaluateOtpSendCooldown,
  evaluateOtpVerificationAttempt,
  sanitizeUserForPublicResponse,
  type OtpChallengeRecord
} from './authSecurity.ts';

describe('authSecurity OTP & cryptographic password utilities', () => {
  it('generates valid 6-digit OTPs, unique salts, and verifies HMAC hashes in constant time', () => {
    const code = generateSecureSixDigitOtp();
    assert.match(code, /^\d{6}$/);

    const salt = generateOtpSalt();
    assert.equal(salt.length, 32);

    const hash = hashOtpCode('Student@Gmail.com', code, salt);
    assert.equal(verifyOtpHash('student@gmail.com', code, salt, hash), true);
    assert.equal(verifyOtpHash('student@gmail.com', '000000', salt, hash), code === '000000');
    assert.equal(verifyOtpHash('other@gmail.com', code, salt, hash), false);
  });

  it('hashes passwords with scrypt and unique per-user salts without storing plaintext', () => {
    const h1 = hashPasswordScrypt('UniKhoj@2026');
    const h2 = hashPasswordScrypt('UniKhoj@2026');
    assert.ok(h1.startsWith('scrypt$'));
    assert.equal(isAlreadyScryptHash(h1), true);
    assert.equal(isAlreadyScryptHash('UniKhoj@2026'), false);
    assert.notEqual(h1, h2);
    assert.equal(verifyPasswordScrypt('UniKhoj@2026', h1), true);
    assert.equal(verifyPasswordScrypt('WrongPass123', h1), false);

    const verifiedObj = verifyStoredUserPassword('UniKhoj@2026', { passwordHash: h1 });
    assert.equal(verifiedObj.valid, true);
    assert.equal(verifiedObj.needsMigration, false);
    assert.equal(verifiedObj.reason, 'ok');
  });

  it('refuses to double-hash an already scrypt-hashed password', () => {
    const existingHash = hashPasswordScrypt('StrongPass@123');
    assert.throws(() => hashPasswordScrypt(existingHash), /double-hash/i);
  });

  it('preserves passwordHash byte-for-byte across profile syncs and multi-login lifecycle', () => {
    const plain = 'RepeatLogin@2026';
    const stored: Record<string, any> = {
      id: 'usr-lifecycle',
      email: 'student@example.com',
      passwordHash: hashPasswordScrypt(plain)
    };
    const originalHash = stored.passwordHash;

    // Login #1
    const login1 = verifyStoredUserPassword(plain, stored);
    assert.equal(login1.valid, true);
    assert.equal(login1.needsMigration, false);
    assert.equal(login1.reason, 'ok');

    // Profile sync update without password in payload
    const syncedProfile: Record<string, any> = {
      id: stored.id,
      email: stored.email,
      name: 'Updated Name'
    };
    const syncResult = preserveOrMigratePasswordFields(syncedProfile, stored);
    assert.equal(syncResult.preserved, true);
    assert.equal(syncResult.migrated, false);
    assert.equal(syncedProfile.passwordHash, originalHash);
    assert.equal('password' in syncedProfile, false);

    // Login #2
    const login2 = verifyStoredUserPassword(plain, syncedProfile);
    assert.equal(login2.valid, true);
    assert.equal(login2.needsMigration, false);
    assert.equal(syncedProfile.passwordHash, originalHash);

    // Login #3
    const login3 = verifyStoredUserPassword(plain, syncedProfile);
    assert.equal(login3.valid, true);
    assert.equal(syncedProfile.passwordHash, originalHash);
  });

  it('migrates legacy plaintext password once instead of wiping it during profile sync', () => {
    const legacyExisting = { password: 'LegacyPassword1!' };
    const updatedProfile: Record<string, any> = { email: 'legacy@example.com', name: 'Legacy User' };
    const result = preserveOrMigratePasswordFields(updatedProfile, legacyExisting);

    assert.equal(result.migrated, true);
    assert.equal(result.preserved, false);
    assert.equal('password' in updatedProfile, false);
    assert.equal(isAlreadyScryptHash(updatedProfile.passwordHash), true);

    const check = verifyStoredUserPassword('LegacyPassword1!', updatedProfile);
    assert.equal(check.valid, true);
    assert.equal(check.needsMigration, false);

    const hashAfterMigration = updatedProfile.passwordHash;
    const secondSync: Record<string, any> = { email: 'legacy@example.com', name: 'Second Sync' };
    preserveOrMigratePasswordFields(secondSync, updatedProfile);
    assert.equal(secondSync.passwordHash, hashAfterMigration);
  });

  it('migrates legacy scrypt value stored in password field without double-hashing', () => {
    const rawScrypt = hashPasswordScrypt('AlreadyHashed@1');
    const updatedProfile: Record<string, any> = { email: 'old-scrypt@example.com' };
    const result = preserveOrMigratePasswordFields(updatedProfile, { password: rawScrypt });

    assert.equal(result.migrated, true);
    assert.equal(updatedProfile.passwordHash, rawScrypt);
    assert.equal('password' in updatedProfile, false);
    assert.equal(verifyStoredUserPassword('AlreadyHashed@1', updatedProfile).valid, true);
  });

  it('returns secret-free password diagnostics and accurate failure reasons', () => {
    const rawPw = 'SuperSecret@99';
    const hash = hashPasswordScrypt(rawPw);
    const diag = getPasswordDiagnostics({ passwordHash: hash });
    assert.equal(diag.hasPasswordHash, true);
    assert.equal(diag.hashLen, hash.length);
    assert.equal(diag.hashPrefix, 'scrypt$');
    assert.equal(diag.hasLegacyPassword, false);
    assert.equal(JSON.stringify(diag).includes(rawPw), false);
    assert.equal(JSON.stringify(diag).includes(hash), false);

    const missingCheck = verifyStoredUserPassword(rawPw, {});
    assert.equal(missingCheck.valid, false);
    assert.equal(missingCheck.reason, 'missing_hash');

    const badUserDiag = getPasswordDiagnostics({ passwordHash: 'weird-format-123' });
    assert.equal(badUserDiag.hashPrefix, 'other');
    assert.equal(JSON.stringify(badUserDiag).includes('weird-format-123'), false);
  });

  it('enforces 60s resend cooldown and 10-minute OTP expiration with max attempts lockout', () => {
    const now = 1_700_000_000_000;
    const salt = generateOtpSalt();
    const challenge: OtpChallengeRecord = {
      email: 'student@gmail.com',
      purpose: 'signup',
      otpSalt: salt,
      otpHash: hashOtpCode('student@gmail.com', '482910', salt),
      expiresAt: now + OTP_TTL_MS,
      lastSentAt: now,
      attempts: 0,
      createdAt: new Date(now).toISOString()
    };

    const blockedCooldown = evaluateOtpSendCooldown(challenge, now + 15_000);
    assert.equal(blockedCooldown.allowed, false);
    assert.equal(blockedCooldown.retryAfterSeconds, 45);

    const allowedAfterCooldown = evaluateOtpSendCooldown(challenge, now + OTP_RESEND_COOLDOWN_MS + 1);
    assert.equal(allowedAfterCooldown.allowed, true);

    assert.equal(evaluateOtpVerificationAttempt(null, 'student@gmail.com', '482910', now).status, 'missing');
    assert.equal(
      evaluateOtpVerificationAttempt(challenge, 'student@gmail.com', '482910', now + OTP_TTL_MS + 1).status,
      'expired'
    );
    assert.equal(evaluateOtpVerificationAttempt(challenge, 'student@gmail.com', '111111', now).status, 'invalid');
    assert.equal(
      evaluateOtpVerificationAttempt({ ...challenge, attempts: OTP_MAX_ATTEMPTS - 1 }, 'student@gmail.com', '111111', now)
        .status,
      'locked'
    );
    assert.equal(evaluateOtpVerificationAttempt(challenge, 'student@gmail.com', '482910', now).status, 'verified');
  });

  it('generates unpredictable ticket IDs, session tokens, reset tokens, and strips password fields', () => {
    const t1 = generateFreeAdviceTicketId();
    const t2 = generateFreeAdviceTicketId();
    assert.match(t1, /^UK-ADV-[A-F0-9]{6}$/);
    assert.match(t2, /^UK-ADV-[A-F0-9]{6}$/);
    assert.notEqual(t1, t2);

    assert.ok(generateStudentSessionToken().startsWith('stu_'));
    assert.ok(generatePasswordResetToken().startsWith('rst_'));

    const safe = sanitizeUserForPublicResponse({
      id: 'u1',
      email: 'a@b.com',
      password: 'secret',
      passwordHash: 'scrypt$a$b'
    });
    assert.equal('password' in safe, false);
    assert.equal('passwordHash' in safe, false);
    assert.equal(safe.email, 'a@b.com');
  });
});
