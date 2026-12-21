import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  validatePasswordStrength,
  parseOtpDigitsArray,
  applyOtpDigitInput,
  validateOtpDigitsRealtime,
  validateStudentProfileFields,
  mergeLeadAndStudentProfile,
  upsertDeduplicatedStudentLead
} from './authValidation.ts';
import type { StudentLead } from '../types/index.ts';

describe('validatePasswordStrength', () => {
  it('rejects passwords shorter than 8 characters or missing required character classes', () => {
    const tooShort = validatePasswordStrength('Abc123');
    assert.equal(tooShort.isValid, false);
    assert.equal(tooShort.minLength, false);

    const noUpper = validatePasswordStrength('abcdefg123');
    assert.equal(noUpper.isValid, false);
    assert.equal(noUpper.hasUppercase, false);

    const noLower = validatePasswordStrength('ABCDEFG123');
    assert.equal(noLower.isValid, false);
    assert.equal(noLower.hasLowercase, false);

    const noDigit = validatePasswordStrength('Abcdefghij');
    assert.equal(noDigit.isValid, false);
    assert.equal(noDigit.hasDigit, false);
  });

  it('accepts strong passwords with uppercase, lowercase, digit, and >= 8 chars', () => {
    const valid = validatePasswordStrength('UniKhoj2026');
    assert.equal(valid.isValid, true);
    assert.equal(valid.minLength, true);
    assert.equal(valid.hasUppercase, true);
    assert.equal(valid.hasLowercase, true);
    assert.equal(valid.hasDigit, true);
    assert.equal(valid.passedCount, 4);
    assert.equal(valid.errorMessage, null);
  });
});

describe('parseOtpDigitsArray, applyOtpDigitInput & validateOtpDigitsRealtime', () => {
  it('parses pasted OTP string into 6 clean digit slots', () => {
    assert.deepEqual(parseOtpDigitsArray('583921'), ['5', '8', '3', '9', '2', '1']);
    assert.deepEqual(parseOtpDigitsArray('482-910'), ['4', '8', '2', '9', '1', '0']);
    assert.deepEqual(
      parseOtpDigitsArray('2026 UniKhoj: Your 6-digit verification code is 739104.'),
      ['7', '3', '9', '1', '0', '4']
    );
    assert.deepEqual(parseOtpDigitsArray('12'), ['1', '2', '', '', '', '']);
  });

  it('rejects non-digit input without advancing focus and flags rejectedNonDigit', () => {
    const empty = ['', '', '', '', '', ''];
    const res = applyOtpDigitInput(empty, 0, 'a');
    assert.deepEqual(res.digits, ['', '', '', '', '', '']);
    assert.equal(res.nextFocusIndex, 0);
    assert.equal(res.rejectedNonDigit, true);
    assert.equal(res.didAdvance, false);

    const validation = validateOtpDigitsRealtime(res.digits, res.rejectedNonDigit);
    assert.equal(validation.statusType, 'invalid_char');
    assert.equal(validation.isValid, false);
  });

  it('accepts single digit entry, advances focus to next field, and replaces existing digit cleanly', () => {
    const step1 = applyOtpDigitInput(['', '', '', '', '', ''], 0, '4');
    assert.deepEqual(step1.digits, ['4', '', '', '', '', '']);
    assert.equal(step1.nextFocusIndex, 1);
    assert.equal(step1.rejectedNonDigit, false);
    assert.equal(step1.didAdvance, true);

    // Typing a new digit into a field that already has '4' replaces '4' with '9' and advances to index 1
    const replaced = applyOtpDigitInput(['4', '2', '1', '', '', ''], 0, '49');
    assert.deepEqual(replaced.digits, ['9', '2', '1', '', '', '']);
    assert.equal(replaced.nextFocusIndex, 1);
    assert.equal(replaced.rejectedNonDigit, false);

    // Typing a non-digit into a field that already has '9' keeps '9' and stays at index 0
    const nonDigitOnExisting = applyOtpDigitInput(replaced.digits, 0, '9x');
    assert.deepEqual(nonDigitOnExisting.digits, ['9', '2', '1', '', '', '']);
    assert.equal(nonDigitOnExisting.nextFocusIndex, 0);
    assert.equal(nonDigitOnExisting.rejectedNonDigit, true);
  });

  it('reports valid real-time status when all 6 digits are entered', () => {
    const full = validateOtpDigitsRealtime(['4', '8', '2', '9', '1', '0'], false);
    assert.equal(full.isValid, true);
    assert.equal(full.filledCount, 6);
    assert.equal(full.remainingCount, 0);
    assert.equal(full.statusType, 'valid');
  });
});

