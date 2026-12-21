import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  cleanApiKeyValue,
  cleanEnvValue,
  isPlaceholderEnvValue,
  loadEnvironmentFiles,
  resolveSupabaseServerConfig,
  buildSupabaseRestHeaders,
  getSafeEnvStartupDiagnostics
} from './loadEnv.ts';
import {
  dispatchTransactionalEmail,
  getAdminNotificationRecipients,
  getEmailProviderInfo,
  resetResendAuthCacheForTests,
  resolveSmtpConfig,
  sendEmailOtpCode,
  sendFreeAdviceTicketEmail
} from './emailService.ts';

function snapshotEnv(keys: string[]): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const k of keys) out[k] = process.env[k];
  return out;
}

function restoreEnv(snapshot: Record<string, string | undefined>) {
  for (const [k, v] of Object.entries(snapshot)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
}

const TRACKED_ENV_KEYS = [
  'APP_URL',
  'ADMIN_EMAIL',
  'LEAD_NOTIFICATION_EMAIL',
  'RESEND_API_KEY',
  'RESEND_FROM',
  'SMTP_HOST',
  'SMTP_PORT',
  'SMTP_USER',
  'SMTP_PASS',
  'SMTP_FROM',
  'SENDGRID_API_KEY',
  'SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_SECRET_KEY'
];

describe('.env/.env.local loading, quote sanitization, and secret-free startup diagnostics', () => {
  it('trims whitespace and accidental matching quotes from env values, strips Bearer prefix on keys, and never overwrites runtime secrets', () => {
    assert.equal(cleanEnvValue('  "re_test_123"  '), 're_test_123');
    assert.equal(cleanEnvValue(" 'UniKhoj <unisathicontact@gmail.com>' "), 'UniKhoj <unisathicontact@gmail.com>');
    assert.equal(cleanApiKeyValue('  "Bearer SG.cleaned_key_123"  '), 'SG.cleaned_key_123');
    assert.equal(isPlaceholderEnvValue('<your_resend_api_key>'), true);

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'unikhoj-env-test-'));
    const prev = snapshotEnv(TRACKED_ENV_KEYS);
    for (const k of TRACKED_ENV_KEYS) delete process.env[k];

    try {
      // Simulate runtime AI Studio secret already set in process.env
      process.env.SMTP_PASS = 'SG.runtime_ai_studio_secret';
      process.env.RESEND_API_KEY = '<your_resend_api_key>';

      fs.writeFileSync(
        path.join(tmpDir, '.env'),
        [
          'APP_URL=" https://unikhoj.com "',
          'ADMIN_EMAIL="unisathicontact@gmail.com"',
          'RESEND_API_KEY="re_test_from_dotenv"',
          'RESEND_FROM="UniKhoj <noreply@unikhoj.com>"',
          'SMTP_HOST=smtp.sendgrid.net',
          'SMTP_PORT="587"',
          'SMTP_USER="apikey"',
          'SMTP_PASS="<your_sendgrid_api_key>"',
          'SMTP_FROM="UniKhoj <unisathicontact@gmail.com>"',
          'SENDGRID_API_KEY=""',
          'SUPABASE_URL="https://yjyhqqiqoumnhfemifrw.supabase.co"',
          'SUPABASE_SERVICE_ROLE_KEY="sb_secret_test_key_value"'
        ].join('\n')
      );
      fs.writeFileSync(
        path.join(tmpDir, '.env.local'),
        'APP_URL="https://unikhoj.com"\n'
      );

      const loaded = loadEnvironmentFiles(tmpDir);
      assert.deepEqual(loaded.loadedFiles, ['.env', '.env.local']);
      assert.equal(process.env.APP_URL, 'https://unikhoj.com');
      // Runtime secret MUST NOT be overwritten by placeholder in .env
      assert.equal(process.env.SMTP_PASS, 'SG.runtime_ai_studio_secret');
      // Placeholder runtime RESEND_API_KEY may be populated by real key in .env, while empty SENDGRID_API_KEY in .env stays unset
      assert.equal(process.env.RESEND_API_KEY, 're_test_from_dotenv');
      assert.equal(process.env.SENDGRID_API_KEY, undefined);
      assert.equal(process.env.SUPABASE_SERVICE_ROLE_KEY, 'sb_secret_test_key_value');

      // Explicit .env.local non-placeholder override should update runtime value
      fs.writeFileSync(path.join(tmpDir, '.env.local'), 'SMTP_PASS="SG.local_override_key"\nSMTP_FROM=""\n');
      loadEnvironmentFiles(tmpDir);
      assert.equal(process.env.SMTP_PASS, 'SG.local_override_key');
      assert.equal(process.env.SMTP_FROM, 'UniKhoj <unisathicontact@gmail.com>');

      const diagnostics = getSafeEnvStartupDiagnostics();
      const serialized = JSON.stringify(diagnostics);
      assert.equal(diagnostics.providers.resend.configured, true);
      assert.equal(diagnostics.providers.smtp.configured, true);
      assert.equal(diagnostics.providers.smtp.host, 'smtp.sendgrid.net');
      assert.equal(diagnostics.providers.smtp.port, 587);
      assert.equal(diagnostics.providers.supabase.keyMode, 'service_role_secret');
      assert.equal(serialized.includes('re_test_from_dotenv'), false);
      assert.equal(serialized.includes('SG.runtime_ai_studio_secret'), false);
      assert.equal(serialized.includes('sb_secret_test_key_value'), false);

      const providerInfo = getEmailProviderInfo();
      assert.equal(providerInfo.configured, true);
      assert.equal(providerInfo.primaryProvider, 'Resend API');
      assert.equal(providerInfo.fallbackProvider, 'Twilio SendGrid SMTP');
      assert.equal(providerInfo.appUrl, 'https://unikhoj.com');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
      restoreEnv(prev);
    }
  });
});

