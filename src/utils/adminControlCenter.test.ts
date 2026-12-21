import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizeSafeUrl,
  filterActivePublicMentors,
  isLegacySeededMentorId,
  computeAdminOverviewStats,
  applyUniversityQuickToggle,
  applyCourseMutationToUniversities
} from './adminControlCenter.ts';
import type { University, Scholarship, SeniorMentor } from '../types/index.ts';

const sampleUniversity = (overrides: Partial<University> = {}): University => ({
  id: 'uni-test-1',
  name: 'Test Indian University',
  shortName: 'TIU',
  slug: 'test-indian-university',
  city: 'Bengaluru',
  state: 'Karnataka',
  type: 'Private University',
  naacGrade: 'A+',
  established: 2010,
  logoUrl: '',
  bannerUrl: '',
  campusSize: '100 Acres',
  officialWebsite: 'https://example.edu.in',
  verifiedStatus: true,
  verifiedDate: '2026-12-01',
  overview: 'Sample overview',
  courses: [
    {
      id: 'crs-1',
      name: 'B.Tech CSE',
      degree: 'B.Tech',
      stream: 'Engineering & Tech',
      duration: '4 Years',
      annualTuitionINR: 180000,
      eligibility: 'NEB +2 60%',
      minPercentageNEB: 60,
      scholarshipUpTo: '50% SAARC Waiver'
    }
  ],
  hostelFeesAnnualINR: {
    nonAc: 80000,
    ac: 110000
  },
  messDetails: 'Veg and non-veg dining included',
  facilities: ['Library', 'Hostel'],
  placementStats: {
    averagePackageLPA: 6.5,
    highestPackageLPA: 24,
    topRecruiters: ['TCS', 'Infosys'],
    placementRatePercent: 90
  },
  scholarshipsAvailable: ['SAARC Merit Waiver'],
  admissionDeadlines: {
    session: '2027-2028',
    isOngoing: true
  },
  nepalSupport: {
    internationalDesk: true,
    nepaliStudentCount: 150,
    nepaliAssociation: 'Nepali Students Association',
    equivalenceSupport: true,
    borderPickupAvailable: true
  },
  isSampleData: false,
  dataSource: 'Test Suite',
  publishStatus: 'published',
  isFeatured: false,
  ...overrides
});