describe('mergeLeadAndStudentProfile & upsertDeduplicatedStudentLead', () => {
  it('merges lead input into a normalized UserAccount and deduplicates leads by email', () => {
    const profile = mergeLeadAndStudentProfile({
      full_name: 'Bishal Nepal',
      email: 'Bishal.Nepal@Gmail.com',
      phone: '+977 9841223344',
      city: 'Birgunj, Nepal',
      qualification: 'NEB +2 Science (PCM / PCB)',
      target_course: 'B.Tech Computer Science & Engineering (AI/ML)',
      avatar_url: 'https://example.com/avatar.webp'
    });

    assert.equal(profile.name, 'Bishal Nepal');
    assert.equal(profile.email, 'bishal.nepal@gmail.com');
    assert.equal(profile.address, 'Birgunj, Nepal');
    assert.equal(profile.avatar, 'https://example.com/avatar.webp');

    const baseLead: StudentLead = {
      id: 'LEAD-2026-1111',
      timestamp: '2026-03-01T00:00:00.000Z',
      studentName: 'Bishal Nepal',
      email: 'bishal.nepal@gmail.com',
      phone: '+977 9841223344',
      inquiryCategory: 'Free Expert Career Advice',
      course: 'BCA',
      cityNepal: 'Kathmandu',
      sourcePage: 'AuthModal',
      consentStatus: true,
      assignedStaff: 'Birgunj Head Office',
      leadStatus: 'New',
      emailNotification: {
        status: 'Sent',
        recipient: 'contact@unikhoj.com',
        subject: 'Lead',
        attempts: 1
      }
    };

    const updatedLead: StudentLead = {
      ...baseLead,
      id: 'LEAD-2026-9999',
      course: 'B.Tech Computer Science & Engineering (AI/ML)',
      cityNepal: 'Birgunj, Nepal'
    };

    const deduplicated = upsertDeduplicatedStudentLead([baseLead], updatedLead);
    assert.equal(deduplicated.length, 1);
    assert.equal(deduplicated[0].id, 'LEAD-2026-1111');
    assert.equal(deduplicated[0].course, 'B.Tech Computer Science & Engineering (AI/ML)');
    assert.equal(deduplicated[0].cityNepal, 'Birgunj, Nepal');
  });

  it('validates required student profile fields strictly without hardcoded city or course fallbacks', () => {
    assert.equal(
      validateStudentProfileFields({
        fullName: 'Sita Sharma',
        city: '',
        qualification: 'NEB +2 Science (PCM / PCB)',
        targetCourse: 'B.Tech Computer Science & Engineering (AI/ML)'
      }).isValid,
      false
    );

    assert.equal(
      validateStudentProfileFields({
        fullName: 'Sita Sharma',
        city: 'Pokhara',
        qualification: '',
        targetCourse: 'B.Tech Computer Science & Engineering (AI/ML)'
      }).isValid,
      false
    );

    assert.equal(
      validateStudentProfileFields({
        fullName: 'Sita Sharma',
        city: 'Pokhara',
        qualification: 'NEB +2 Science (PCM / PCB)',
        targetCourse: ''
      }).isValid,
      false
    );

    const valid = validateStudentProfileFields({
      fullName: 'Sita Sharma',
      city: 'Pokhara',
      qualification: 'NEB +2 Science (PCM / PCB)',
      targetCourse: 'BBA (Bachelor of Business Administration)'
    });
    assert.equal(valid.isValid, true);
    assert.equal(valid.errorMessage, null);

    const emptyProfile = mergeLeadAndStudentProfile({
      full_name: 'Sita Sharma',
      email: 'sita@example.com',
      phone: '',
      city: '',
      qualification: '',
      target_course: ''
    });
    assert.equal(emptyProfile.address, '');
    assert.equal(emptyProfile.cityInNepal, '');
    assert.equal(emptyProfile.courseInterest, '');
  });
});

