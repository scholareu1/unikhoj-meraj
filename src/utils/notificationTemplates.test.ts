import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeSourcePage,
  formatWhatsAppDirectUrl,
  generateTrackingId,
  buildFormNotificationEmail,
} from './notificationTemplates';

describe('notificationTemplates pure helpers', () => {
  it('normalizes source_page strictly to explore, compare, or unimatch', () => {
    assert.equal(normalizeSourcePage('Explore Universities'), 'explore');
    assert.equal(normalizeSourcePage('Direct Comparison Application (compare)'), 'compare');
    assert.equal(normalizeSourcePage('UniMatch Step 4'), 'unimatch');
    assert.equal(normalizeSourcePage(undefined), 'explore');
  });

  it('formats Nepali and international WhatsApp numbers into valid https://wa.me/<digits> links', () => {
    const url1 = formatWhatsAppDirectUrl('9841234567', 'Aarav Sharma');
    assert.ok(url1.startsWith('https://wa.me/9779841234567?text='));
    assert.ok(url1.includes('Aarav%20Sharma'));

    const url2 = formatWhatsAppDirectUrl('+977-9814702109', 'Sita');
    assert.ok(url2.startsWith('https://wa.me/9779814702109?text='));
  });

  it('generates tracking IDs in US-XXXXXX format', () => {
    const id = generateTrackingId();
    assert.match(id, /^US-\d{6}$/);
  });

  it('builds exact subject lines and WhatsApp CTA links for all 5 forms', () => {
    const form1 = buildFormNotificationEmail('admission_inquiry', {
      full_name: 'Rohan Thapa',
      student_name: 'Rohan Thapa',
      email: 'rohan@example.com',
      whatsapp_number: '9841112233',
      target_university: 'Vellore Institute of Technology (VIT)',
      target_course: 'B.Tech CSE',
      academic_percentage: '88%',
      source_page: 'explore',
    });
    assert.equal(
      form1.subject,
      '🎓 New University Application: Rohan Thapa for Vellore Institute of Technology (VIT)'
    );
    assert.ok(form1.html.includes('https://wa.me/9779841112233'));

    const form2 = buildFormNotificationEmail('scholarship_lead', {
      full_name: 'Priya Gurung',
      whatsapp_number: '9851099887',
      email: 'priya@example.com',
      target_course: 'BBA / MBA',
      scholarship_interest: '50+ Scholarships PDF',
      source_page: 'scholarships',
    });
    assert.equal(form2.subject, '📄 Scholarship PDF Lead: Priya Gurung (BBA / MBA)');
    assert.ok(form2.html.includes('https://wa.me/9779851099887'));

    const form3 = buildFormNotificationEmail('unimatch_submission', {
      full_name: 'Bikash KC',
      email: 'bikash@example.com',
      whatsapp_number: '9801234567',
      target_program: 'B.Tech CSE & AI',
      max_annual_budget: '₹2L - ₹3.5L / yr',
      qualification: 'NEB +2 Science',
      academic_score: '82%',
      matched_universities: ['VIT Vellore', 'SRM University'],
    });
    assert.equal(
      form3.subject,
      '🎯 New UniMatch Profile: Bikash KC - Budget ₹2L - ₹3.5L / yr (B.Tech CSE & AI)'
    );
    assert.ok(form3.html.includes('https://wa.me/9779801234567'));

    const form4 = buildFormNotificationEmail('student_connect', {
      student_name: 'Anushka Shrestha',
      whatsapp_number: '9860112233',
      email: 'anushka@example.com',
      current_education: '+2 Science',
      mentor_name: 'Aayush Adhikari',
      mentor_university: 'VIT Vellore',
      question_or_message: 'How is the hostel food for Nepali students?',
    });
    assert.equal(
      form4.subject,
      '🤝 Mentor Connect Request: Anushka Shrestha wants to talk to Aayush Adhikari'
    );
    assert.ok(form4.html.includes('https://wa.me/9779860112233'));

    const form5 = buildFormNotificationEmail('online_admission', {
      tracking_id: 'US-123456',
      full_name: 'Dipesh Karki',
      target_university: 'Manipal Academy of Higher Education (MAHE)',
      target_program: 'B.Tech Computer Science',
      whatsapp_number: '9849998877',
      email: 'dipesh@example.com',
      class_10_marksheet_url: 'https://example.supabase.co/storage/v1/object/public/student-documents/10th.pdf',
      class_12_transcript_url: 'https://example.supabase.co/storage/v1/object/public/student-documents/12th.pdf',
      citizenship_or_passport_url: 'https://example.supabase.co/storage/v1/object/public/student-documents/id.pdf',
    });
    assert.equal(
      form5.subject,
      '🚀 URGENT: Full Online Admission & Documents Submitted by Dipesh Karki (Manipal Academy of Higher Education (MAHE))'
    );
    assert.ok(form5.html.includes('https://wa.me/9779849998877'));
    assert.ok(form5.html.includes('https://example.supabase.co/storage/v1/object/public/student-documents/10th.pdf'));
  });
});
