import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateLeadInput,
  isDuplicateLead,
  formatLeadEmailSubject,
  generateLeadEmailText,
  exportLeadsToCsv
} from './leadManagement.ts';
import { StudentLead } from '../types/index.ts';

test('validateLeadInput requires studentName with at least 2 chars', () => {
  const result = validateLeadInput({ studentName: 'A', phone: '9805007407', consentStatus: true });
  assert.equal(result.isValid, false);
  assert.match(result.errors.studentName, /at least 2 characters/i);
});

test('validateLeadInput validates phone number format', () => {
  const invalid = validateLeadInput({ studentName: 'Ramesh', phone: '123', consentStatus: true });
  assert.equal(invalid.isValid, false);
  assert.ok(invalid.errors.phone);

  const valid = validateLeadInput({ studentName: 'Ramesh', phone: '+977 9805007407', consentStatus: true });
  assert.equal(valid.isValid, true);
});

test('validateLeadInput checks consent', () => {
  const noConsent = validateLeadInput({ studentName: 'Ramesh', phone: '9805007407', consentStatus: false });
  assert.equal(noConsent.isValid, false);
  assert.ok(noConsent.errors.consentStatus);
});

test('isDuplicateLead detects duplicate within 2 minutes window', () => {
  const mockLead: StudentLead = {
    id: 'LEAD-2026-1001',
    timestamp: new Date().toISOString(),
    studentName: 'Aayush Adhikari',
    email: 'aayush@gmail.com',
    phone: '+9779805007407',
    inquiryCategory: 'University Admission',
    sourcePage: 'University Details',
    consentStatus: true,
    assignedStaff: 'Birgunj Head Office',
    leadStatus: 'New',
    emailNotification: {
      status: 'Sent',
      recipient: 'contact@unikhoj.com',
      subject: 'New UniKhoj Student Lead — LEAD-2026-1001 — University Admission',
      attempts: 1
    }
  };

  const dup = isDuplicateLead(
    { phone: '9805007407', email: 'aayush@gmail.com', inquiryCategory: 'University Admission' },
    [mockLead],
    2
  );

  assert.ok(dup, 'Should detect duplicate lead with same phone and category');
  assert.equal(dup?.id, 'LEAD-2026-1001');

  // Different category should not be blocked as duplicate
  const diffCategory = isDuplicateLead(
    { phone: '9805007407', email: 'aayush@gmail.com', inquiryCategory: '50+ Scholarships Pack' },
    [mockLead],
    2
  );
  assert.equal(diffCategory, undefined);
});

test('formatLeadEmailSubject produces exact requested format', () => {
  const subject = formatLeadEmailSubject('LEAD-2026-7890', 'COMPEX Quota');
  assert.equal(subject, 'New UniKhoj Student Lead — LEAD-2026-7890 — COMPEX Quota');
});

test('generateLeadEmailText includes admin link and student details', () => {
  const mockLead: StudentLead = {
    id: 'LEAD-2026-2002',
    timestamp: new Date().toISOString(),
    studentName: 'Suman Thapa',
    email: 'suman@example.com',
    phone: '+9779805007407',
    cityNepal: 'Birgunj',
    inquiryCategory: 'University Admission',
    interestedUniversity: 'Chandigarh University',
    course: 'B.Tech CSE',
    budget: '₹2.5 Lakh/yr',
    sourcePage: 'Hero Quick Inquiry',
    consentStatus: true,
    assignedStaff: 'Birgunj Head Office',
    leadStatus: 'New',
    emailNotification: {
      status: 'Queued',
      recipient: 'contact@unikhoj.com',
      subject: 'New UniKhoj Student Lead — LEAD-2026-2002 — University Admission',
      attempts: 0
    }
  };

  const text = generateLeadEmailText(mockLead, 'https://unikhoj.com');
  assert.ok(text.includes('LEAD-2026-2002'));
  assert.ok(text.includes('Suman Thapa'));
  assert.ok(text.includes('Birgunj'));
  assert.ok(text.includes('https://unikhoj.com/admin?lead=LEAD-2026-2002'));
});

test('exportLeadsToCsv generates valid CSV formatted rows', () => {
  const leads: StudentLead[] = [
    {
      id: 'LEAD-1',
      timestamp: '2026-10-22T10:00:00Z',
      studentName: 'Anita Sharma',
      email: 'anita@test.com',
      phone: '9800000000',
      cityNepal: 'Kathmandu',
      inquiryCategory: 'Scholarship Assistance',
      sourcePage: 'Scholarship Directory',
      consentStatus: true,
      assignedStaff: 'Kathmandu Desk',
      leadStatus: 'New',
      emailNotification: { status: 'Sent', recipient: 'contact@unikhoj.com', subject: 'test', attempts: 1 }
    }
  ];

  const csv = exportLeadsToCsv(leads);
  assert.ok(csv.includes('"Lead ID","Timestamp"'));
  assert.ok(csv.includes('"Anita Sharma"'));
  assert.ok(csv.includes('"Kathmandu"'));
});
