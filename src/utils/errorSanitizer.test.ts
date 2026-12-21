import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AUTH_ERROR_MESSAGES,
  classifyAuthError,
  formatAuthErrorMessage,
  isDuplicateAuthError,
  isDuplicateAuthResponse,
  normalizeAuthEmail,
  sanitizeUserFacingError,
  sanitizeUserFacingText
} from './errorSanitizer.ts';

test('formatAuthErrorMessage maps common auth errors and never leaks Supabase branding', () => {
  const invalidCreds = formatAuthErrorMessage('Invalid login credentials', 'signin');
  assert.equal(invalidCreds, AUTH_ERROR_MESSAGES.INVALID_CREDENTIALS);
  assert.equal(invalidCreds, 'Invalid email or password. Please try again.');

  const unconfirmed = formatAuthErrorMessage('Email not confirmed', 'signin');
  assert.equal(unconfirmed, AUTH_ERROR_MESSAGES.EMAIL_NOT_CONFIRMED);
  assert.equal(unconfirmed, 'Please verify your email address before signing in.');

  const duplicateErr = formatAuthErrorMessage('User already registered', 'signup');
  assert.equal(duplicateErr, AUTH_ERROR_MESSAGES.EMAIL_EXISTS);
  assert.equal(duplicateErr, 'An account with this email already exists. Please sign in instead.');

  const networkErr = formatAuthErrorMessage('Failed to fetch', 'signin');
  assert.equal(networkErr, AUTH_ERROR_MESSAGES.NETWORK_ERROR);
  assert.equal(networkErr, 'Connection error. Please try again in a moment.');

  const rawProviderErr = formatAuthErrorMessage(
    'Supabase AuthApiError: GoTrue service unavailable (status 503)',
    'signin'
  );
  assert.equal(rawProviderErr.toLowerCase().includes('supabase'), false);
  assert.equal(rawProviderErr.toLowerCase().includes('gotrue'), false);
  assert.equal(rawProviderErr, 'Connection error. Please try again in a moment.');

  const rateLimit = formatAuthErrorMessage('over_email_send_rate_limit', 'signup');
  assert.equal(rateLimit, AUTH_ERROR_MESSAGES.RATE_LIMITED_OTP);
  assert.equal(rateLimit, 'Too many OTP requests were sent. Please wait 60 seconds before retrying.');

  const genericRateLimit = formatAuthErrorMessage({ status: 429, message: 'Too many requests' }, 'signin');
  assert.equal(genericRateLimit, AUTH_ERROR_MESSAGES.RATE_LIMITED_GENERIC);

  const expiredOtp = formatAuthErrorMessage('Token has expired or is invalid', 'otp');
  assert.equal(expiredOtp, AUTH_ERROR_MESSAGES.OTP_EXPIRED);

  const invalidOtp = formatAuthErrorMessage('Invalid verification code', 'otp');
  assert.equal(invalidOtp, AUTH_ERROR_MESSAGES.OTP_INVALID);
});

test('duplicate detection handles explicit errors, HTTP 409, and empty Supabase identities', () => {
  assert.equal(normalizeAuthEmail('  Student.A@Gmail.COM  '), 'student.a@gmail.com');
  assert.equal(isDuplicateAuthError('User already registered'), true);
  assert.equal(isDuplicateAuthError({ code: 'email_exists', message: 'exists' }), true);
  assert.equal(isDuplicateAuthError({ status: 409, message: 'conflict' }), true);
  assert.equal(isDuplicateAuthError('Invalid login credentials'), false);

  assert.equal(isDuplicateAuthResponse({ user: { identities: [] } }), true);
  assert.equal(isDuplicateAuthResponse({ user: { identities: [{ id: 'id-1' }] } }), false);
  assert.equal(isDuplicateAuthResponse({ user: null }), false);

  const classified = classifyAuthError({ status: 500, message: 'Internal server error' }, 'signin');
  assert.equal(classified.code, 'network_error');
  assert.equal(classified.message, 'Connection error. Please try again in a moment.');
});

test('sanitizeUserFacingError shields raw database and provider errors', () => {
  const rlsErr = sanitizeUserFacingError(
    'new row violates row-level security policy for table "profiles" in Supabase',
    'Unable to save your profile right now. Please try again.'
  );
  assert.equal(rlsErr, 'Unable to save your profile right now. Please try again.');
  assert.equal(rlsErr.toLowerCase().includes('supabase'), false);

  const pgrstErr = sanitizeUserFacingError(
    'PGRST301: JWT expired',
    'Your session has expired. Please sign in again.'
  );
  assert.equal(pgrstErr, 'Your session has expired. Please sign in again.');

  const cleanErr = sanitizeUserFacingError('Please enter a valid phone number.');
  assert.equal(cleanErr, 'Please enter a valid phone number.');
});

test('sanitizeUserFacingText removes legacy Supabase wording cleanly', () => {
  const legacyNote =
    'Tracking ID: US-123456. Welcome to UniKhoj! Your admission application has been logged in Supabase and assigned to Senior Counselor Ankit.';
  const cleaned = sanitizeUserFacingText(legacyNote);
  assert.equal(cleaned.toLowerCase().includes('supabase'), false);
  assert.ok(cleaned.includes('securely logged'));
});
