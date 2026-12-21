import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateInquirySourcesAndInterests,
  computeOverallCrmAnalytics,
  computeVerificationSummary,
  formatActivityEventBadge,
  formatVerificationStamp,
  getPerLeadLiveInterests,
  normalizeContactStatusValue,
  normalizeLeadStatusValue,
  normalizeVerificationStatusValue,
  sanitizeActivityEventType,
  type StudentActivityLogEntry
} from './liveCrmAnalytics.ts';
import type { StudentLead, University, Scholarship, UserAccount } from '../types/index.ts';

const sampleEvents: StudentActivityLogEntry[] = [
  {
    id: 'act-1',
    sessionId: 'sid-alpha',
    eventType: 'university_view',
    targetId: 'uni-kiit',
    targetName: 'KIIT University',
    sourcePage: 'Explore Universities',
    timestamp: '2026-06-01T10:00:00.000Z'
  },
  {
    id: 'act-2',
    sessionId: 'sid-alpha',
    eventType: 'university_view',
    targetId: 'uni-kiit',
    targetName: 'KIIT University',
    sourcePage: 'Explore Universities',
    timestamp: '2026-06-01T10:05:00.000Z'
  },
  {
    id: 'act-3',
    sessionId: 'sid-alpha',
    eventType: 'course_click',
    targetName: 'B.Tech Computer Science',
    sourcePage: 'University Profile',
    metadata: { universityName: 'KIIT University' },
    timestamp: '2026-06-01T10:06:00.000Z'
  },
  {
    id: 'act-4',
    sessionId: 'sid-beta',
    leadId: 'LEAD-101',
    studentPhone: '+977 9841223344',
    eventType: 'scholarship_view',
    targetName: 'ICCR COMPEX Scholarship',
    sourcePage: 'Scholarships',
    timestamp: '2026-06-01T11:00:00.000Z'
  },
  {
    id: 'act-5',
    sessionId: 'sid-beta',
    eventType: 'unimatch_submit',
    targetName: 'UniMatch Engine',
    sourcePage: 'UniMatch',
    metadata: { courseName: 'BBA Honors' },
    timestamp: '2026-06-01T11:10:00.000Z'
  }
];

const sampleLeads: StudentLead[] = [
  {
    id: 'LEAD-100',
    timestamp: '2026-06-01T10:15:00.000Z',
    studentName: 'Sujan Adhikari',
    email: 'sujan@example.com',
    phone: '+977 9801112233',
    sessionId: 'sid-alpha',
    inquiryCategory: 'UniMatch Profile Guidance',
    interestedUniversity: 'KIIT University',
    course: 'B.Tech Computer Science',
    budget: '₹2,50,000/yr',
    sourcePage: 'UniMatch',
    consentStatus: true,
    assignedStaff: 'UniKhoj Owner',
    leadStatus: 'Verified',
    verificationStatus: 'Verified',
    contactStatus: 'WhatsApp Sent',
    emailNotification: { status: 'Sent', recipient: 'contact@unikhoj.com', subject: 'Lead', attempts: 1 }
  },
  {
    id: 'LEAD-101',
    timestamp: '2026-06-01T11:15:00.000Z',
    studentName: 'Prakriti Gurung',
    email: 'prakriti@example.com',
    phone: '9841223344',
    inquiryCategory: 'University Admission',
    interestedUniversity: 'Lovely Professional University',
    course: 'BBA Honors',
    budget: '₹2,00,000/yr',
    sourcePage: 'University Profile',
    consentStatus: true,
    assignedStaff: 'UniKhoj Owner',
    leadStatus: 'New',
    emailNotification: { status: 'Queued', recipient: 'contact@unikhoj.com', subject: 'Lead', attempts: 0 }
  }
];

test('normalizeLeadStatusValue supports Verified, Admitted, and safe fallback', () => {
  assert.equal(normalizeLeadStatusValue('Verified'), 'Verified');
  assert.equal(normalizeLeadStatusValue('Admitted'), 'Admitted');
  assert.equal(normalizeLeadStatusValue('Contacted'), 'Contacted');
  assert.equal(normalizeLeadStatusValue('UnknownStatus'), 'New');
  assert.equal(normalizeContactStatusValue('WhatsApp Sent'), 'WhatsApp Sent');
  assert.equal(normalizeContactStatusValue('bogus'), 'Pending');
  assert.equal(normalizeVerificationStatusValue('Verified'), 'Verified');
  assert.equal(normalizeVerificationStatusValue('nope'), 'Unverified');
  assert.equal(sanitizeActivityEventType('university_view'), 'university_view');
  assert.equal(sanitizeActivityEventType('document_uploaded'), 'document_uploaded');
  assert.equal(sanitizeActivityEventType('invalid_ev'), 'cta_click');
  assert.equal(formatActivityEventBadge('document_unlocked'), 'Reward Unlocked');
});

test('aggregateInquirySourcesAndInterests ranks top universities, courses, features, and inquiry sources', () => {
  const summary = aggregateInquirySourcesAndInterests(sampleEvents, sampleLeads);
  assert.equal(summary.totalEvents, 5);
  assert.equal(summary.totalLeads, 2);
  assert.equal(summary.uniqueSessions, 2);
  assert.equal(summary.topUniversities[0]?.name, 'KIIT University');
  assert.equal(summary.topUniversities[0]?.count, 3);
  assert.equal(summary.topCourses[0]?.name, 'BBA Honors');
  assert.equal(summary.topCourses[0]?.count, 2);
  assert.equal(summary.topFeatures[0]?.name, 'University Profiles');
  assert.equal(summary.inquirySources.length, 2);
});