describe('Supabase server key compatibility (service role JWT & sb_secret_*)', () => {
  it('supports SUPABASE_SERVICE_ROLE_KEY and SUPABASE_SECRET_KEY without exposing sb_secret_* as JWT Bearer', () => {
    const opaqueCfg = resolveSupabaseServerConfig({
      SUPABASE_URL: ' https://yjyhqqiqoumnhfemifrw.supabase.co/ ',
      SUPABASE_SECRET_KEY: ' "sb_secret_example_opaque_key" '
    });
    assert.equal(opaqueCfg.url, 'https://yjyhqqiqoumnhfemifrw.supabase.co');
    assert.equal(opaqueCfg.key, 'sb_secret_example_opaque_key');
    assert.equal(opaqueCfg.keyType, 'service_role_secret');
    assert.equal(opaqueCfg.isOpaqueSecretKey, true);

    const opaqueHeaders = buildSupabaseRestHeaders(opaqueCfg.key, { Accept: 'application/json' });
    assert.equal(opaqueHeaders.apikey, 'sb_secret_example_opaque_key');
    assert.equal('Authorization' in opaqueHeaders, false);

    const jwtHeaders = buildSupabaseRestHeaders('eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.sig');
    assert.equal(jwtHeaders.apikey, 'eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.sig');
    assert.equal(jwtHeaders.Authorization, 'Bearer eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.sig');
  });
});

