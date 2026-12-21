import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isStudentProfileComplete,
  normalizeStudentProfile,
  buildCareerAdviceWhatsAppMessage,
  buildCareerAdviceWhatsAppUrl,
  buildCareerAdviceLeadPayloads,
  CAREER_ADVICE_WHATSAPP_NUMBER,
  CAREER_ADVICE_CATEGORY
} from './careerAdviceFlow.ts';

describe('Free Expert Career Advice Flow Utilities', () => {
  it('returns false when user is null or missing required profile fields', () => {
    assert.equal(isStudentProfileComplete(null), false);
    assert.equal(isStudentProfileComplete(undefined), false);

    // Unauthenticated demo placeholder should require login & profile completion
    assert.equal(
      isStudentProfileComplete({
        id: 'usr-demo-nepali',
        name: 'Kshitiz Bhandari',
        email: 'kshitiz@gmail.com',
        phone: '+977 9841234567',
        role: 'student',
        cityInNepal: 'Kathmandu',
        currentEducation: 'NEB +2 Science',
        courseInterest: 'B.Tech CSE',
        savedUniversityIds: [],
        savedScholarshipIds: [],
        compareListIds: [],
        inquiries: [],
        isVerified: true
      }),
      false
    );

    // Missing courseInterest or address
    assert.equal(
      isStudentProfileComplete({
        id: 'usr-123',
        name: 'Sita Sharma',
        email: 'sita@example.com',
        phone: '+977 9812345678',
        role: 'student',
        cityInNepal: '',
        currentEducation: 'NEB +2 Science',
        courseInterest: '',
        savedUniversityIds: [],
        savedScholarshipIds: [],
        compareListIds: [],
        inquiries: [],
        isVerified: true
      }),
      false
    );
  });

  it('normalizes and validates a complete student profile', () => {
    const profile = normalizeStudentProfile({
      name: 'Rohan Thapa',
      phone: '+977 9841556677',
      email: 'rohan.thapa@gmail.com',
      address: 'Birgunj, Parsa, Nepal',
      qualification: 'NEB +2 Science (PCM)',
      courseInterest: 'B.Tech Computer Science & Engineering'
    });

    assert.equal(isStudentProfileComplete(profile), true);
    assert.equal(profile.name, 'Rohan Thapa');
    assert.equal(profile.phone, '+977 9841556677');
    assert.equal(profile.email, 'rohan.thapa@gmail.com');
    assert.equal(profile.address, 'Birgunj, Parsa, Nepal');
    assert.equal(profile.cityInNepal, 'Birgunj, Parsa, Nepal');
    assert.equal(profile.qualification, 'NEB +2 Science (PCM)');
    assert.equal(profile.courseInterest, 'B.Tech Computer Science & Engineering');
    assert.equal(profile.isProfileComplete, true);
  });

  it('builds a pre-filled WhatsApp URL targeting +9779805007407 with student profile details', () => {
    const profile = normalizeStudentProfile({
      name: 'Anjali Gurung',
      phone: '+977 9801122334',
      email: 'anjali.gurung@gmail.com',
      address: 'Pokhara, Kaski, Nepal',
      qualification: 'Class 12 / +2 Management',
      courseInterest: 'BBA International Business'
    });

    const msg = buildCareerAdviceWhatsAppMessage(profile, 'LEAD-2026-9999');
    assert.ok(msg.includes('Anjali Gurung'));
    assert.ok(msg.includes('+977 9801122334'));
    assert.ok(msg.includes('anjali.gurung@gmail.com'));
    assert.ok(msg.includes('Pokhara, Kaski, Nepal'));
    assert.ok(msg.includes('Class 12 / +2 Management'));
    assert.ok(msg.includes('BBA International Business'));
    assert.ok(msg.includes('LEAD-2026-9999'));

    const url = buildCareerAdviceWhatsAppUrl(profile, 'LEAD-2026-9999');
    assert.ok(url.startsWith(`https://wa.me/${CAREER_ADVICE_WHATSAPP_NUMBER}?text=`));
    assert.equal(CAREER_ADVICE_WHATSAPP_NUMBER, '9779805007407');
    const decoded = decodeURIComponent(url.split('?text=')[1]);
    assert.ok(decoded.includes('Anjali Gurung'));
    assert.ok(decoded.includes('BBA International Business'));
  });

  it('builds lead payloads for Supabase and Admin CRM notification', () => {
    const profile = normalizeStudentProfile({
      name: 'Bikram Karki',
      phone: '+977 9860112233',
      email: 'bikram.karki@gmail.com',
      address: 'Chitwan, Nepal',
      qualification: 'CTEVT 3-Year Diploma',
      courseInterest: 'B.Tech Lateral Entry Civil'
    });

    const { apiLeadPayload, supabaseInquiryPayload } = buildCareerAdviceLeadPayloads(profile);

    assert.equal(apiLeadPayload.studentName, 'Bikram Karki');
    assert.equal(apiLeadPayload.phone, '+977 9860112233');
    assert.equal(apiLeadPayload.email, 'bikram.karki@gmail.com');
    assert.equal(apiLeadPayload.cityNepal, 'Chitwan, Nepal');
    assert.equal(apiLeadPayload.inquiryCategory, CAREER_ADVICE_CATEGORY);
    assert.equal(apiLeadPayload.course, 'B.Tech Lateral Entry Civil');
    assert.equal(apiLeadPayload.consentStatus, true);

    assert.equal(supabaseInquiryPayload.full_name, 'Bikram Karki');
    assert.equal(supabaseInquiryPayload.phone, '+977 9860112233');
    assert.equal(supabaseInquiryPayload.email, 'bikram.karki@gmail.com');
    assert.equal(supabaseInquiryPayload.target_course, 'B.Tech Lateral Entry Civil');
    assert.equal(supabaseInquiryPayload.source_feature, CAREER_ADVICE_CATEGORY);
  });
});
