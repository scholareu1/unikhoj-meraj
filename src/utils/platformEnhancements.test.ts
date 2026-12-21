import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveScholarshipMeta,
  formatScholarshipTitleWithFlag,
  filterGlobalScholarships,
  computeApplicationTrackerProgress,
  filterPublishedRecords,
  reconcileInitialCatalogWithDeletions,
  hydrateSupabaseUniversityRow,
  mergeFeaturedWithSupabaseUniversities
} from './platformEnhancements.ts';
import { INITIAL_UNIVERSITIES } from '../data/mockData.ts';
import { Scholarship, AdmissionInquiry } from '../types/index.ts';

const sampleScholarships: Scholarship[] = [
  {
    id: 'sch-compex',
    title: 'COMPEX Scholarship Scheme 2026',
    provider: 'Embassy of India, Kathmandu',
    country: 'India',
    countryFlag: '🇮🇳',
    type: 'Embassy of India Scheme',
    coverage: 'Full Tuition + Living + Stipend',
    fundingAmount: '100% Tuition + Monthly Stipend',
    eligibleNationalities: ['Nepali Citizens'],
    eligibleCourses: ['B.Tech', 'MBBS'],
    eligibilityCriteria: ['Min 60% in NEB +2'],
    requiredDocuments: ['Marksheet', 'Citizenship'],
    applicationOpeningDate: '2026-05-15',
    applicationClosingDate: '2027-06-30',
    officialLink: 'https://www.indembkathmandu.gov.in',
    status: 'Open',
    publishStatus: 'published',
    verifiedDate: '2026-03-01',
    description: 'Embassy scholarship',
    isSampleData: true,
    officialSource: 'Embassy of India'
  },
  {
    id: 'sch-fulbright',
    title: 'Fulbright Foreign Student Program',
    provider: 'US Embassy Kathmandu / USEF-Nepal',
    country: 'USA',
    countryFlag: '🇺🇸',
    type: 'Global Government / Embassy Grant',
    coverage: 'Full Tuition + Living + Stipend',
    fundingAmount: 'Full Tuition + Living Stipend + Airfare',
    eligibleNationalities: ['Nepali Citizens'],
    eligibleCourses: ['Master Programs', 'STEM', 'Public Policy'],
    eligibilityCriteria: ['Bachelor degree with strong academic record'],
    requiredDocuments: ['Transcripts', 'Passport'],
    applicationOpeningDate: '2026-02-01',
    applicationClosingDate: '2027-05-15',
    officialLink: 'https://usefnepal.org',
    status: 'Open',
    publishStatus: 'published',
    verifiedDate: '2026-03-10',
    description: 'Flagship US government scholarship for Nepali graduates',
    isSampleData: true,
    officialSource: 'USEF-Nepal'
  },
  {
    id: 'sch-chevening',
    title: 'Chevening Scholarships Nepal',
    provider: 'UK Foreign, Commonwealth & Development Office',
    country: 'UK',
    countryFlag: '🇬🇧',
    type: 'Global Government / Embassy Grant',
    coverage: 'Full Tuition + Living + Stipend',
    fundingAmount: '100% UK University Tuition + Monthly Stipend',
    eligibleNationalities: ['Nepali Citizens'],
    eligibleCourses: ['1-Year Master Degrees in the UK'],
    eligibilityCriteria: ['2 years work experience'],
    requiredDocuments: ['Passport', 'Transcripts'],
    applicationOpeningDate: '2026-08-01',
    applicationClosingDate: '2027-11-05',
    officialLink: 'https://www.chevening.org/scholarship/nepal/',
    status: 'Upcoming',
    publishStatus: 'published',
    verifiedDate: '2026-03-12',
    description: 'UK government global scholarship programme',
    isSampleData: true,
    officialSource: 'Chevening UK'
  }
];