describe('Dual-provider email fallback & APP_URL / ADMIN_EMAIL integration', () => {
  it('automatically falls back from Resend rejection to SendGrid SMTP (port 587 STARTTLS), and to SendGrid HTTP API if SMTP port fails', async () => {
    const prev = snapshotEnv(TRACKED_ENV_KEYS);
    try {
      process.env.APP_URL = 'https://unikhoj.com';
      process.env.ADMIN_EMAIL = 'unisathicontact@gmail.com';
      process.env.RESEND_API_KEY = 're_test_sandbox_key';
      process.env.RESEND_FROM = 'UniKhoj <noreply@unikhoj.com>';
      process.env.SMTP_HOST = 'smtp.sendgrid.net';
      process.env.SMTP_PORT = '587';
      process.env.SMTP_USER = 'apikey';
      process.env.SMTP_PASS = 'SG.test_sendgrid_key_123';
      process.env.SMTP_FROM = 'UniKhoj <unisathicontact@gmail.com>';

      const smtpCfg = resolveSmtpConfig();
      assert.equal(smtpCfg.configured, true);
      assert.equal(smtpCfg.requireTLS, true);
      assert.equal(smtpCfg.secure, false);
      assert.equal(smtpCfg.from, 'UniKhoj <unisathicontact@gmail.com>');
      assert.deepEqual(getAdminNotificationRecipients(), ['unisathicontact@gmail.com']);

      // 1. Resend rejects with 403 -> falls back cleanly to SendGrid SMTP
      let capturedSmtpMail: any = null;
      const resendRejectFetch = (async () =>
        new Response(JSON.stringify({ message: 'Domain unikhoj.com is not verified in Resend' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' }
        })) as typeof fetch;

      const fakeSmtpCreateTransport = ((opts: any) => {
        assert.equal(opts.host, 'smtp.sendgrid.net');
        assert.equal(opts.port, 587);
        assert.equal(opts.requireTLS, true);
        return {
          sendMail: async (mail: any) => {
            capturedSmtpMail = mail;
            return { messageId: 'smtp-msg-587' };
          }
        } as any;
      }) as any;

      const fallbackToSmtp = await dispatchTransactionalEmail(
        {
          to: ['student@gmail.com'],
          subject: '123456 is your UniKhoj 6-Digit Verification Code',
          html: '<p>Code: 123456</p>',
          text: 'Code: 123456',
          allowSendGrid: true
        },
        { fetchFn: resendRejectFetch, createTransportFn: fakeSmtpCreateTransport }
      );
      assert.equal(fallbackToSmtp.success, true);
      assert.equal(fallbackToSmtp.provider, 'smtp');
      assert.equal(fallbackToSmtp.messageId, 'smtp-msg-587');
      assert.equal(capturedSmtpMail.from, 'UniKhoj <unisathicontact@gmail.com>');

      // 2. Resend rejects AND SMTP socket times out -> falls back cleanly to SendGrid v3 HTTP API
      let capturedSgBody: any = null;
      const dualFetchMock = (async (url: string | URL | Request, init?: RequestInit) => {
        const target = String(url);
        if (target.includes('api.resend.com')) {
          return new Response(JSON.stringify({ message: 'Forbidden' }), { status: 403 });
        }
        if (target.includes('api.sendgrid.com')) {
          capturedSgBody = JSON.parse(String(init?.body || '{}'));
          return new Response(null, { status: 202, headers: { 'x-message-id': 'sg-http-202' } });
        }
        throw new Error(`Unexpected fetch URL: ${target}`);
      }) as typeof fetch;

      const failingSmtpTransport = (() => ({
        sendMail: async () => {
          throw new Error('connect ETIMEDOUT smtp.sendgrid.net:587');
        }
      })) as any;

      const fallbackToSgHttp = await dispatchTransactionalEmail(
        {
          to: ['unisathicontact@gmail.com'],
          subject: '[New Free Advice Ticket: #UK-ADV-ABC123]',
          html: '<p>Ticket details</p>',
          text: 'Ticket details',
          allowSendGrid: true
        },
        { fetchFn: dualFetchMock, createTransportFn: failingSmtpTransport }
      );
      assert.equal(fallbackToSgHttp.success, true);
      assert.equal(fallbackToSgHttp.provider, 'sendgrid_api');
      assert.equal(fallbackToSgHttp.messageId, 'sg-http-202');
      assert.equal(capturedSgBody.from.email, 'unisathicontact@gmail.com');
      assert.equal(capturedSgBody.personalizations[0].to[0].email, 'unisathicontact@gmail.com');

      // 2a. SendGrid 403 Verified Sender Identity auto-resolves account verified domain/sender and succeeds
      const autoResolveFetch = (async (url: string | URL | Request, init?: RequestInit) => {
        const target = String(url);
        if (target.includes('api.resend.com')) {
          return new Response(JSON.stringify({ message: 'API key is invalid' }), { status: 401 });
        }
        if (target.includes('v3/whitelabel/domains')) {
          return new Response(JSON.stringify([{ domain: 'meraj.com.np', valid: true }]), { status: 200 });
        }
        if (target.includes('v3/verified_senders')) {
          return new Response(JSON.stringify({ results: [] }), { status: 200 });
        }
        if (target.includes('api.sendgrid.com/v3/mail/send')) {
          const body = JSON.parse(String(init?.body || '{}'));
          if (body.from.email === 'unisathicontact@gmail.com') {
            return new Response(
              JSON.stringify({ errors: [{ message: 'The from address does not match a verified Sender Identity.' }] }),
              { status: 403 }
            );
          }
          return new Response(null, { status: 202, headers: { 'x-message-id': `sg-verified-${body.from.email}` } });
        }
        throw new Error(`Unexpected URL: ${target}`);
      }) as typeof fetch;

      const autoResolvedSg = await dispatchTransactionalEmail(
        {
          to: ['student@gmail.com'],
          subject: 'Verify OTP',
          html: '<p>123456</p>',
          text: '123456',
          allowSendGrid: true
        },
        { fetchFn: autoResolveFetch, createTransportFn: failingSmtpTransport }
      );
      assert.equal(autoResolvedSg.success, true);
      assert.equal(autoResolvedSg.provider, 'sendgrid_api');
      assert.equal(autoResolvedSg.messageId, 'sg-verified-noreply@meraj.com.np');

      // 2b. Verify APP_URL appears in OTP email and Free Advice email, and secret redaction works if all providers fail
      let capturedOtpHtml = '';
      let capturedOtpText = '';
      await dispatchTransactionalEmail(
        {
          to: ['student@gmail.com'],
          subject: '654321 is your UniKhoj 6-Digit Verification Code',
          html: '<p><a href="https://unikhoj.com">https://unikhoj.com</a></p>',
          text: 'Code 654321 at https://unikhoj.com',
          allowSendGrid: true
        },
        {
          fetchFn: resendRejectFetch,
          createTransportFn: (() => ({
            sendMail: async (mail: any) => {
              capturedOtpHtml = mail.html;
              capturedOtpText = mail.text;
              return { messageId: 'otp-app-url-ok' };
            }
          })) as any
        }
      );
      assert.ok(capturedOtpHtml.includes('https://unikhoj.com'));
      assert.ok(capturedOtpText.includes('https://unikhoj.com'));

      // Reset circuit breaker before testing redaction when all providers fail
      resetResendAuthCacheForTests();
      const allReject = await dispatchTransactionalEmail(
        {
          to: ['student@gmail.com'],
          subject: 'Test Failure Redaction',
          html: '<p>Test</p>',
          text: 'Test',
          allowSendGrid: true
        },
        {
          fetchFn: (async () =>
            new Response(
              JSON.stringify({ message: 'Invalid key re_secret_1234567890' }),
              { status: 401 }
            )) as typeof fetch,
          createTransportFn: (() => ({
            sendMail: async () => {
              throw new Error('535 Auth failed for SG.secret_abcdefghij');
            }
          })) as any
        }
      );
      assert.equal(allReject.success, false);
      assert.equal(allReject.provider, 'sendgrid_api');
      assert.equal((allReject.providerDiagnostics || '').includes('re_secret_1234567890'), false);
      assert.equal((allReject.providerDiagnostics || '').includes('SG.secret_abcdefghij'), false);
      assert.ok((allReject.providerDiagnostics || '').includes('re_***'));
      assert.ok((allReject.providerDiagnostics || '').includes('SG.***'));

      // 3. No providers configured -> clear queued_fallback diagnostic
      delete process.env.RESEND_API_KEY;
      delete process.env.SMTP_HOST;
      delete process.env.SMTP_PASS;
      delete process.env.SENDGRID_API_KEY;
      const unconfiguredOtp = await sendEmailOtpCode({
        email: 'student@gmail.com',
        otpCode: '654321',
        fullName: 'Aarav',
        purpose: 'signup'
      });
      assert.equal(unconfiguredOtp.success, false);
      assert.equal(unconfiguredOtp.provider, 'queued_fallback');
      assert.match(unconfiguredOtp.errorMessage || '', /not configured/i);

      const unconfiguredFreeAdvice = await sendFreeAdviceTicketEmail({
        ticketId: 'UK-ADV-112233',
        fullName: 'Aarav',
        phone: '+977 9805007407',
        email: 'student@gmail.com',
        qualification: 'NEB +2 Science (PCM / PCB)',
        preferredProgramOrDestination: 'B.Tech CSE'
      });
      assert.equal(unconfiguredFreeAdvice.success, false);
      assert.equal(unconfiguredFreeAdvice.recipient, 'unisathicontact@gmail.com');
    } finally {
      resetResendAuthCacheForTests();
      restoreEnv(prev);
    }
  });

  it('caches invalid Resend API key fingerprints on HTTP 401 and automatically re-enables on key rotation', async () => {
    const prev = snapshotEnv(TRACKED_ENV_KEYS);
    resetResendAuthCacheForTests();
    try {
      process.env.RESEND_API_KEY = 're_invalid_key_001';
      process.env.SMTP_HOST = 'smtp.sendgrid.net';
      process.env.SMTP_PORT = '587';
      process.env.SMTP_USER = 'apikey';
      process.env.SMTP_PASS = 'SG.valid_fallback_key';
      process.env.SMTP_FROM = 'UniKhoj <unisathicontact@gmail.com>';

      let resendCalls = 0;
      const mockFetch = (async (url: string | URL | Request) => {
        if (String(url).includes('api.resend.com')) {
          resendCalls++;
          const keyMatchesNew = process.env.RESEND_API_KEY === 're_valid_rotated_002';
          return new Response(
            JSON.stringify(keyMatchesNew ? { id: 'resend-ok-2' } : { message: 'API key is invalid' }),
            { status: keyMatchesNew ? 200 : 401 }
          );
        }
        throw new Error(`Unexpected fetch URL: ${String(url)}`);
      }) as typeof fetch;

      const okSmtpTransport = (() => ({
        sendMail: async () => ({ messageId: 'sg-fallback-ok' })
      })) as any;

      // 1st email: hits Resend -> 401 -> falls back to SendGrid
      const first = await dispatchTransactionalEmail(
        { to: ['a@example.com'], subject: 'One', html: '<p>1</p>', text: '1' },
        { fetchFn: mockFetch, createTransportFn: okSmtpTransport }
      );
      assert.equal(first.success, true);
      assert.equal(first.provider, 'smtp');
      assert.equal(resendCalls, 1);

      // 2nd email with same invalid key: skips Resend completely, delivers directly via SendGrid
      const second = await dispatchTransactionalEmail(
        { to: ['b@example.com'], subject: 'Two', html: '<p>2</p>', text: '2' },
        { fetchFn: mockFetch, createTransportFn: okSmtpTransport }
      );
      assert.equal(second.success, true);
      assert.equal(second.provider, 'smtp');
      assert.equal(resendCalls, 1);

      // Rotating RESEND_API_KEY clears bypass automatically for the new key
      process.env.RESEND_API_KEY = 're_valid_rotated_002';
      const third = await dispatchTransactionalEmail(
        { to: ['c@example.com'], subject: 'Three', html: '<p>3</p>', text: '3' },
        { fetchFn: mockFetch, createTransportFn: okSmtpTransport }
      );
      assert.equal(third.success, true);
      assert.equal(third.provider, 'resend_api');
      assert.equal(third.messageId, 'resend-ok-2');
      assert.equal(resendCalls, 2);
    } finally {
      resetResendAuthCacheForTests();
      restoreEnv(prev);
    }
  });
});