test('sanitizeSafeUrl blocks javascript: and data: payloads while preserving https and relative paths', () => {
  assert.equal(sanitizeSafeUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeSafeUrl('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(sanitizeSafeUrl('https://unikhoj.com/universities'), 'https://unikhoj.com/universities');
  assert.equal(sanitizeSafeUrl('/universities'), '/universities');
});

test('Zero-default mentor rule filters inactive mentors and detects legacy seeded mentor IDs', () => {
  assert.deepEqual(filterActivePublicMentors([]), []);
  assert.equal(isLegacySeededMentorId('mentor-1'), true);
  assert.equal(isLegacySeededMentorId('mentor-12'), true);
  assert.equal(isLegacySeededMentorId('mentor-custom-1790000'), false);

  const mentors: SeniorMentor[] = [
    {
      id: 'mentor-custom-1',
      name: 'Active Senior',
      fromCityNepal: 'Pokhara',
      currentUniversity: 'Test University',
      universityId: 'uni-test-1',
      course: 'B.Tech CSE',
      yearOfStudy: '3rd Year',
      avatarUrl: '',
      verifiedBadge: true,
      isActive: true,
      languages: ['Nepali', 'English'],
      helpfulAnswersCount: 5,
      about: 'Active mentor',
      contactConsentGiven: true
    },
    {
      id: 'mentor-custom-2',
      name: 'Paused Senior',
      fromCityNepal: 'Birgunj',
      currentUniversity: 'Test University',
      universityId: 'uni-test-1',
      course: 'BBA',
      yearOfStudy: '2nd Year',
      avatarUrl: '',
      verifiedBadge: true,
      isActive: false,
      languages: ['Nepali'],
      helpfulAnswersCount: 1,
      about: 'Paused mentor',
      contactConsentGiven: true
    }
  ];
  const publicMentors = filterActivePublicMentors(mentors);
  assert.equal(publicMentors.length, 1);
  assert.equal(publicMentors[0].id, 'mentor-custom-1');
});

test('applyUniversityQuickToggle optimistically toggles Make Public and Make Featured', () => {
  const list = [sampleUniversity({ id: 'uni-1', publishStatus: 'draft', isFeatured: false })];
  const published = applyUniversityQuickToggle(list, 'uni-1', { publishStatus: 'published' });
  assert.equal(published[0].publishStatus, 'published');
  assert.equal(published[0].isFeatured, false);

  const featured = applyUniversityQuickToggle(published, 'uni-1', { isFeatured: true });
  assert.equal(featured[0].isFeatured, true);
  assert.equal(featured[0].featuredPriority, 0);
});

test('applyCourseMutationToUniversities supports instant Add, Edit, and Delete', () => {
  const list = [sampleUniversity({ id: 'uni-1' })];
  const added = applyCourseMutationToUniversities(list, 'upsert', {
    id: 'crs-new',
    universityId: 'uni-1',
    name: 'B.Tech AI',
    degree: 'B.Tech',
    stream: 'Engineering & Tech',
    duration: '4 Years',
    annualTuitionINR: 210000,
    eligibility: 'NEB +2 65%',
    minPercentageNEB: 65,
    scholarshipUpTo: '40% Waiver'
  });
  assert.equal(added[0].courses.length, 2);
  assert.equal(added[0].courses[0].name, 'B.Tech AI');

  const edited = applyCourseMutationToUniversities(added, 'upsert', {
    id: 'crs-new',
    universityId: 'uni-1',
    name: 'B.Tech AI & Robotics',
    degree: 'B.Tech',
    stream: 'Engineering & Tech',
    duration: '4 Years',
    annualTuitionINR: 220000,
    eligibility: 'NEB +2 65%',
    minPercentageNEB: 65,
    scholarshipUpTo: '50% Waiver'
  });
  assert.equal(edited[0].courses.length, 2);
  assert.equal(edited[0].courses[0].name, 'B.Tech AI & Robotics');

  const deleted = applyCourseMutationToUniversities(edited, 'delete', {
    id: 'crs-new',
    universityId: 'uni-1'
  });
  assert.equal(deleted[0].courses.length, 1);
});

test('computeAdminOverviewStats accurately computes live DB counts including zero mentors', () => {
  const stats = computeAdminOverviewStats({
    registeredStudentsCount: 14,
    leadsCount: 9,
    pendingAdmissionsCount: 3,
    universities: [
      sampleUniversity({ id: 'u1', publishStatus: 'published', isFeatured: true }),
      sampleUniversity({ id: 'u2', publishStatus: 'draft', isFeatured: false })
    ],
    scholarships: [
      {
        id: 'sch-1',
        title: 'Test Scholarship',
        provider: 'Test Org',
        type: 'University SAARC Merit',
        coverage: '50% Tuition Waiver',
        fundingAmount: '50%',
        eligibleNationalities: ['Nepali'],
        eligibleCourses: ['B.Tech'],
        eligibilityCriteria: ['60%'],
        requiredDocuments: ['Transcript'],
        applicationOpeningDate: 'Jan',
        applicationClosingDate: 'Dec',
        officialLink: 'https://example.com',
        status: 'Open',
        publishStatus: 'published',
        verifiedDate: '2026-12-01',
        description: 'Test'
      } as Scholarship
    ],
    mentors: []
  });
  assert.equal(stats.totalStudents, 14);
  assert.equal(stats.totalLeads, 9);
  assert.equal(stats.pendingAdmissions, 3);
  assert.equal(stats.totalUniversities, 2);
  assert.equal(stats.publishedUniversities, 1);
  assert.equal(stats.featuredUniversities, 1);
  assert.equal(stats.draftUniversities, 1);
  assert.equal(stats.totalCourses, 2);
  assert.equal(stats.activeScholarships, 1);
  assert.equal(stats.totalMentors, 0);
  assert.equal(stats.activeMentors, 0);
});