describe('Global Scholarships & Flag Formatting Logic', () => {
  test('places country flag directly next to scholarship title without duplicating', () => {
    const formattedIndia = formatScholarshipTitleWithFlag(sampleScholarships[0]);
    assert.equal(formattedIndia.cleanTitle, 'COMPEX Scholarship Scheme 2026');
    assert.equal(formattedIndia.flag, '🇮🇳');
    assert.equal(formattedIndia.fullTitleWithFlag, 'COMPEX Scholarship Scheme 2026 🇮🇳');

    const alreadyFlagged: Scholarship = {
      ...sampleScholarships[1],
      title: 'Fulbright Foreign Student Program 🇺🇸'
    };
    const formattedUSA = formatScholarshipTitleWithFlag(alreadyFlagged);
    assert.equal(formattedUSA.cleanTitle, 'Fulbright Foreign Student Program');
    assert.equal(formattedUSA.fullTitleWithFlag, 'Fulbright Foreign Student Program 🇺🇸');
  });

  test('resolves separate institutional logoUrl and country flag metadata', () => {
    const meta = resolveScholarshipMeta(sampleScholarships[1]);
    assert.equal(meta.country, 'USA');
    assert.equal(meta.flag, '🇺🇸');
    assert.ok(meta.logoUrl.startsWith('https://'));
  });

  test('filters global scholarships by country, status, and search query', () => {
    const usaOnly = filterGlobalScholarships(sampleScholarships, { country: 'USA' });
    assert.equal(usaOnly.length, 1);
    assert.equal(usaOnly[0].id, 'sch-fulbright');

    const openOnly = filterGlobalScholarships(sampleScholarships, { status: 'Open' });
    assert.equal(openOnly.length, 2);

    const ukSearch = filterGlobalScholarships(sampleScholarships, { search: 'chevening' });
    assert.equal(ukSearch.length, 1);
    assert.equal(ukSearch[0].country, 'UK');
  });

  test('excludes draft and archived scholarships from public listing immediately', () => {
    const mixedScholarships: Scholarship[] = [
      sampleScholarships[0],
      { ...sampleScholarships[1], publishStatus: 'draft' },
      { ...sampleScholarships[2], publishStatus: 'archived' }
    ];

    const publicRecords = filterPublishedRecords(mixedScholarships);
    assert.equal(publicRecords.length, 1);
    assert.equal(publicRecords[0].id, 'sch-compex');

    const filteredPublic = filterGlobalScholarships(mixedScholarships, { country: 'All' });
    assert.equal(filteredPublic.length, 1);
    assert.equal(filteredPublic[0].id, 'sch-compex');
  });

  test('reconcileInitialCatalogWithDeletions ensures deleted scholarships never reappear on reload', () => {
    const savedWithoutCompex = sampleScholarships.filter(s => s.id !== 'sch-compex');
    const reconciled = reconcileInitialCatalogWithDeletions(
      savedWithoutCompex,
      sampleScholarships,
      ['sch-compex']
    );

    assert.equal(reconciled.length, 2);
    assert.equal(reconciled.some(s => s.id === 'sch-compex'), false);
  });
});

describe('Online Admission Tracking Progress Logic', () => {
  test('computes stage progression, percentage, and document counts accurately', () => {
    const mockInquiry: AdmissionInquiry = {
      id: 'inq-2026-001',
      userId: 'usr-1',
      studentName: 'Kshitiz Bhandari',
      studentEmail: 'kshitiz@example.com',
      studentPhone: '+977 9841234567',
      permanentAddressNepal: 'Kathmandu, Nepal',
      selectedUniversityId: 'uni-vit-vellore',
      selectedUniversityName: 'VIT Vellore',
      selectedCourseId: 'vit-cse',
      selectedCourseName: 'B.Tech CSE',
      currentQualification: 'NEB +2 Science',
      marksPercentage: 82,
      status: 'Eligibility Verified',
      documents: [
        { id: 'd1', name: 'SEE Marksheet', description: '', required: true, status: 'Verified' },
        { id: 'd2', name: 'NEB +2 Transcript', description: '', required: true, status: 'Uploaded' },
        { id: 'd3', name: 'Migration Certificate', description: '', required: true, status: 'Not Uploaded' }
      ],
      missingDocumentsCount: 1,
      createdAt: '2026-03-01T00:00:00Z',
      updatedAt: '2026-03-05T00:00:00Z',
      consentGiven: true
    };

    const progress = computeApplicationTrackerProgress(mockInquiry);
    assert.equal(progress.currentStageIndex, 2);
    assert.equal(progress.totalStages, 5);
    assert.equal(progress.progressPercent, 60);
    assert.equal(progress.uploadedDocsCount, 2);
    assert.equal(progress.verifiedDocsCount, 1);
    assert.equal(progress.missingRequiredDocsCount, 1);
    assert.equal(progress.isComplete, false);
    assert.equal(progress.nextMilestoneLabel, 'Provisional Offer Received');
  });

  test('all university profiles uniformly display 2027-2028 Intake Open with zero deadline dates', () => {
    for (const u of INITIAL_UNIVERSITIES) {
      assert.equal(u.admissionDeadlines.session, '2027-2028 Intake Open');
      assert.equal(u.admissionDeadlines.deadlineDate, '');
    }

    const hydrated = hydrateSupabaseUniversityRow(
      { id: 'supa-test-1', name: 'Test Indian University', location: 'Delhi, Delhi' },
      0
    );
    assert.equal(hydrated.admissionDeadlines.session, '2027-2028 Intake Open');
    assert.equal(hydrated.admissionDeadlines.deadlineDate, '');

    const merged = mergeFeaturedWithSupabaseUniversities(
      INITIAL_UNIVERSITIES,
      [{ id: 'supa-test-2', name: 'Another Indian University', location: 'Pune, Maharashtra' }],
      []
    );
    for (const u of merged) {
      assert.equal(u.admissionDeadlines.session, '2027-2028 Intake Open');
      assert.equal(u.admissionDeadlines.deadlineDate, '');
    }
  });
});

