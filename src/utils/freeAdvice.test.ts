import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizePhoneForWhatsAppAndTel,
  validateFreeAdviceInput,
  buildFreeAdviceAdminEmail
} from './freeAdvice.ts';

describe('Free Advice validation, phone sanitization & actionable admin email', () => {
  it('rejects empty fields, invalid emails, bad phone numbers, and triggers honeypot protection', () => {
    const bot = validateFreeAdviceInput({
      fullName: 'Bot User',
      phone: '+977 9805007407',
      email: 'bot@gmail.com',
      qualification: 'NEB +2 Science (PCM / PCB)',
      preferredProgramOrDestination: 'B.Tech CSE',
      website: 'https://spam.example.com'
    });
    assert.equal(bot.valid, false);
    assert.equal(bot.isBotSpam, true);

    const invalidEmail = validateFreeAdviceInput({
      fullName: 'Aarav Shrestha',
      phone: '+977 9805007407',
      email: 'not-an-email',
      qualification: 'NEB +2 Science (PCM / PCB)',
      preferredProgramOrDestination: 'B.Tech CSE'
    });
    assert.equal(invalidEmail.valid, false);
    assert.ok(invalidEmail.fieldErrors.email);

    const shortPhone = validateFreeAdviceInput({
      fullName: 'Aarav Shrestha',
      phone: '12345',
      email: 'aarav@gmail.com',
      qualification: 'NEB +2 Science (PCM / PCB)',
      preferredProgramOrDestination: 'B.Tech CSE'
    });
    assert.equal(shortPhone.valid, false);
    assert.ok(shortPhone.fieldErrors.phone);
  });

  it('preserves international country codes while normalizing 10-digit Nepali mobile numbers', () => {
    const nepalLocal = sanitizePhoneForWhatsAppAndTel('9805007407');
    assert.equal(nepalLocal.whatsappDigits, '9779805007407');
    assert.equal(nepalLocal.telHref, 'tel:+9779805007407');

    const indianPhone = sanitizePhoneForWhatsAppAndTel('+91 9876543210');
    assert.equal(indianPhone.whatsappDigits, '919876543210');
    assert.equal(indianPhone.telHref, 'tel:+919876543210');

    const usPhone = sanitizePhoneForWhatsAppAndTel('+1 415 555 0199');
    assert.equal(usPhone.whatsappDigits, '14155550199');
    assert.equal(usPhone.telHref, 'tel:+14155550199');
  });

  it('builds actionable admin email with ticket subject, copy block, WhatsApp, tel, and mailto links', () => {
    const email = buildFreeAdviceAdminEmail({
      ticketId: 'UK-ADV-9F21C4',
      fullName: 'Sita Gurung',
      phone: '+977 9841002233',
      email: 'sita.gurung@gmail.com',
      qualification: 'NEB +2 Science (PCM / PCB)',
      preferredProgramOrDestination: 'MBBS / VIT Vellore',
      message: 'Looking for SAARC scholarship options.',
      submittedAtIso: '2026-04-10T10:15:00.000Z',
      appUrl: 'https://unikhoj.com'
    });

    assert.equal(email.subject, '[New Free Advice Ticket: #UK-ADV-9F21C4] Sita Gurung - MBBS / VIT Vellore');
    assert.ok(email.html.includes('<pre'));
    assert.ok(email.html.includes('https://wa.me/9779841002233?text='));
    assert.ok(email.html.includes('tel:+9779841002233'));
    assert.ok(email.html.includes('mailto:sita.gurung%40gmail.com'));
    assert.ok(email.html.includes('https://unikhoj.com/admin'));
    assert.ok(email.text.includes('https://unikhoj.com/admin'));
    assert.ok(email.copyBlockText.includes('Ticket ID: #UK-ADV-9F21C4'));
    assert.ok(email.copyBlockText.includes('Status: Open'));
    assert.ok(email.text.includes('https://wa.me/9779841002233?text='));
  });

  it('preserves SendGrid Verified Single Sender SMTP_FROM and rejects placeholder env credentials', async () => {
    const prevEnv = {
      SMTP_HOST: process.env.SMTP_HOST,
      SMTP_PORT: process.env.SMTP_PORT,
      SMTP_USER: process.env.SMTP_USER,
      SMTP_PASS: process.env.SMTP_PASS,
      SMTP_FROM: process.env.SMTP_FROM,
      RESEND_API_KEY: process.env.RESEND_API_KEY
    };

    try {
      const { resolveSmtpConfig, isEmailConfigured } = await import('../server/emailService.ts');

      process.env.RESEND_API_KEY = '<your_resend_api_key>';
      process.env.SMTP_HOST = 'smtp.sendgrid.net';
      process.env.SMTP_PORT = '587';
      process.env.SMTP_USER = 'apikey';
      process.env.SMTP_PASS = '<your_sendgrid_api_key>';
      process.env.SMTP_FROM = 'UniKhoj <unisathicontact@gmail.com>';

      assert.equal(resolveSmtpConfig().configured, false);
      assert.equal(isEmailConfigured(), false);

      process.env.SMTP_PASS = 'SG.test_key_placeholder';
      const sgConfig = resolveSmtpConfig();
      assert.equal(sgConfig.configured, true);
      assert.equal(sgConfig.host, 'smtp.sendgrid.net');
      assert.equal(sgConfig.port, 587);
      assert.equal(sgConfig.user, 'apikey');
      assert.equal(sgConfig.from, 'UniKhoj <unisathicontact@gmail.com>');
    } finally {
      for (const [k, v] of Object.entries(prevEnv)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  });
});
