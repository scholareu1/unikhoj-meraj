import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AUTH_ERROR_MESSAGES,
  classifyAuthError,
  isDuplicateAuthError,
  isDuplicateAuthResponse,
  normalizeAuthEmail
} from './errorSanitizer.ts';
import { hashPasswordScrypt, verifyStoredUserPassword } from './authSecurity.ts';
import { isValidEmailFormat, validateSignUpFormFields } from './authValidation.ts';

/**
 * Deterministic in-memory mirror of the Supabase Auth + backend duplicate-guard rules
 * verifying all 4 required account lifecycle scenarios.
 */
function createAuthHarness() {
  const accounts = new Map<
    string,
    { id: string; email: string; passwordHash: string; confirmed: boolean }
  >();
  let activeSession: { userId: string; email: string } | null = null;
  let idCounter = 1;

  return {
    signUp(rawEmail: string, password: string, options?: { simulateObfuscatedDuplicate?: boolean }) {
      const email = normalizeAuthEmail(rawEmail);
      const existing = accounts.get(email);
      if (existing) {
        // Mirror Supabase's silent empty-identities response when email confirmations are enabled
        if (options?.simulateObfuscatedDuplicate) {
          const obfuscatedResp = { user: { id: existing.id, email, identities: [] } };
          if (isDuplicateAuthResponse(obfuscatedResp)) {
            return {
              user: null,
              errorCode: 'email_exists' as const,
              error: AUTH_ERROR_MESSAGES.EMAIL_EXISTS
            };
          }
        }
        const err = { code: 'user_already_exists', message: 'User already registered' };
        assert.equal(isDuplicateAuthError(err), true);
        const classified = classifyAuthError(err, 'signup');
        return { user: null, errorCode: classified.code, error: classified.message };
      }

      const id = `usr-${idCounter++}`;
      accounts.set(email, {
        id,
        email,
        passwordHash: hashPasswordScrypt(password),
        confirmed: true
      });
      activeSession = { userId: id, email };
      return { user: { id, email }, errorCode: undefined, error: null };
    },

    signIn(rawEmail: string, password: string) {
      const email = normalizeAuthEmail(rawEmail);
      const record = accounts.get(email);
      if (!record) {
        const classified = classifyAuthError({ message: 'Invalid login credentials' }, 'signin');
        return { user: null, errorCode: classified.code, error: classified.message };
      }
      if (!record.confirmed) {
        const classified = classifyAuthError({ message: 'Email not confirmed' }, 'signin');
        return { user: null, errorCode: classified.code, error: classified.message };
      }
      const pwCheck = verifyStoredUserPassword(password, record);
      if (!pwCheck.valid) {
        const classified = classifyAuthError({ message: 'Invalid login credentials' }, 'signin');
        return { user: null, errorCode: classified.code, error: classified.message };
      }
      activeSession = { userId: record.id, email: record.email };
      return { user: { id: record.id, email: record.email }, errorCode: undefined, error: null };
    },

    markUnconfirmed(rawEmail: string) {
      const record = accounts.get(normalizeAuthEmail(rawEmail));
      if (record) record.confirmed = false;
    },

    signOut() {
      activeSession = null;
    },

    getSession() {
      return activeSession;
    },

    getAccountCount() {
      return accounts.size;
    }
  };
}