test('getPerLeadLiveInterests links events by sessionId, leadId, and normalized phone', () => {
  const alphaInterests = getPerLeadLiveInterests(sampleLeads[0], sampleEvents);
  assert.equal(alphaInterests.totalClicks, 3);
  assert.equal(alphaInterests.topUniversities[0]?.name, 'KIIT University');
  assert.equal(alphaInterests.topCourses[0]?.name, 'B.Tech Computer Science');

  const betaInterests = getPerLeadLiveInterests(sampleLeads[1], sampleEvents);
  assert.equal(betaInterests.totalClicks, 1);
  assert.equal(betaInterests.recentEvents[0]?.targetName, 'ICCR COMPEX Scholarship');
});

test('computeVerificationSummary and formatVerificationStamp compute live verification counts', () => {
  const summary = computeVerificationSummary({
    universities: [
      { id: 'u1', verifiedStatus: true, verifiedAt: '2026-06-01T00:00:00.000Z', officialLinkVerified: true } as University,
      { id: 'u2', verifiedStatus: false } as University
    ],
    scholarships: [
      { id: 's1', verifiedDate: '2026-06-01' } as Scholarship
    ],
    leads: sampleLeads,
    students: [
      {
        id: 'usr1',
        name: 'Sujan Adhikari',
        email: 'sujan@example.com',
        phone: '+977 9801112233',
        cityInNepal: 'Kathmandu',
        qualification: 'NEB +2 Science',
        courseInterest: 'B.Tech CSE',
        isVerified: true
      } as UserAccount,
      { id: 'usr2', name: 'Incomplete Student', email: 'inc@example.com', isVerified: false } as UserAccount
    ]
  });

  assert.equal(summary.totalInstitutes, 2);
  assert.equal(summary.verifiedInstitutes, 1);
  assert.equal(summary.verifiedOfficialLinks, 1);
  assert.equal(summary.verifiedLeads, 1);
  assert.equal(summary.verifiedStudents, 1);
  assert.notEqual(formatVerificationStamp('2026-06-01T10:00:00.000Z'), 'Not verified');
  assert.equal(formatVerificationStamp(undefined), 'Not verified');
});

test('computeOverallCrmAnalytics aggregates documents, drop-off %, active/inactive students, and 5-stage funnel', () => {
  const nowMs = new Date('2026-06-10T12:00:00.000Z').getTime();
  const events: StudentActivityLogEntry[] = [
    ...sampleEvents,
    {
      id: 'act-doc-1',
      sessionId: 'sid-alpha',
      studentEmail: 'sujan@example.com',
      eventType: 'document_unlocked',
      targetName: 'Nepal Scholarship Guide',
      sourcePage: 'Streak Rewards',
      timestamp: '2026-06-09T10:00:00.000Z'
    },
    {
      id: 'act-doc-2',
      sessionId: 'sid-alpha',
      studentEmail: 'sujan@example.com',
      eventType: 'document_downloaded',
      targetName: 'Nepal Scholarship Guide',
      sourcePage: 'Streak Rewards',
      timestamp: '2026-06-09T10:01:00.000Z'
    },
    {
      id: 'act-doc-3',
      sessionId: 'sid-alpha',
      studentEmail: 'sujan@example.com',
      eventType: 'document_uploaded',
      targetName: 'NEB +2 Transcript',
      sourcePage: 'Account Documents',
      timestamp: '2026-06-09T10:05:00.000Z'
    }
  ];

  const students: UserAccount[] = [
    {
      id: 'usr-sujan',
      name: 'Sujan Adhikari',
      email: 'sujan@example.com',
      role: 'student',
      phone: '+977 9801112233',
      cityInNepal: 'Kathmandu',
      qualification: 'NEB +2 Science',
      courseInterest: 'B.Tech CSE',
      isVerified: true,
      savedUniversityIds: ['uni-kiit'],
      savedScholarshipIds: [],
      compareListIds: [],
      inquiries: [],
      last_visit_date: '2026-06-09'
    }
  ];

  const summary = computeOverallCrmAnalytics({
    events,
    leads: sampleLeads,
    registeredStudents: students,
    nowMs
  });

  assert.equal(summary.documentAnalytics.totalDocumentsUnlocked, 1);
  assert.equal(summary.documentAnalytics.totalDocumentsDownloaded, 1);
  assert.equal(summary.documentAnalytics.totalDocumentsUploaded, 1);
  assert.equal(summary.documentAnalytics.totalDocumentActions, 3);
  assert.equal(summary.documentAnalytics.dropOffBeforeDocUploadPercent, 50);
  assert.equal(summary.funnelMetrics.totalStudents, 2);
  assert.equal(summary.funnelMetrics.activeStudents, 1);
  assert.equal(summary.funnelMetrics.inactiveStudents, 1);
  assert.equal(summary.funnelMetrics.profileVerificationRate, 50);
  assert.equal(summary.funnelMetrics.stages.length, 5);
  assert.equal(summary.funnelMetrics.stages[0].count, 2);
  assert.equal(summary.funnelMetrics.stages[3].count, 1);
});
