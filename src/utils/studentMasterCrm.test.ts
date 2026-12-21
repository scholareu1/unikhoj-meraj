import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildDeduplicatedStudentMasterProfiles } from './studentMasterCrm.ts';
import { getAdminToStudentWhatsAppUrl, sanitizeStudentWhatsAppPhone, getStudentCallUrl } from '../config/business.ts';
import { getFeaturedTopUniversities, sortUniversitiesByNirfRanking, sortUniversitiesGlobal } from './matching.ts';
import {
  normalizePublishStatus,
  filterPublishedRecords,
  reconcileInitialCatalogWithDeletions
} from './platformEnhancements.ts';
import { INITIAL_UNIVERSITIES } from '../data/mockData.ts';
import type { StudentLead, University } from '../types/index.ts';

describe('Module 2 & Module 3: Student Master CRM Deduplication & Direct Student WhatsApp Routing', () => {
  it('strictly deduplicates multiple inquiries from the same student phone or email into 1 Master Profile row', () => {
    const sampleLeads: StudentLead[] = [
      {
        id: 'LEAD-2026-1001',
        timestamp: '2026-03-10T10:00:00.000Z',
        studentName: 'Aarav Sharma',
        email: 'aarav.sharma@gmail.com',
        phone: '+977 9841234567',
        inquiryCategory: 'University Admission',
        interestedUniversity: 'SR University (SRU), Warangal',
        course: 'B.Tech CSE (AI & ML)',
        budget: '₹2,50,000/yr',
        academicDetails: {
          currentQualification: 'NEB +2 Science',
          marksPercentage: 84
        },
        cityNepal: 'Kathmandu',
        sourcePage: 'University Directory',
        consentStatus: true,
        assignedStaff: 'Birgunj Head Office',
        leadStatus: 'New',
        emailNotification: {
          status: 'Sent',
          recipient: 'contact@unikhoj.com',
          subject: 'Lead 1',
          attempts: 1
        }
      },
      {
        id: 'LEAD-2026-1002',
        timestamp: '2026-03-10T11:30:00.000Z',
        studentName: 'Aarav Sharma',
        email: 'aarav.sharma@gmail.com',
        phone: '9841234567', // Same student without +977 prefix
        inquiryCategory: 'Scholarship Assistance',
        interestedUniversity: 'Chandigarh University',
        course: 'B.Tech CSE',
        cityNepal: 'Kathmandu',
        sourcePage: 'Scholarship Desk',
        consentStatus: true,
        assignedStaff: 'Birgunj Head Office',
        leadStatus: 'Contacted',
        emailNotification: {
          status: 'Sent',
          recipient: 'contact@unikhoj.com',
          subject: 'Lead 2',
          attempts: 1
        }
      },
      {
        id: 'LEAD-2026-1003',
        timestamp: '2026-03-10T12:15:00.000Z',
        studentName: 'Aarav Sharma',
        email: 'aarav.sharma@gmail.com',
        phone: '+977-9841234567',
        inquiryCategory: 'UniMatch Profile Guidance',
        interestedUniversity: 'SR University (SRU), Warangal',
        course: 'B.Tech Computer Science & Engineering',
        cityNepal: 'Kathmandu',
        sourcePage: 'UniMatch Engine',
        consentStatus: true,
        assignedStaff: 'Birgunj Head Office',
        leadStatus: 'Qualified',
        emailNotification: {
          status: 'Sent',
          recipient: 'contact@unikhoj.com',
          subject: 'Lead 3',
          attempts: 1
        }
      }
    ];

    const masterProfiles = buildDeduplicatedStudentMasterProfiles({ leads: sampleLeads });
    assert.equal(masterProfiles.length, 1, 'Expected 3 inquiries from Aarav Sharma to merge into 1 Master Profile row');

    const master = masterProfiles[0];
    assert.equal(master.studentName, 'Aarav Sharma');
    assert.equal(master.sanitizedPhone, '9779841234567');
    assert.equal(master.allLeadIds.length, 3);
    assert.equal(master.additionalInquiriesCount, 2, 'Expected +2 More Inquiries / Actions');
    assert.equal(master.activityTimeline.length, 3);
    assert.ok(master.analytics.interestScore >= 70);
    assert.ok(master.analytics.eligibilityMatchPercent >= 75);
  });

  it('constructs the exact Admin-to-Student WhatsApp and Call URLs using the student phone number', () => {
    assert.equal(sanitizeStudentWhatsAppPhone('+977 980-500-7407'), '9779805007407');
    assert.equal(sanitizeStudentWhatsAppPhone('9841234567'), '9779841234567');

    const waUrl = getAdminToStudentWhatsAppUrl({
      studentPhone: '+977 9841234567',
      studentName: 'Aarav Sharma',
      targetUniversity: 'SR University (SRU), Warangal',
      targetCourse: 'B.Tech CSE'
    });

    const expectedText = encodeURIComponent(
      'Namaste Aarav Sharma, I am contacting you from the UniKhoj Admissions Desk regarding your inquiry for SR University (SRU), Warangal (B.Tech CSE). How can I help you today?'
    );
    assert.equal(waUrl, `https://wa.me/9779841234567?text=${expectedText}`);
    assert.equal(getStudentCallUrl('9841234567'), 'tel:+9779841234567');
  });

  it('ensures no university (including BHU, JNU, IISc) is auto-featured by default and strictly relies on explicit Featured flags', () => {
    const defaultFeatured = INITIAL_UNIVERSITIES.filter((u) => Boolean(u.isFeatured));
    assert.equal(defaultFeatured.length, 0, 'No seed university should have isFeatured: true hardcoded');

    const bhu = INITIAL_UNIVERSITIES.find((u) => u.id === 'uni-bhu-varanasi' || u.name.includes('Banaras Hindu University'));
    assert.ok(bhu, 'BHU should exist in catalog');
    assert.equal(Boolean(bhu.isFeatured), false, 'BHU must not be featured by default');

    const featuredFilterWhenNone = getFeaturedTopUniversities(INITIAL_UNIVERSITIES, 'featured');
    assert.equal(featuredFilterWhenNone.length, 0, 'Featured filter must not fallback to top NIRF universities when none are featured');
  });

  it('immediately pins any Admin-Featured university to #1 across all sort modes and preserves Featured & Draft state across reconciliation', () => {
    const biharSupabaseUni: University = {
      ...INITIAL_UNIVERSITIES[0],
      id: 'supa-uni-bihar-nalanda',
      name: 'Nalanda University, Rajgir',
      shortName: 'NU Rajgir',
      city: 'Rajgir',
      state: 'Bihar',
      nirfRanking: 150,
      isFeatured: true,
      featuredPriority: 0,
      featuredAt: '2026-11-13T10:00:00.000Z',
      publishStatus: 'published',
      dataSource: 'Supabase Live Directory (2026)'
    };

    const draftedBiharUni: University = {
      ...INITIAL_UNIVERSITIES[1],
      id: 'supa-uni-bihar-patna',
      name: 'Patna University',
      shortName: 'PU Patna',
      city: 'Patna',
      state: 'Bihar',
      nirfRanking: 180,
      isFeatured: false,
      publishStatus: 'draft',
      dataSource: 'Supabase Live Directory (2026)'
    };

    const reconciled = reconcileInitialCatalogWithDeletions(
      [biharSupabaseUni, draftedBiharUni],
      INITIAL_UNIVERSITIES,
      []
    );

    // 1. Draft count matches normalizePublishStatus === 'draft'
    const draftItems = reconciled.filter((u) => normalizePublishStatus(u.publishStatus) === 'draft');
    assert.equal(draftItems.length, 1);
    assert.equal(draftItems[0].id, 'supa-uni-bihar-patna');

    // 2. Public published records exclude drafted items and pin the Admin-Featured university at #1 (index 0)
    const publishedSorted = sortUniversitiesByNirfRanking(filterPublishedRecords(reconciled));
    assert.equal(publishedSorted[0].id, 'supa-uni-bihar-nalanda');
    assert.equal(
      publishedSorted.some((u) => u.id === 'supa-uni-bihar-patna'),
      false,
      'Drafted university must not appear in public directory'
    );

    // 3. All global sort modes (nirf-asc, fee-asc, fee-desc, name-asc) pin Featured universities first
    for (const mode of ['nirf-asc', 'fee-asc', 'fee-desc', 'name-asc']) {
      const sorted = sortUniversitiesGlobal(filterPublishedRecords(reconciled), mode);
      assert.equal(sorted[0].isFeatured, true, `Expected Featured university first for sort mode ${mode}`);
      assert.equal(sorted[0].id, 'supa-uni-bihar-nalanda', `Expected Admin-Featured university at #1 for sort mode ${mode}`);
    }
  });

  it('includes registered-only students cleanly, detects missing actions / drop-offs, and orders fullActivityLog reverse-chronologically', () => {
    const nowMs = new Date('2026-06-20T12:00:00.000Z').getTime();
    const profiles = buildDeduplicatedStudentMasterProfiles({
      leads: [],
      registeredStudents: [
        {
          id: 'usr-99',
          name: 'Riya Karki',
          email: 'riya@example.com',
          role: 'student',
          phone: '',
          cityInNepal: '',
          qualification: 'NEB +2 Management',
          courseInterest: '',
          isVerified: false,
          savedUniversityIds: ['uni-sru'],
          savedScholarshipIds: [],
          compareListIds: [],
          inquiries: [],
          last_visit_date: '2026-06-05'
        }
      ],
      activityEvents: [
        {
          id: 'ev-old',
          sessionId: 'sid-riya',
          userId: 'usr-99',
          studentEmail: 'riya@example.com',
          eventType: 'university_view',
          targetName: 'SR University',
          sourcePage: 'Directory',
          timestamp: '2026-06-05T09:00:00.000Z'
        },
        {
          id: 'ev-new',
          sessionId: 'sid-riya',
          userId: 'usr-99',
          studentEmail: 'riya@example.com',
          eventType: 'item_saved',
          targetName: 'SR University',
          sourcePage: 'Directory',
          metadata: { itemType: 'university' },
          timestamp: '2026-06-06T10:00:00.000Z'
        }
      ],
      nowMs
    });

    assert.equal(profiles.length, 1);
    const riya = profiles[0];
    assert.equal(riya.id, 'REG-usr-99');
    assert.equal(riya.isProfileVerified, false);
    assert.equal(riya.profileCompletionPct, 50);
    assert.equal(riya.documentsInteractedCount, 0);
    assert.equal(riya.daysInactive, 14);
    assert.equal(riya.fullActivityLog[0]?.id, 'ev-new');
    assert.ok(riya.missingActions.some((m) => m.includes('Incomplete profile')));
    assert.ok(riya.missingActions.some((m) => m.includes('No verification documents')));
    assert.ok(riya.missingActions.some((m) => m.includes('has not started an application')));
    assert.ok(riya.missingActions.some((m) => m.includes('Inactive for 14 days')));
  });
});