describe('auth flow: multi-account isolation, password integrity, duplicate blocking', () => {
  it('supports Account A signup -> Account B signup -> re-login Account A -> blocks duplicate Account A', () => {
    const auth = createAuthHarness();

    // 1. Sign up Account A
    const signupA = auth.signUp('  Student.A@Example.COM ', 'PassA#2026');
    assert.equal(signupA.error, null);
    assert.equal(signupA.user?.email, 'student.a@example.com');

    // 2. Sign out -> Sign up Account B
    auth.signOut();
    assert.equal(auth.getSession(), null);
    const signupB = auth.signUp('student.b@example.com', 'PassB#2026');
    assert.equal(signupB.error, null);
    assert.equal(signupB.user?.email, 'student.b@example.com');
    assert.notEqual(signupB.user?.id, signupA.user?.id);
    assert.equal(auth.getAccountCount(), 2);

    // 3. Sign out -> Re-login Account A repeatedly with original password (mixed case & spaces)
    for (let i = 0; i < 3; i++) {
      auth.signOut();
      const loginA = auth.signIn('  STUDENT.a@example.com  ', 'PassA#2026');
      assert.equal(loginA.error, null);
      assert.equal(loginA.user?.id, signupA.user?.id);
    }

    // Account B still works with its own password too
    auth.signOut();
    const loginB = auth.signIn('student.b@example.com', 'PassB#2026');
    assert.equal(loginB.error, null);
    assert.equal(loginB.user?.id, signupB.user?.id);

    // 4. Duplicate signup with Account A email (both explicit error and silent empty identities)
    auth.signOut();
    const dupExplicit = auth.signUp('STUDENT.A@EXAMPLE.COM', 'DifferentPass#99');
    assert.equal(dupExplicit.user, null);
    assert.equal(dupExplicit.errorCode, 'email_exists');
    assert.equal(dupExplicit.error, 'An account with this email already exists. Please sign in instead.');

    const dupSilent = auth.signUp('student.a@example.com', 'AnotherPass#99', {
      simulateObfuscatedDuplicate: true
    });
    assert.equal(dupSilent.user, null);
    assert.equal(dupSilent.errorCode, 'email_exists');
    assert.equal(dupSilent.error, 'An account with this email already exists. Please sign in instead.');

    // Original Account A password MUST still be intact (never overwritten!)
    const wrongAfterDup = auth.signIn('student.a@example.com', 'DifferentPass#99');
    assert.equal(wrongAfterDup.errorCode, 'invalid_credentials');
    assert.equal(wrongAfterDup.error, 'Invalid email or password. Please try again.');

    const originalStillWorks = auth.signIn('student.a@example.com', 'PassA#2026');
    assert.equal(originalStillWorks.error, null);
    assert.equal(originalStillWorks.user?.id, signupA.user?.id);
  });

  it('maps unconfirmed email, rate limit, and network failures distinctly from wrong password', () => {
    const auth = createAuthHarness();
    auth.signUp('unverified@example.com', 'PassU#2026');
    auth.signOut();
    auth.markUnconfirmed('unverified@example.com');

    const unconfirmedLogin = auth.signIn('unverified@example.com', 'PassU#2026');
    assert.equal(unconfirmedLogin.errorCode, 'email_not_confirmed');
    assert.equal(unconfirmedLogin.error, 'Please verify your email address before signing in.');

    const emailRateLimit = classifyAuthError({ status: 429, code: 'over_email_send_rate_limit', message: 'rate limit' }, 'signup');
    assert.equal(emailRateLimit.code, 'rate_limited');
    assert.equal(emailRateLimit.message, AUTH_ERROR_MESSAGES.RATE_LIMITED_OTP);

    const networkErr = classifyAuthError(new TypeError('Failed to fetch'), 'signin');
    assert.equal(networkErr.code, 'network_error');
    assert.equal(networkErr.message, 'Connection error. Please try again in a moment.');
  });

  it('enforces strict Sign-Up validation for required fields, email format, password strength, and Confirm Password match', () => {
    assert.equal(isValidEmailFormat('  student@gmail.com '), true);
    assert.equal(isValidEmailFormat('not-an-email'), false);
    assert.equal(isValidEmailFormat('student@domain'), false);

    const base = {
      fullName: 'Aayush Adhikari',
      email: 'aayush@gmail.com',
      city: 'Kathmandu',
      qualification: 'NEB +2 Science (PCM / PCB)',
      targetCourse: 'B.Tech Computer Science & Engineering (AI/ML)',
      password: 'Password1',
      confirmPassword: 'Password1'
    };

    assert.equal(validateSignUpFormFields(base).isValid, true);
    assert.equal(validateSignUpFormFields({ ...base, fullName: ' ' }).isValid, false);
    assert.equal(validateSignUpFormFields({ ...base, email: 'bad@' }).isValid, false);
    assert.equal(validateSignUpFormFields({ ...base, password: '' }).isValid, false);
    assert.equal(validateSignUpFormFields({ ...base, password: 'short', confirmPassword: 'short' }).isValid, false);
    assert.equal(validateSignUpFormFields({ ...base, confirmPassword: '' }).isValid, false);
    assert.match(
      validateSignUpFormFields({ ...base, confirmPassword: 'Password2' }).errorMessage || '',
      /do not match/i
    );
  });
});
