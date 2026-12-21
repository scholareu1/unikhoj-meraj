import test from 'node:test';
import assert from 'node:assert/strict';
import {
  convertINRtoNPR,
  convertNPRtoINR,
  formatCurrency,
  checkCourseEligibility,
  calculateMatchScore,
  rankUniversitiesForUniMatch,
  matchTargetProgramCourse,
  classifyUniversityBudgetTier,
  calculateMissingDocsCount,
  getUserInitials,
  matchMentorsForUniversity,
  formatMentorCountryOnly,
  INR_TO_NPR_RATE
} from './matching.ts';
import type { University, UniversityCourse, UniMatchProfile, DocumentUploadItem, SeniorMentor } from '../types/index.ts';

test('currency helpers enforce strict INR (1:1) formatting without NPR multiplier', () => {
  assert.equal(INR_TO_NPR_RATE, 1);
  assert.equal(convertINRtoNPR(100000), 100000);
  assert.equal(convertINRtoNPR(250000), 250000);
  assert.equal(convertINRtoNPR(0), 0);
  assert.equal(convertNPRtoINR(100000), 100000);
});

test('currency formatting adds correct prefixes and comma grouping', () => {
  const inrFormatted = formatCurrency(250000, 'INR');
  assert.equal(inrFormatted, '₹2,50,000');
});

test('course eligibility properly checks student percentage against minimum requirement', () => {
  const dummyCourse: UniversityCourse = {
    id: 'c1',
    name: 'B.Tech Computer Science & Engineering',
    degree: 'B.Tech',
    stream: 'Engineering & Tech',
    duration: '4 Years',
    annualTuitionINR: 220000,
    eligibility: 'NEB +2 Science (PCM) with min 60%',
    minPercentageNEB: 60,
    scholarshipUpTo: '30% for 75%+ in NEB'
  };

  const pass = checkCourseEligibility(dummyCourse, 74.5, 'NEB +2 Science');
  assert.equal(pass.isEligible, true);
  assert.equal(pass.shortfallPercentage, 0);

  const fail = checkCourseEligibility(dummyCourse, 55.0, 'NEB +2 Science');
  assert.equal(fail.isEligible, false);
  assert.equal(fail.shortfallPercentage, 5);
});

test('UniMatch scoring gives higher weight to budget fit and eligible courses', () => {
  const dummyUni: University = {
    id: 'uni-1',
    name: 'Vellore Institute of Technology',
    shortName: 'VIT',
    slug: 'vit-vellore',
    city: 'Vellore',
    state: 'Tamil Nadu',
    established: 1984,
    type: 'Deemed University',
    nirfRanking: 11,
    naacGrade: 'A++',
    logoUrl: 'https://images.unsplash.com/photo-1592280771190-3e2e4d571952?w=128&q=80',
    bannerUrl: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1200&q=80',
    campusSize: '372 Acres',
    officialWebsite: 'https://vit.ac.in',
    verifiedStatus: true,
    verifiedDate: '2026-03-15',
    overview: 'Premier engineering and research university.',
    courses: [
      {
        id: 'vit-cse',
        name: 'B.Tech Computer Science',
        degree: 'B.Tech',
        stream: 'Engineering & Tech',
        duration: '4 Years',
        annualTuitionINR: 198000,
        eligibility: 'NEB +2 Science (PCM) min 60%',
        minPercentageNEB: 60,
        scholarshipUpTo: 'SAARC 25% waiver'
      }
    ],
    hostelFeesAnnualINR: { nonAc: 65000, ac: 105000 },
    messDetails: 'Nepali and multi-cuisine mess available',
    facilities: ['Wi-Fi', '24/7 Library', 'Sports Complex'],
    placementStats: { averagePackageLPA: 9.2, highestPackageLPA: 102, topRecruiters: ['Microsoft', 'Amazon'], placementRatePercent: 92 },
    scholarshipsAvailable: ['SAARC Merit Waiver'],
    admissionDeadlines: { session: '2026-2027', deadlineDate: '2026-06-30', isOngoing: true },
    nepalSupport: { internationalDesk: true, nepaliStudentCount: 140, nepaliAssociation: 'Nepali Students Cultural Club VIT', equivalenceSupport: true, borderPickupAvailable: false },
    isSampleData: false,
    dataSource: 'Official VIT International Prospectus 2026'
  };

  const highMatchProfile: UniMatchProfile = {
    studentName: 'Rohan Sharma',
    nationality: 'Nepali',
    currentQualification: 'NEB +2 Science',
    percentage: 78,
    preferredDegree: 'B.Tech',
    preferredStream: 'Engineering & Tech',
    preferredStates: ['Tamil Nadu', 'Karnataka'],
    annualTuitionBudgetINR: 250000,
    hostelPreference: 'AC',
    englishTestStatus: 'None / Not Appeared',
    scholarshipNeed: 'Moderate / Nice to have',
    careerInterests: ['Software Engineering', 'AI']
  };

  const result = calculateMatchScore(highMatchProfile, dummyUni);
  assert.ok(result.matchScore >= 80, `Expected matchScore >= 80, got ${result.matchScore}`);
  assert.equal(result.budgetFit, 'Well within budget');
  assert.ok(result.reasons.length >= 3, 'Expected multiple transparent match reasons');
});

test('calculateMissingDocsCount detects pending required documents', () => {
  const docs: DocumentUploadItem[] = [
    { id: 'd1', name: 'SEE / 10th Marksheet', description: 'Copy', required: true, status: 'Uploaded' },
    { id: 'd2', name: '+2 Transcript', description: 'Copy', required: true, status: 'Not Uploaded' },
    { id: 'd3', name: 'Citizenship', description: 'Copy', required: true, status: 'Not Uploaded' },
    { id: 'd4', name: 'Extracurricular Certificates', description: 'Optional', required: false, status: 'Not Uploaded' }
  ];

  const count = calculateMissingDocsCount(docs);
  assert.equal(count, 2);
});

test('UniMatch correctly gives full location score when Anywhere in India is selected', () => {
  const dummyUni: University = {
    id: 'uni-punjab',
    name: 'Chandigarh University',
    shortName: 'CU',
    slug: 'cu-punjab',
    city: 'Mohali',
    state: 'Punjab',
    established: 2012,
    type: 'Private University',
    nirfRanking: 27,
    naacGrade: 'A+',
    logoUrl: 'https://example.com/logo.png',
    bannerUrl: 'https://example.com/banner.png',
    campusSize: '200 Acres',
    officialWebsite: 'https://cuchd.in',
    verifiedStatus: true,
    verifiedDate: '2026-03-01',
    overview: 'North India campus.',
    courses: [
      {
        id: 'cu-dip',
        name: 'Diploma in Computer Science & Engineering (Polytechnic)',
        degree: 'Diploma',
        stream: 'Engineering & Tech',
        duration: '3 Years',
        annualTuitionINR: 75000,
        eligibility: 'Class 10 (SEE) min 45%',
        minPercentageNEB: 45,
        scholarshipUpTo: '30%'
      },
      {
        id: 'cu-mba',
        name: 'Master of Business Administration (MBA)',
        degree: 'MBA',
        stream: 'Management',
        duration: '2 Years',
        annualTuitionINR: 155000,
        eligibility: 'Graduation min 50%',
        minPercentageNEB: 50,
        scholarshipUpTo: '30%'
      }
    ],
    hostelFeesAnnualINR: { nonAc: 60000, ac: 85000 },
    messDetails: 'Mess service',
    facilities: ['Wi-Fi'],
    placementStats: { averagePackageLPA: 7.2, highestPackageLPA: 54, topRecruiters: ['Wipro'], placementRatePercent: 90 },
    scholarshipsAvailable: ['CUCET'],
    admissionDeadlines: { session: '2026', deadlineDate: '2026-06-30', isOngoing: true },
    nepalSupport: { internationalDesk: true, nepaliStudentCount: 400, nepaliAssociation: 'Nepali Welfare', equivalenceSupport: true, borderPickupAvailable: true },
    isSampleData: false,
    dataSource: 'CU 2026'
  };

  const anywhereProfile: UniMatchProfile = {
    studentName: 'Aayush Adhikari',
    nationality: 'Nepali',
    currentQualification: 'SEE / 10th Passed',
    percentage: 72,
    preferredDegree: 'Diploma in Engineering',
    preferredStream: 'Engineering & Tech',
    preferredStates: ['Anywhere in India'],
    annualTuitionBudgetINR: 150000,
    hostelPreference: 'Non-AC',
    englishTestStatus: 'None / Not Appeared',
    scholarshipNeed: 'High Priority',
    careerInterests: ['Software Engineering']
  };

  const result = calculateMatchScore(anywhereProfile, dummyUni);
  assert.ok(result.matchScore >= 75, `Expected high match score for anywhere profile, got ${result.matchScore}`);
  assert.ok(result.reasons.some(r => r.includes('All-India open preference')), 'Expected reason indicating All-India preference match');
  assert.ok(result.eligibleCourses.length >= 1, 'Expected at least 1 matching diploma course');
});

test('WhatsApp routing generates exact New Student Admission Desk and Existing Student Support URLs', async () => {
  const { getNewStudentWhatsAppUrl, getExistingStudentWhatsAppUrl, DEFAULT_NEW_STUDENT_PHONE, DEFAULT_EXISTING_STUDENT_PHONE } = await import('../config/business.ts');

  assert.equal(DEFAULT_NEW_STUDENT_PHONE, '+977 9805007407');
  assert.equal(DEFAULT_EXISTING_STUDENT_PHONE, '+977 9805007407');

  const newStudentUrl = getNewStudentWhatsAppUrl();
  assert.equal(
    newStudentUrl,
    'https://wa.me/9779805007407?text=Namaste%20UniKhoj%20Birgunj%20Desk,%20I%20need%20guidance%20regarding%20admissions/scholarships'
  );

  const existingStudentUrl = getExistingStudentWhatsAppUrl();
  assert.ok(existingStudentUrl.startsWith('https://wa.me/9779805007407?text='));
});

test('UniMatch respects configurable UniMatchRuleConfig weights and filterUniversities excludes draft/archived universities', async () => {
  const { filterUniversities, DEFAULT_UNIMATCH_RULES } = await import('./matching.ts');
  const dummyUni: University = {
    id: 'uni-rule-test',
    name: 'Sharda University',
    shortName: 'SU',
    slug: 'sharda',
    city: 'Greater Noida',
    state: 'Delhi NCR',
    established: 2009,
    type: 'Private University',
    nirfRanking: 87,
    naacGrade: 'A+',
    logoUrl: 'https://example.com/logo.png',
    bannerUrl: 'https://example.com/banner.png',
    campusSize: '63 Acres',
    officialWebsite: 'https://sharda.ac.in',
    verifiedStatus: true,
    verifiedDate: '2026-03-01',
    publishStatus: 'published',
    overview: 'Global campus.',
    courses: [
      {
        id: 'su-bba',
        name: 'Bachelor of Business Administration',
        degree: 'BBA',
        stream: 'Management',
        duration: '3 Years',
        annualTuitionINR: 160000,
        eligibility: 'NEB +2 min 50%',
        minPercentageNEB: 50,
        scholarshipUpTo: '50% SAARC Waiver'
      }
    ],
    hostelFeesAnnualINR: { nonAc: 70000, ac: 100000 },
    messDetails: 'Mess included',
    facilities: ['Wi-Fi'],
    placementStats: { averagePackageLPA: 6.5, highestPackageLPA: 45, topRecruiters: ['Deloitte'], placementRatePercent: 88 },
    scholarshipsAvailable: ['SAARC Merit'],
    admissionDeadlines: { session: '2026', deadlineDate: '2026-07-15', isOngoing: true },
    nepalSupport: { internationalDesk: true, nepaliStudentCount: 350, nepaliAssociation: 'Nepali Society', equivalenceSupport: true, borderPickupAvailable: true },
    isSampleData: false,
    dataSource: 'Sharda 2026'
  };

  const draftUni: University = { ...dummyUni, id: 'uni-draft', publishStatus: 'draft' };
  const archivedUni: University = { ...dummyUni, id: 'uni-archived', publishStatus: 'archived' };

  const filtered = filterUniversities([dummyUni, draftUni, archivedUni], {});
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, 'uni-rule-test');

  const profile: UniMatchProfile = {
    studentName: 'Sita Karki',
    nationality: 'Nepali',
    currentQualification: 'NEB +2 Management',
    percentage: 55,
    preferredDegree: 'BBA',
    preferredStream: 'Management',
    preferredStates: ['Delhi NCR'],
    annualTuitionBudgetINR: 200000,
    hostelPreference: 'Non-AC',
    englishTestStatus: 'None / Not Appeared',
    scholarshipNeed: 'High Priority',
    careerInterests: ['Management']
  };

  const strictRules = {
    ...DEFAULT_UNIMATCH_RULES,
    minPassingPercentage: 65 // Student has 55%, so should be penalized under strict cutoff
  };

  const normalScore = calculateMatchScore(profile, dummyUni, DEFAULT_UNIMATCH_RULES);
  const strictScore = calculateMatchScore(profile, dummyUni, strictRules);
  assert.ok(strictScore.matchScore < normalScore.matchScore, 'Expected strict minPassingPercentageNEB cutoff to reduce score');
});

test('getUserInitials generates clean 2-letter ChatGPT-style avatar initials', () => {
  assert.equal(getUserInitials('Kshitiz Bhandari'), 'KB');
  assert.equal(getUserInitials('Subash Pandey'), 'SP');
  assert.equal(getUserInitials('Aarav'), 'AA');
  assert.equal(getUserInitials(''), 'US');
});

test('matchMentorsForUniversity automatically links CWS mentors by universityId, shortName, or partial name match', () => {
  const sampleMentors: SeniorMentor[] = [
    {
      id: 'm1',
      name: 'Aarav Sharma',
      fromCityNepal: 'Pokhara',
      currentUniversity: 'Vellore Institute of Technology (VIT Vellore)',
      universityId: 'uni-vit-vellore',
      course: 'B.Tech CSE',
      yearOfStudy: '3rd Year',
      avatarUrl: '',
      verifiedBadge: true,
      languages: ['Nepali', 'English'],
      helpfulAnswersCount: 10,
      about: 'VIT senior',
      contactConsentGiven: true
    },
    {
      id: 'm2',
      name: 'CMS Added Manipal Senior',
      fromCityNepal: 'Birgunj',
      currentUniversity: 'Manipal',
      universityId: 'custom-cms-id',
      course: 'BBA',
      yearOfStudy: '2nd Year',
      avatarUrl: '',
      verifiedBadge: true,
      languages: ['Nepali'],
      helpfulAnswersCount: 5,
      about: 'Manipal senior added via Admin CMS',
      contactConsentGiven: true
    }
  ];

  const vitMatches = matchMentorsForUniversity(
    { id: 'uni-vit-vellore', name: 'Vellore Institute of Technology', shortName: 'VIT Vellore', city: 'Vellore' },
    sampleMentors
  );
  assert.equal(vitMatches.length, 1);
  assert.equal(vitMatches[0].id, 'm1');

  const manipalMatches = matchMentorsForUniversity(
    { id: 'uni-mahe-manipal', name: 'Manipal Academy of Higher Education', shortName: 'MAHE Manipal', city: 'Manipal' },
    sampleMentors
  );
  assert.equal(manipalMatches.length, 1);
  assert.equal(manipalMatches[0].id, 'm2');
});

test('formatMentorCountryOnly displays strictly Country Name with flag and removes city/district names', () => {
  assert.equal(formatMentorCountryOnly('Pokhara, Kaski'), '🇳🇵 Nepal');
  assert.equal(formatMentorCountryOnly('Kathmandu (Baneshwor)'), '🇳🇵 Nepal');
  assert.equal(formatMentorCountryOnly('Birgunj, Parsa'), '🇳🇵 Nepal');
  assert.equal(formatMentorCountryOnly('New Delhi, India'), '🇮🇳 India');
  assert.equal(formatMentorCountryOnly('Beijing, China'), '🇨🇳 China');
  assert.equal(formatMentorCountryOnly(''), '🇳🇵 Nepal');
});

test('UniMatch budget slider bounds enforce ₹50,000 to ₹5,00,000 range in strict INR', async () => {
  const {
    UNIMATCH_BUDGET_MIN_INR,
    UNIMATCH_BUDGET_MAX_INR,
    UNIMATCH_BUDGET_STEP_INR,
    clampUniMatchBudgetINR
  } = await import('./matching.ts');

  assert.equal(UNIMATCH_BUDGET_MIN_INR, 50000);
  assert.equal(UNIMATCH_BUDGET_MAX_INR, 500000);
  assert.equal(UNIMATCH_BUDGET_STEP_INR, 10000);
  assert.equal(convertINRtoNPR(UNIMATCH_BUDGET_MIN_INR), 50000);
  assert.equal(convertINRtoNPR(UNIMATCH_BUDGET_MAX_INR), 500000);
  assert.equal(clampUniMatchBudgetINR(20000), 50000);
  assert.equal(clampUniMatchBudgetINR(950000), 500000);
  assert.equal(clampUniMatchBudgetINR(250000), 250000);
});

test('buildUniversitySharePayload and buildCompareSharePayload generate dynamic deep-link URLs', async () => {
  const { buildUniversitySharePayload, buildCompareSharePayload } = await import('./matching.ts');

  const uniShare = buildUniversitySharePayload(
    {
      id: 'uni-vit-vellore',
      slug: 'vit-vellore',
      name: 'Vellore Institute of Technology',
      shortName: 'VIT',
      city: 'Vellore',
      state: 'Tamil Nadu'
    },
    'https://unikhoj.com'
  );
  assert.equal(uniShare.url, 'https://unikhoj.com/universities?uni=vit-vellore');
  assert.ok(uniShare.title.includes('Vellore Institute of Technology'));

  const compareShare = buildCompareSharePayload(
    [
      { id: 'uni-mahe-manipal', slug: 'mahe-manipal', name: 'Manipal Academy', shortName: 'MAHE' },
      { id: 'uni-chandigarh-cu', slug: 'chandigarh-university', name: 'Chandigarh University', shortName: 'CU' }
    ],
    'https://unikhoj.com'
  );
  assert.ok(compareShare.url.startsWith('https://unikhoj.com/compare?compare='));
  assert.ok(compareShare.title.includes('MAHE vs CU'));
});

test('Resend email notification builder formats all 5 form types with exact subjects, WhatsApp link, and clickable document URLs', async () => {
  const {
    ADMIN_NOTIFICATION_RECIPIENTS,
    DEFAULT_RESEND_FROM,
    FALLBACK_RESEND_FROM,
    buildFormNotificationEmail,
    formatWhatsAppChatUrl
  } = await import('../server/emailService.ts');
  const { normalizeSourcePage, generateTrackingId } = await import('../services/supabaseService.ts');

  assert.ok(Array.isArray(ADMIN_NOTIFICATION_RECIPIENTS));
  assert.ok(ADMIN_NOTIFICATION_RECIPIENTS.length >= 1);
  assert.equal(ADMIN_NOTIFICATION_RECIPIENTS[0], 'contact@unikhoj.com');
  assert.equal(DEFAULT_RESEND_FROM, '"UniKhoj" <no-reply@unikhoj.com>');
  assert.equal(FALLBACK_RESEND_FROM, 'onboarding@resend.dev');

  assert.equal(normalizeSourcePage('Explore Universities'), 'explore');
  assert.equal(normalizeSourcePage('Compare'), 'compare');
  assert.equal(normalizeSourcePage('UniMatch Step 4'), 'unimatch');

  const tid = generateTrackingId();
  assert.match(tid, /^US-\d{6}$/);

  const waUrl = formatWhatsAppChatUrl('9841234567', 'Aarav');
  assert.ok(waUrl.startsWith('https://wa.me/9779841234567'));

  // 1. Admission inquiry
  const f1 = buildFormNotificationEmail('admission_inquiry', {
    full_name: 'Aarav Sharma',
    student_name: 'Aarav Sharma',
    email: 'aarav@gmail.com',
    whatsapp_number: '+977 9841234567',
    target_university: 'Vellore Institute of Technology',
    target_course: 'B.Tech CSE',
    academic_percentage: '84%',
    message: 'Need SAARC quota info',
    source_page: 'explore'
  });
  assert.equal(f1.subject, '🎓 New University Application: Aarav Sharma for Vellore Institute of Technology');
  assert.ok(f1.html.includes('https://wa.me/9779841234567'));

  // 2. Scholarship PDF lead
  const f2 = buildFormNotificationEmail('scholarship_lead', {
    full_name: 'Sita Thapa',
    whatsapp_number: '+977 9812345678',
    email: 'sita@gmail.com',
    target_course: 'MBBS',
    scholarship_interest: 'COMPEX Scheme',
    source_page: 'scholarships'
  });
  assert.equal(f2.subject, '📄 Scholarship PDF Lead: Sita Thapa (MBBS)');

  // 3. UniMatch submission
  const f3 = buildFormNotificationEmail('unimatch_submission', {
    full_name: 'Rohan Gurung',
    email: 'rohan@gmail.com',
    whatsapp_number: '+977 9801122334',
    qualification: 'NEB +2 Science',
    academic_score: '82%',
    entrance_pathway: 'Direct Admission',
    target_program: 'B.Tech / B.E.',
    max_annual_budget: '₹2,25,000 / Year',
    preferred_states: ['Punjab', 'Karnataka'],
    hostel_required: true,
    scholarship_priority: 'High',
    matched_universities: [{ name: 'VIT Vellore', matchScore: 94 }]
  });
  assert.equal(f3.subject, '🎯 New UniMatch Profile: Rohan Gurung - Budget ₹2,25,000 / Year (B.Tech / B.E.)');

  // 4. Student connect request
  const f4 = buildFormNotificationEmail('student_connect', {
    student_name: 'Nisha Karki',
    whatsapp_number: '+977 9860001122',
    email: 'nisha@gmail.com',
    current_education: '+2 Science',
    mentor_name: 'Bishal Adhikari',
    mentor_university: 'VIT Vellore',
    question_or_message: 'How is the hostel food?'
  });
  assert.equal(f4.subject, '🤝 Mentor Connect Request: Nisha Karki wants to connect with Bishal Adhikari (VIT Vellore)');
  assert.ok(f4.html.includes('Chat with Student on WhatsApp'));

  // 5. Full Online Admission & Documents
  const f5 = buildFormNotificationEmail('online_admission', {
    tracking_id: 'US-654321',
    full_name: 'Kshitiz Bhandari',
    email: 'kshitiz@gmail.com',
    whatsapp_number: '+977 9805007407',
    permanent_address_nepal: 'Kathmandu, Nepal',
    target_university: 'Chandigarh University',
    target_program: 'B.Tech CSE',
    highest_qualification: 'NEB +2 Science',
    class_12_percentage: 86.5,
    class_10_marksheet_url: 'https://supabase.co/storage/v1/object/public/student-documents/10th.pdf',
    class_12_transcript_url: 'https://supabase.co/storage/v1/object/public/student-documents/12th.pdf',
    citizenship_or_passport_url: 'https://supabase.co/storage/v1/object/public/student-documents/cit.pdf',
    application_status: 'Inquiry Submitted'
  });
  assert.equal(f5.subject, '🚀 URGENT: Full Online Admission & Documents Submitted by Kshitiz Bhandari (Chandigarh University)');
  assert.ok(f5.html.includes('https://supabase.co/storage/v1/object/public/student-documents/10th.pdf'));
  assert.ok(f5.html.includes('https://supabase.co/storage/v1/object/public/student-documents/12th.pdf'));
  assert.ok(f5.html.includes('https://supabase.co/storage/v1/object/public/student-documents/cit.pdf'));
});

test('getScholarshipDeadlineCountdown returns formatted live countdown labels and filterGlobalScholarships hides expired scholarships', async () => {
  const { getScholarshipDeadlineCountdown, filterGlobalScholarships } = await import('./platformEnhancements.ts');
  const { INITIAL_SCHOLARSHIPS } = await import('../data/mockData.ts');

  const refDate = new Date('2026-11-02T10:00:00Z');
  const twelveDays = getScholarshipDeadlineCountdown('2026-11-14', 'sch-1', refDate);
  assert.equal(twelveDays.label, '12 Days Left');
  assert.equal(twelveDays.isExpired, false);

  const expired = getScholarshipDeadlineCountdown('2026-06-30', 'sch-expired', refDate);
  assert.equal(expired.isExpired, true);
  assert.equal(expired.label, 'Expired');

  const activePlusExpired = [
    ...INITIAL_SCHOLARSHIPS.slice(0, 2),
    {
      ...INITIAL_SCHOLARSHIPS[0],
      id: 'sch-past-expired',
      title: 'Expired Past Scholarship',
      applicationClosingDate: '2026-06-30',
      status: 'Open' as const
    }
  ];

  const visible = filterGlobalScholarships(activePlusExpired, { referenceDate: refDate });
  assert.equal(visible.length, 2);
  assert.ok(!visible.some((s) => s.id === 'sch-past-expired'), 'Expected expired scholarship to be automatically hidden');
});

test('hydrateSupabaseUniversityRow and mergeFeaturedWithSupabaseUniversities hydrate NULL columns and keep featured universities at top', async () => {
  const {
    parseCityAndStateFromLocation,
    hydrateSupabaseUniversityRow,
    mergeFeaturedWithSupabaseUniversities,
    DEFAULT_ESTIMATED_TUITION_TEXT,
    DEFAULT_SUPABASE_COURSE_LABELS
  } = await import('./platformEnhancements.ts');
  const { INITIAL_UNIVERSITIES } = await import('../data/mockData.ts');

  const loc = parseCityAndStateFromLocation('Bengaluru, Karnataka');
  assert.equal(loc.city, 'Bengaluru');
  assert.equal(loc.state, 'Karnataka');

  const hydrated = hydrateSupabaseUniversityRow(
    {
      id: '29f2b5df-b976-432f-8386-07aa76b706e0',
      name: 'Indian Institute of Science',
      location: 'Bengaluru, Karnataka',
      country: 'India',
      ranking: null,
      tuition_fee: null,
      scholarship_info: null,
      courses: [],
      highlights: null,
      logo_url: null
    },
    0
  );

  assert.equal(hydrated.name, 'Indian Institute of Science');
  assert.equal(hydrated.city, 'Bengaluru');
  assert.equal(hydrated.state, 'Karnataka');
  assert.equal(hydrated.tuitionFeeText, DEFAULT_ESTIMATED_TUITION_TEXT);
  assert.equal(hydrated.nirfRanking, 'UGC & AIU Approved');
  assert.deepEqual(
    hydrated.courses.map((c) => c.degree),
    DEFAULT_SUPABASE_COURSE_LABELS
  );

  const merged = mergeFeaturedWithSupabaseUniversities(
    INITIAL_UNIVERSITIES,
    [
      {
        id: 'dup-vit',
        name: INITIAL_UNIVERSITIES[0].name,
        location: 'Vellore, Tamil Nadu'
      },
      {
        id: 'supa-osmania',
        name: 'Osmania University',
        location: 'Hyderabad, Telangana',
        ranking: null,
        tuition_fee: null,
        courses: []
      }
    ]
  );

  // Featured universities stay at the top and duplicate VIT name is not added twice
  assert.equal(merged[0].id, INITIAL_UNIVERSITIES[0].id);
  assert.equal(merged.length, INITIAL_UNIVERSITIES.length + 1);
  assert.equal(merged[merged.length - 1].name, 'Osmania University');
});

test('matchMentorsForUniversity strictly matches only the viewed university and INITIAL_MENTORS defaults to zero', async () => {
  const { matchMentorsForUniversity } = await import('./matching.ts');
  const { INITIAL_MENTORS } = await import('../data/mockData.ts');

  assert.equal(INITIAL_MENTORS.length, 0, 'INITIAL_MENTORS must strictly default to 0 mentors');

  const testMentors = [
    {
      id: 'mentor-fixture-vit',
      name: 'Aarav Sharma',
      fromCityNepal: 'Pokhara, Kaski',
      currentUniversity: 'Vellore Institute of Technology (VIT Vellore)',
      universityId: 'uni-vit-vellore',
      course: 'B.Tech CSE',
      yearOfStudy: '3rd Year',
      avatarUrl: '',
      verifiedBadge: true,
      isActive: true,
      languages: ['Nepali', 'English'],
      helpfulAnswersCount: 10,
      about: 'VIT mentor',
      contactConsentGiven: true
    },
    {
      id: 'mentor-fixture-srm',
      name: 'Shristi Karki',
      fromCityNepal: 'Butwal',
      currentUniversity: 'SRM Institute of Science and Technology (SRMIST)',
      universityId: 'uni-srm-chennai',
      course: 'B.Tech Biotechnology',
      yearOfStudy: '3rd Year',
      avatarUrl: '',
      verifiedBadge: true,
      isActive: true,
      languages: ['Nepali', 'English'],
      helpfulAnswersCount: 8,
      about: 'SRM mentor',
      contactConsentGiven: true
    }
  ];

  const vitMatches = matchMentorsForUniversity(
    {
      id: 'uni-vit-vellore',
      name: 'Vellore Institute of Technology',
      shortName: 'VIT Vellore',
      city: 'Vellore'
    },
    testMentors
  );
  assert.equal(vitMatches.length, 1);
  assert.equal(vitMatches[0].name, 'Aarav Sharma');

  const kiitMatches = matchMentorsForUniversity(
    {
      id: 'supa-kiit',
      name: 'Kalinga Institute of Industrial Technology',
      shortName: 'KIIT Bhubaneswar',
      city: 'Bhubaneswar'
    },
    testMentors
  );
  assert.equal(kiitMatches.length, 0, 'Expected zero mentors for KIIT so fallback generic senior request modal is triggered');

  const srmMainMatches = matchMentorsForUniversity(
    {
      id: 'uni-srm-chennai',
      name: 'SRM Institute of Science and Technology (Kattankulathur Main Campus, Chennai, Tamil Nadu)',
      shortName: 'SRM Kattankulathur (Main)',
      city: 'Chennai'
    },
    testMentors
  );
  assert.equal(srmMainMatches.length, 1);
  assert.equal(srmMainMatches[0].name, 'Shristi Karki');

  const srmSikkimMatches = matchMentorsForUniversity(
    {
      id: 'uni-srm-sikkim-gangtok',
      name: 'SRM University, Sikkim (Gangtok, Sikkim)',
      shortName: 'SRM Sikkim (Gangtok)',
      city: 'Gangtok'
    },
    testMentors
  );
  assert.equal(srmSikkimMatches.length, 0, 'Expected SRM Sikkim not to falsely match Chennai Kattankulathur mentor');
});

test('Searching exact acronym "SRM" returns strictly 1 authoritative card while campus-specific queries return regional SRM campuses', async () => {
  const { filterUniversities } = await import('./matching.ts');
  const { INITIAL_UNIVERSITIES } = await import('../data/mockData.ts');

  const srmExactResults = filterUniversities(INITIAL_UNIVERSITIES, { search: 'SRM' });
  assert.equal(srmExactResults.length, 1);
  assert.equal(srmExactResults[0].id, 'uni-srm-chennai');

  const srmSikkimResults = filterUniversities(INITIAL_UNIVERSITIES, { search: 'SRM Sikkim' });
  assert.ok(srmSikkimResults.some((u) => u.id === 'uni-srm-sikkim-gangtok'));
});

test('resolveUniversityLogoMeta implements 3-Tier Logo System (Supabase logo_url -> Google Favicon -> Initials Crest)', async () => {
  const { resolveUniversityLogoMeta, getUniversityInitials } = await import('./matching.ts');

  // Tier 1: Direct custom logo_url from Supabase
  const tier1 = resolveUniversityLogoMeta({
    id: 'uni-custom',
    name: 'Custom Tech University',
    logo_url: 'https://cdn.example.edu/crest.png'
  });
  assert.equal(tier1.tier1Url, 'https://cdn.example.edu/crest.png');

  // Tier 2: Mapped official domain favicon (ignoring generic Unsplash stock photo)
  const tier2 = resolveUniversityLogoMeta({
    id: 'uni-kiit',
    name: 'Kalinga Institute of Industrial Technology',
    logoUrl: 'https://images.unsplash.com/photo-1592280771190-3e2e4d571952?w=160&q=80'
  });
  assert.equal(tier2.tier1Url, null);
  assert.equal(tier2.domain, 'kiit.ac.in');
  assert.equal(tier2.tier2FaviconUrl, 'https://www.google.com/s2/favicons?domain=kiit.ac.in&sz=128');
  assert.equal(tier2.initials, 'KIIT');

  // Tier 3: Unmapped university gets distinct initials and crest palette
  assert.equal(getUniversityInitials({ name: 'Panjab University' }), 'PU');
  assert.equal(getUniversityInitials({ name: "Siksha 'O' Anusandhan" }), 'SOA');
  assert.equal(getUniversityInitials({ name: 'SRM University, Sikkim (Gangtok, Sikkim)' }), 'SRM');
});

test('sortUniversitiesByPriority orders Top 15 popular & NIRF universities in exact 1..15 sequence and moves secondary SRM campuses below rank #35', async () => {
  const { sortUniversitiesByPriority, isSecondarySrmCampus, filterUniversities } = await import('./matching.ts');
  const { hydrateSupabaseUniversityRow, mergeFeaturedWithSupabaseUniversities } = await import('./platformEnhancements.ts');
  const { INITIAL_UNIVERSITIES } = await import('../data/mockData.ts');

  // Create 30 sample Supabase universities so total non-secondary-SRM count exceeds 36
  const extraSupabaseRows = Array.from({ length: 30 }, (_, idx) => ({
    id: `supa-extra-${idx + 1}`,
    name: `National Institute of Technology Campus ${idx + 1}`,
    location: 'New Delhi, Delhi'
  }));

  const fullCatalog = mergeFeaturedWithSupabaseUniversities(INITIAL_UNIVERSITIES, extraSupabaseRows);
  const sorted = sortUniversitiesByPriority(fullCatalog);

  const expectedTop15Ids = [
    'uni-mahe-manipal',       // 1. Manipal Academy of Higher Education (MAHE)
    'uni-vit-vellore',        // 2. Vellore Institute of Technology (VIT)
    'uni-delhi-du',           // 3. University of Delhi (DU)
    'uni-bhu-varanasi',       // 4. Banaras Hindu University (BHU)
    'uni-jmi-delhi',          // 5. Jamia Millia Islamia (JMI)
    'uni-jnu-delhi',          // 6. Jawaharlal Nehru University (JNU)
    'uni-iisc-bangalore',     // 7. Indian Institute of Science (IISc)
    'uni-srm-chennai',        // 8. SRM Institute of Science and Technology (Main Campus)
    'uni-chandigarh-cu',      // 9. Chandigarh University (CU)
    'uni-lpu-punjab',         // 10. Lovely Professional University (LPU)
    'uni-bits-pilani',        // 11. Birla Institute of Technology and Science (BITS Pilani)
    'uni-amu-aligarh',        // 12. Aligarh Muslim University (AMU)
    'uni-symbiosis-pune',     // 13. Symbiosis International University
    'uni-christ-bangalore',   // 14. Christ University
    'uni-kiit-bhubaneswar'    // 15. Kalinga Institute of Industrial Technology (KIIT)
  ];

  assert.deepEqual(
    sorted.slice(0, 15).map((u) => u.id),
    expectedTop15Ids,
    'Top 15 universities must match exact requested priority order'
  );

  // Verify secondary SRM campuses sit strictly below rank #35 (1-based rank >= 37, i.e. 0-based index >= 36)
  sorted.forEach((uni, index) => {
    if (isSecondarySrmCampus(uni)) {
      const rank1Based = index + 1;
      assert.ok(
        rank1Based > 35,
        `Expected secondary SRM campus "${uni.name}" to be below rank #35, but found at rank #${rank1Based}`
      );
    }
  });

  // Verify searching "SRM" returns strictly 1 authoritative card with Main Campus #1
  const srmSearch = sortUniversitiesByPriority(filterUniversities(sorted, { search: 'SRM' }));
  assert.equal(srmSearch.length, 1);
  assert.equal(srmSearch[0].id, 'uni-srm-chennai');
});

test('fetchWithCacheAndDedup deduplicates concurrent requests and caches responses until TTL expiration', async () => {
  const { fetchWithCacheAndDedup, clearApiCache } = await import('./performanceOptimization.ts');
  clearApiCache();

  let networkCalls = 0;
  const fetcher = async () => {
    networkCalls += 1;
    await new Promise((r) => setTimeout(r, 15));
    return { count: 780, call: networkCalls };
  };

  // Fire 5 concurrent requests with the same cache key -> must execute fetcher only ONCE
  const [r1, r2, r3, r4, r5] = await Promise.all([
    fetchWithCacheAndDedup('test-universities', fetcher, { ttlMs: 5000 }),
    fetchWithCacheAndDedup('test-universities', fetcher, { ttlMs: 5000 }),
    fetchWithCacheAndDedup('test-universities', fetcher, { ttlMs: 5000 }),
    fetchWithCacheAndDedup('test-universities', fetcher, { ttlMs: 5000 }),
    fetchWithCacheAndDedup('test-universities', fetcher, { ttlMs: 5000 })
  ]);

  assert.equal(networkCalls, 1, 'Expected single-flight deduplication to invoke fetcher only once');
  assert.deepEqual(r1, { count: 780, call: 1 });
  assert.deepEqual(r5, { count: 780, call: 1 });

  // Subsequent call within TTL returns cached result without calling fetcher
  const cachedResult = await fetchWithCacheAndDedup('test-universities', fetcher, { ttlMs: 5000 });
  assert.equal(networkCalls, 1);
  assert.deepEqual(cachedResult, { count: 780, call: 1 });
});

test('paginateAndFilterUniversities enforces 15 universities per page (10-20 range) and supports search, state, and fee sorting', async () => {
  const { paginateAndFilterUniversities, optimizeImageUrl } = await import('./performanceOptimization.ts');
  const { INITIAL_UNIVERSITIES } = await import('../data/mockData.ts');

  const page1 = paginateAndFilterUniversities(INITIAL_UNIVERSITIES, { page: 1, limit: 15 });
  assert.equal(page1.page, 1);
  assert.equal(page1.limit, 15);
  assert.equal(page1.universities.length, 15);
  assert.equal(page1.total, INITIAL_UNIVERSITIES.length);
  assert.equal(page1.hasMore, true);

  const page2 = paginateAndFilterUniversities(INITIAL_UNIVERSITIES, { page: 2, limit: 15 });
  assert.equal(page2.page, 2);
  assert.notEqual(page1.universities[0].id, page2.universities[0].id);

  // Verify WebP image URL optimization
  const optimizedWebp = optimizeImageUrl(
    'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1200&q=80',
    { width: 640, quality: 75, format: 'webp' }
  );
  assert.ok(optimizedWebp.includes('fm=webp'));
  assert.ok(optimizedWebp.includes('w=640'));
  assert.ok(optimizedWebp.includes('q=75'));
});

test('getModuleStatusText returns exact subtitles for all 6 primary modules and DEFAULT_CACHE_TTL_MS is 15 minutes', async () => {
  const { DEFAULT_CACHE_TTL_MS, getModuleStatusText } = await import('./performanceOptimization.ts');
  const { resolveUniversityLogoMeta } = await import('./matching.ts');

  assert.equal(DEFAULT_CACHE_TTL_MS, 15 * 60 * 1000);
  assert.equal(getModuleStatusText('universities'), 'Loading Verified Universities...');
  assert.equal(getModuleStatusText('scholarships'), 'Exploring Verified Scholarships...');
  assert.equal(getModuleStatusText('compare'), 'Comparing Institutions...');
  assert.equal(getModuleStatusText('unimatch'), 'Matching Your Academic Profile...');
  assert.equal(getModuleStatusText('connect'), 'Connecting with Nepali Seniors...');
  assert.equal(getModuleStatusText('admission'), 'Syncing Live Admission Status...');

  // Verify VIT Vellore and IISc Bengaluru logo fallback initials
  const vitLogo = resolveUniversityLogoMeta({
    id: 'uni-vit-vellore',
    name: 'Vellore Institute of Technology',
    shortName: 'VIT Vellore'
  });
  assert.equal(vitLogo.initials, 'VIT');

  const iiscLogo = resolveUniversityLogoMeta({
    id: 'uni-iisc-bangalore',
    name: 'Indian Institute of Science',
    shortName: 'IISc Bengaluru'
  });
  assert.equal(iiscLogo.initials, 'IISc');
});

test('buildComparisonReportData builds complete 7-row comparison report with UniKhoj-University-Comparison-2026.pdf filename and strict INR fee breakdown', async () => {
  const { buildComparisonReportData, DEFAULT_COMPARISON_PDF_FILENAME } = await import('./pdfExport.ts');
  const { INITIAL_UNIVERSITIES } = await import('../data/mockData.ts');

  const sampleUnis = INITIAL_UNIVERSITIES.slice(0, 3);
  const report = buildComparisonReportData(sampleUnis, 'INR');

  assert.equal(DEFAULT_COMPARISON_PDF_FILENAME, 'UniKhoj-University-Comparison-2026.pdf');
  assert.equal(report.filename, 'UniKhoj-University-Comparison-2026.pdf');
  assert.equal(report.universities.length, 3);
  assert.equal(report.comparisonRows.length, 7);
  assert.equal(report.helpline, '+977 980-5007407');
  assert.equal(report.email, 'unikhoj.hq@gmail.com');
  assert.ok(report.comparisonRows[2].values[0].includes('Lakh'));
});

test('DIT University (Dehradun, Uttarakhand) and all regional hubs are present, deduplicated against Supabase rows, and return strictly 1 unique card when searched by acronym', async () => {
  const { filterUniversities, getExpectedNepaliFeeSummary, NEPALI_FEE_DISCLAIMER_TEXT } = await import('./matching.ts');
  const { mergeFeaturedWithSupabaseUniversities } = await import('./platformEnhancements.ts');
  const { INITIAL_UNIVERSITIES } = await import('../data/mockData.ts');

  // Verify DIT University exists with complete profile
  const ditUni = INITIAL_UNIVERSITIES.find((u) => u.id === 'uni-dit-dehradun');
  assert.ok(ditUni, 'Expected DIT University, Dehradun to be present in INITIAL_UNIVERSITIES');
  assert.equal(ditUni!.city, 'Dehradun');
  assert.equal(ditUni!.state, 'Uttarakhand');
  assert.equal(ditUni!.naacGrade, 'A');

  const ditDegrees = ditUni!.courses.map((c) => c.degree);
  for (const deg of ['B.Tech', 'B.Pharm', 'B.Arch', 'BCA', 'MBA']) {
    assert.ok(ditDegrees.includes(deg), `Expected DIT University to offer ${deg}`);
  }

  // Verify canonical deduplication merges hydrated Supabase rows like "SR University" and "DIT University"
  const mergedWithDuplicates = mergeFeaturedWithSupabaseUniversities(INITIAL_UNIVERSITIES, [
    { id: 'supa-sru-dup', name: 'SR University', location: 'Warangal, Telangana' },
    { id: 'supa-dit-dup', name: 'DIT University', location: 'Dehradun, Uttarakhand' },
    { id: 'supa-mahe-dup', name: 'Manipal Academy of Higher Education-Manipal', location: 'Manipal, Karnataka' }
  ]);
  assert.equal(
    mergedWithDuplicates.length,
    INITIAL_UNIVERSITIES.length,
    'Expected duplicate Supabase rows for SR University, DIT University, and MAHE to be merged into single authoritative records'
  );

  // Verify searching DIT, DIT University, Dehradun, or Uttarakhand immediately returns DIT University at #1
  for (const query of ['DIT', 'DIT University', 'Dehradun', 'Uttarakhand']) {
    const results = filterUniversities(mergedWithDuplicates, { search: query });
    assert.ok(results.length > 0, `Expected search "${query}" to return results`);
    assert.equal(
      results[0].id,
      'uni-dit-dehradun',
      `Expected search "${query}" to return DIT University at #1, got ${results[0].name}`
    );
  }

  // Verify Dehradun hub has all 5 requested universities
  const dehradunResults = filterUniversities(mergedWithDuplicates, { search: 'Dehradun' });
  const dehradunIds = dehradunResults.map((u) => u.id);
  for (const id of ['uni-dit-dehradun', 'uni-geu-dehradun', 'uni-upes-dehradun', 'uni-uu-dehradun', 'uni-dbuu-dehradun']) {
    assert.ok(dehradunIds.includes(id), `Expected Dehradun search to include ${id}`);
  }

  // Verify smart acronym search returns strictly 1 unique card for each canonical institution acronym
  const singleCardAcronymPairs: Array<[string, string]> = [
    ['sru', 'uni-sru-warangal'],
    ['srm', 'uni-srm-chennai'],
    ['dit', 'uni-dit-dehradun'],
    ['vit', 'uni-vit-vellore'],
    ['mahe', 'uni-mahe-manipal'],
    ['du', 'uni-delhi-du'],
    ['bhu', 'uni-bhu-varanasi'],
    ['jmi', 'uni-jmi-delhi'],
    ['jnu', 'uni-jnu-delhi'],
    ['iisc', 'uni-iisc-bangalore'],
    ['lpu', 'uni-lpu-punjab'],
    ['cu', 'uni-chandigarh-cu'],
    ['kiit', 'uni-kiit-bhubaneswar'],
    ['geu', 'uni-geu-dehradun'],
    ['upes', 'uni-upes-dehradun'],
    ['uu', 'uni-uu-dehradun'],
    ['dbuu', 'uni-dbuu-dehradun'],
    ['mmu', 'uni-mmu-mullana'],
    ['bmsce', 'uni-bmsce-bangalore'],
    ['rvce', 'uni-rvce-bangalore'],
    ['pesu', 'uni-pes-bangalore'],
    ['msrit', 'uni-msrit-bangalore'],
    ['nmit', 'uni-nmit-bangalore'],
    ['soa', 'uni-soa-bhubaneswar']
  ];

  for (const [acronym, expectedId] of singleCardAcronymPairs) {
    const res = filterUniversities(mergedWithDuplicates, { search: acronym });
    assert.equal(res.length, 1, `Expected acronym "${acronym}" to return strictly 1 unique card, got ${res.length}`);
    assert.equal(res[0].id, expectedId, `Expected acronym "${acronym}" to return ${expectedId}`);
  }

  // Verify Clean Single Average Fee Summary formatting & Single-Line 4-Yr Package Pill (zero min-max ranges)
  const ditFees = getExpectedNepaliFeeSummary(ditUni!);
  assert.ok(ditFees.expectedAnnualTuitionText.startsWith('~'), 'Expected tuition text to start with ~');
  assert.ok(!ditFees.expectedAnnualTuitionText.includes('–'), 'Expected tuition text to have no min-max range');
  assert.ok(!ditFees.expectedAnnualTuitionText.toLowerCase().includes('expected'), 'Expected tuition text to omit (Expected) suffix');
  assert.ok(ditFees.expectedHostelAnnualText.endsWith('k/yr'), 'Expected hostel text in ~₹XXk/yr format');
  assert.ok(
    ditFees.singleLinePackagePillText.includes('Hostel:') &&
      ditFees.singleLinePackagePillText.includes('• Avg. 4-Yr Package (with Hostel): ~₹'),
    'Expected single-line package pill format'
  );
  assert.equal(
    NEPALI_FEE_DISCLAIMER_TEXT,
    'Note: Displayed fees and hostel packages are expected estimates for Nepali students (after applicable SAARC/merit waivers) and may vary slightly by intake year, branch, and room category.'
  );
});

test('UniMatch strict hard filter prevents budget leakage (e.g. ₹50,000/yr excludes Manipal/Symbiosis/VIT and returns Tier A Central Universities)', async () => {
  const { INITIAL_UNIVERSITIES } = await import('../data/mockData.ts');
  const lowBudgetBBAProfile: UniMatchProfile = {
    currentQualification: 'NEB +2 Management',
    stream: 'Management',
    percentage: 78,
    preferredStream: 'Management',
    preferredDegree: 'BBA',
    annualTuitionBudgetINR: 50000,
    preferredStates: ['Any State in India'],
    requiresHostel: true,
    scholarshipPriority: 'High'
  };

  const { primaryMatches, stretchMatches } = rankUniversitiesForUniMatch(
    lowBudgetBBAProfile,
    INITIAL_UNIVERSITIES
  );

  assert.ok(primaryMatches.length >= 3, `Expected at least 3 Tier A Central Universities under ₹50k/yr for BBA, got ${primaryMatches.length}`);

  // Verify every single primary match passes the hard filter and has effectiveAnnualFeeINR <= 50,000
  for (const match of primaryMatches) {
    assert.equal(match.passesHardFilter, true, `Expected ${match.university.name} to pass hard filter`);
    assert.ok(
      (match.effectiveAnnualFeeINR ?? Infinity) <= 50000,
      `Expected ${match.university.name} effective fee (${match.effectiveAnnualFeeINR}) <= ₹50,000`
    );
    assert.ok(
      match.matchedCourse && matchTargetProgramCourse(match.matchedCourse, 'BBA', 'Management'),
      `Expected ${match.university.name} matched course (${match.matchedCourse?.degree}) to strictly match BBA`
    );
  }

  // Verify high-cost Tier C private universities (Manipal, Symbiosis, Christ, VIT) do NOT appear in primaryMatches
  const primaryIds = new Set(primaryMatches.map(m => m.university.id));
  assert.ok(!primaryIds.has('uni-mahe-manipal'), 'Manipal (MAHE) must NOT leak into ₹50,000/yr primary matches');
  assert.ok(!primaryIds.has('uni-symbiosis-pune'), 'Symbiosis Pune must NOT leak into ₹50,000/yr primary matches');
  assert.ok(!primaryIds.has('uni-christ-bangalore'), 'Christ University must NOT leak into ₹50,000/yr primary matches');
  assert.ok(!primaryIds.has('uni-vit-vellore'), 'VIT Vellore must NOT leak into ₹50,000/yr primary matches');

  // Verify Tier A Central Universities (DU, BHU, JMI, AMU) ARE in primaryMatches
  assert.ok(primaryIds.has('uni-delhi-du'), 'Expected Delhi University (DU) in ₹50,000/yr BBA matches');
  assert.ok(primaryIds.has('uni-bhu-varanasi'), 'Expected BHU Varanasi in ₹50,000/yr BBA matches');
  assert.ok(primaryIds.has('uni-jmi-delhi'), 'Expected Jamia Millia Islamia (JMI) in ₹50,000/yr BBA matches');
  assert.ok(primaryIds.has('uni-amu-aligarh'), 'Expected AMU Aligarh in ₹50,000/yr BBA matches');

  // Verify stretchMatches contains universities that offer BBA and meet cutoff but exceed ₹50,000/yr
  assert.ok(stretchMatches.length > 0, 'Expected stretchMatches to capture BBA options above ₹50,000/yr');
  for (const stretch of stretchMatches) {
    assert.equal(stretch.passesHardFilter, false);
    assert.equal(stretch.hardFilterRejectionReason, 'exceeds_budget');
    assert.ok((stretch.effectiveAnnualFeeINR ?? 0) > 50000);
  }
});

test('UniMatch strict target course alignment rejects engineering-only universities for BA LLB or BBA and extracts exact course fee', async () => {
  const { INITIAL_UNIVERSITIES } = await import('../data/mockData.ts');
  const lawProfile: UniMatchProfile = {
    currentQualification: 'NEB +2 Humanities / Law',
    stream: 'Law & Humanities',
    percentage: 75,
    preferredStream: 'Law & Humanities',
    preferredDegree: 'BA LLB / BBA LLB',
    annualTuitionBudgetINR: 250000,
    preferredStates: ['Any State in India'],
    requiresHostel: true,
    scholarshipPriority: 'High'
  };

  // BITS Pilani and IISc Bangalore do NOT offer BA LLB
  const bits = INITIAL_UNIVERSITIES.find(u => u.id === 'uni-bits-pilani')!;
  const iisc = INITIAL_UNIVERSITIES.find(u => u.id === 'uni-iisc-bangalore')!;
  const bitsEval = calculateMatchScore(lawProfile, bits);
  const iiscEval = calculateMatchScore(lawProfile, iisc);

  assert.equal(bitsEval.passesHardFilter, false, 'BITS Pilani should fail hard filter for BA LLB');
  assert.equal(bitsEval.hardFilterRejectionReason, 'program_unavailable');
  assert.equal(iiscEval.passesHardFilter, false, 'IISc Bangalore should fail hard filter for BA LLB');
  assert.equal(iiscEval.hardFilterRejectionReason, 'program_unavailable');

  // Christ Bangalore (₹2,15,000) and Symbiosis Pune (₹3,95,000) DO offer BA LLB; verify exact BA LLB course fee is extracted
  const christ = INITIAL_UNIVERSITIES.find(u => u.id === 'uni-christ-bangalore')!;
  const christEval = calculateMatchScore(lawProfile, christ);
  assert.equal(christEval.passesHardFilter, true, 'Christ University should pass hard filter for BA LLB at ₹2.5L budget');
  assert.equal(christEval.matchedCourse?.degree, 'BA LLB');
  assert.equal(christEval.grossAnnualTuitionINR, 215000);

  const symbiosis = INITIAL_UNIVERSITIES.find(u => u.id === 'uni-symbiosis-pune')!;
  const symEvalAt250k = calculateMatchScore(lawProfile, symbiosis);
  assert.equal(symEvalAt250k.matchedCourse?.degree, 'BA LLB');
  assert.equal(symEvalAt250k.grossAnnualTuitionINR, 395000);
  assert.equal(symEvalAt250k.passesHardFilter, false, 'Symbiosis BA LLB (₹3.95L gross / ₹3.55L net) should exceed ₹2.5L budget');
  assert.equal(symEvalAt250k.hardFilterRejectionReason, 'exceeds_budget');

  const symEvalAt400k = calculateMatchScore({ ...lawProfile, annualTuitionBudgetINR: 400000 }, symbiosis);
  assert.equal(symEvalAt400k.passesHardFilter, true, 'Symbiosis BA LLB should pass hard filter at ₹4.0L budget');

  // Verify classifyUniversityBudgetTier brackets
  const du = INITIAL_UNIVERSITIES.find(u => u.id === 'uni-delhi-du')!;
  assert.equal(classifyUniversityBudgetTier(du, 42000), 'Tier A');
  assert.equal(classifyUniversityBudgetTier(symbiosis, 120000), 'Tier B');
  assert.equal(classifyUniversityBudgetTier(symbiosis, 198000), 'Tier C');
});

test('UniMatch Step 1 qualifications, Step 2 stream-to-program guardrails, and Step 4 rich course matching across 25-60+ universities', async () => {
  const {
    UNIMATCH_QUALIFICATION_OPTIONS,
    getEligibleProgramsForQualification,
    rankUniversitiesForUniMatch
  } = await import('./matching.ts');
  const { INITIAL_UNIVERSITIES } = await import('../data/mockData.ts');

  // Task 1: All 9 qualification options exist including NEB +2 Education
  assert.equal(UNIMATCH_QUALIFICATION_OPTIONS.length, 9);
  assert.ok(
    UNIMATCH_QUALIFICATION_OPTIONS.includes(
      'NEB +2 Education (Teaching / Pedagogy / Humanities Stream)'
    ),
    'Must include NEB +2 Education option in Step 1'
  );

  // Task 2.1: Class 10 / SEE shows ONLY the 8 Diploma & Certificate programs (hides B.Tech, BBA, MBBS, MBA)
  const class10Programs = getEligibleProgramsForQualification(
    'Class 10 / SEE Completed (For 3-Yr Polytechnic Diploma & Paramedical)'
  );
  const class10Degrees = class10Programs.map((p) => p.degree);
  assert.deepEqual(class10Degrees, [
    'Diploma in Engineering',
    'Health Assistant (HA)',
    'Diploma in Pharmacy (D.Pharm)',
    'Diploma in Medical Lab Technology (DMLT)',
    'Diploma in Staff Nursing (GNM / ANM)',
    'Diploma in Hotel Management',
    'Diploma in Computer Application & IT',
    'Diploma in Agriculture & Veterinary Science'
  ]);
  assert.ok(!class10Degrees.includes('B.Tech / B.E.'));
  assert.ok(!class10Degrees.includes('BBA'));
  assert.ok(!class10Degrees.includes('MBBS / BDS'));
  assert.ok(!class10Degrees.includes('MBA / PGDM'));

  // Task 2.2: NEB +2 Education shows ONLY Education, Arts & Management accessible degrees
  const educationPrograms = getEligibleProgramsForQualification(
    'NEB +2 Education (Teaching / Pedagogy / Humanities Stream)'
  );
  const educationDegrees = educationPrograms.map((p) => p.degree);
  assert.deepEqual(educationDegrees, [
    'B.Ed',
    'BA (Hons)',
    'BBA',
    'BCA',
    'BHMCT (Hotel Mgmt)',
    'B.Des / BJMC',
    'BA LLB / BBA LLB'
  ]);
  assert.ok(!educationDegrees.includes('B.Tech / B.E.'));
  assert.ok(!educationDegrees.includes('MBBS / BDS'));
  assert.ok(!educationDegrees.includes('B.Pharm / Pharm.D'));
  assert.ok(!educationDegrees.includes('MBA / PGDM'));

  // Task 2.6 & 2.7: Diploma Lateral Entry & Bachelor's Completed (Master's only)
  const lateralPrograms = getEligibleProgramsForQualification(
    '3-Year Diploma (CTEVT / Polytechnic) — For B.Tech / B.Pharm 2nd Year Lateral Entry'
  ).map((p) => p.degree);
  assert.deepEqual(lateralPrograms, [
    'B.Tech Lateral Entry',
    'B.Pharm Lateral Entry',
    'BCA',
    'B.Sc (IT / Tech)'
  ]);

  const mastersPrograms = getEligibleProgramsForQualification(
    "Bachelor's Degree Completed (For Master's: MBA / MCA / M.Tech / M.Sc / M.Ed)"
  ).map((p) => p.degree);
  assert.deepEqual(mastersPrograms, [
    'MBA / PGDM',
    'MCA',
    'M.Tech / M.E.',
    'M.Sc',
    'M.Pharm',
    'M.Ed',
    'LLM'
  ]);

  // Task 4: Every selectable program across all qualifications yields 15-60+ matching universities
  const sampleTestProfiles: Array<{ qual: string; deg: string; stream: string; budget: number }> = [
    {
      qual: 'Class 10 / SEE Completed (For 3-Yr Polytechnic Diploma & Paramedical)',
      deg: 'Diploma in Engineering',
      stream: 'Engineering & Tech',
      budget: 80000
    },
    {
      qual: 'Class 10 / SEE Completed (For 3-Yr Polytechnic Diploma & Paramedical)',
      deg: 'Health Assistant (HA)',
      stream: 'Medical & Allied',
      budget: 80000
    },
    {
      qual: 'NEB +2 Education (Teaching / Pedagogy / Humanities Stream)',
      deg: 'B.Ed',
      stream: 'Education & Teaching',
      budget: 150000
    },
    {
      qual: 'NEB +2 Science (Physics, Chemistry, Maths)',
      deg: 'B.Tech / B.E.',
      stream: 'Engineering & Tech',
      budget: 150000
    },
    {
      qual: "Bachelor's Degree Completed (For Master's: MBA / MCA / M.Tech / M.Sc / M.Ed)",
      deg: 'MBA / PGDM',
      stream: 'Management',
      budget: 180000
    }
  ];

  for (const item of sampleTestProfiles) {
    const { primaryMatches } = rankUniversitiesForUniMatch(
      {
        currentQualification: item.qual,
        percentage: 75,
        preferredDegree: item.deg,
        preferredStream: item.stream as any,
        annualTuitionBudgetINR: item.budget,
        preferredStates: ['Any State in India'],
        requiresHostel: true,
        scholarshipPriority: 'High'
      },
      INITIAL_UNIVERSITIES
    );
    assert.ok(
      primaryMatches.length >= 15,
      `Expected at least 15 matching universities for ${item.deg} at ₹${item.budget}/yr, got ${primaryMatches.length}`
    );
  }
});

test('Global NIRF Ranking Sort (1 to 200) sorts all universities ascending 1..200 and pushes >200, null, N/A, and unranked to the bottom', async () => {
  const {
    parseNumericNirfRank,
    sortUniversitiesByNirfRanking,
    getFeaturedTopUniversities,
    sortUniversitiesGlobal,
    getSortableUniversityFeeINR
  } = await import('./matching.ts');
  const { mergeFeaturedWithSupabaseUniversities } = await import('./platformEnhancements.ts');
  const { INITIAL_UNIVERSITIES } = await import('../data/mockData.ts');

  // Verify parseNumericNirfRank edge cases
  assert.equal(parseNumericNirfRank(1), 1);
  assert.equal(parseNumericNirfRank(200), 200);
  assert.equal(parseNumericNirfRank(201), null);
  assert.equal(parseNumericNirfRank(350), null);
  assert.equal(parseNumericNirfRank(null), null);
  assert.equal(parseNumericNirfRank(undefined), null);
  assert.equal(parseNumericNirfRank('N/A'), null);
  assert.equal(parseNumericNirfRank('Unranked'), null);
  assert.equal(parseNumericNirfRank('201-250'), null);
  assert.equal(parseNumericNirfRank('#18'), 18);

  // Merge initial static universities with sample Supabase rows (including NIRF Top 200, >200, N/A, and unranked)
  const fullCatalog = mergeFeaturedWithSupabaseUniversities(INITIAL_UNIVERSITIES, [
    {
      id: 'supa-anna-uni',
      name: 'Anna University',
      location: 'Chennai, Tamil Nadu',
      ranking: null // Hydrates as 'UGC & AIU Approved', resolved to NIRF #13 via known Top 200 map
    },
    {
      id: 'supa-rank-200',
      name: 'Sample NIRF 200 University',
      location: 'Pune, Maharashtra',
      ranking: '200'
    },
    {
      id: 'supa-rank-245',
      name: 'Beyond 200 University',
      location: 'Jaipur, Rajasthan',
      ranking: '245'
    },
    {
      id: 'supa-unranked-na',
      name: 'Unranked N/A College',
      location: 'Bhopal, Madhya Pradesh',
      ranking: 'N/A'
    }
  ]);

  const sortedByNirf = sortUniversitiesByNirfRanking(fullCatalog);

  // 1. First university must be Rank #1 (IISc Bangalore)
  assert.equal(parseNumericNirfRank(sortedByNirf[0]), 1);
  assert.equal(sortedByNirf[0].id, 'uni-iisc-bangalore');

  // 2. Verify all Top 1..200 ranked universities come strictly before any >200 or unranked university, in non-decreasing 1..200 order
  let seenUnrankedOrBeyond200 = false;
  let prevRank = 0;
  for (const uni of sortedByNirf) {
    const r = parseNumericNirfRank(uni);
    if (r !== null) {
      assert.equal(
        seenUnrankedOrBeyond200,
        false,
        `Top-200 ranked university ${uni.name} (#${r}) appeared after an unranked/>200 university`
      );
      assert.ok(r >= 1 && r <= 200, `Expected rank in 1..200, got ${r}`);
      assert.ok(r >= prevRank, `Expected ascending NIRF order, but #${r} appeared after #${prevRank}`);
      prevRank = r;
    } else {
      seenUnrankedOrBeyond200 = true;
    }
  }

  // 3. Featured Universities Filter (Top 10 and Top 20)
  const featuredTop10 = getFeaturedTopUniversities(fullCatalog, 'top10');
  assert.equal(featuredTop10.length, 10);
  featuredTop10.forEach((u, idx) => {
    const r = parseNumericNirfRank(u);
    assert.ok(r !== null && r <= 200);
    if (idx > 0) {
      assert.ok(r! >= parseNumericNirfRank(featuredTop10[idx - 1])!);
    }
  });

  const featuredTop20 = getFeaturedTopUniversities(fullCatalog, 'top20');
  assert.equal(featuredTop20.length, 20);
  const featuredResetAll = getFeaturedTopUniversities(fullCatalog, 'all');
  assert.equal(featuredResetAll.length, fullCatalog.length);

  // 4. Verify all 4 Sort Dropdown Options across the full catalog
  const feeLowToHigh = sortUniversitiesGlobal(fullCatalog, 'fee-asc');
  for (let i = 1; i < feeLowToHigh.length; i++) {
    assert.ok(
      getSortableUniversityFeeINR(feeLowToHigh[i]) >= getSortableUniversityFeeINR(feeLowToHigh[i - 1]),
      'Expected fee-asc to sort universities from lowest to highest annual fee'
    );
  }

  const feeHighToLow = sortUniversitiesGlobal(fullCatalog, 'fee-desc');
  for (let i = 1; i < feeHighToLow.length; i++) {
    assert.ok(
      getSortableUniversityFeeINR(feeHighToLow[i]) <= getSortableUniversityFeeINR(feeHighToLow[i - 1]),
      'Expected fee-desc to sort universities from highest to lowest annual fee'
    );
  }

  const alphaAtoZ = sortUniversitiesGlobal(fullCatalog, 'name-asc');
  for (let i = 1; i < alphaAtoZ.length; i++) {
    assert.ok(
      alphaAtoZ[i - 1].name.trim().localeCompare(alphaAtoZ[i].name.trim(), undefined, { sensitivity: 'base' }) <= 0,
      `Expected alphabetical A-Z order, got "${alphaAtoZ[i - 1].name}" before "${alphaAtoZ[i].name}"`
    );
  }

  // 5. Verify Admin-Featured universities (isFeatured === true) ALWAYS pin to the very TOP of the directory
  const targetCandidate = fullCatalog.find(
    (u) => !u.isFeatured && parseNumericNirfRank(u) !== null && parseNumericNirfRank(u)! > 15
  )!;
  const customCatalog = fullCatalog.map((u) => {
    if (u.id === targetCandidate.id) {
      return {
        ...u,
        isFeatured: true,
        featuredPriority: 0,
        featuredAt: '2026-11-06T12:00:00.000Z'
      };
    }
    return u;
  });
  const sortedWithAdminFeatured = sortUniversitiesByNirfRanking(customCatalog);
  assert.equal(
    sortedWithAdminFeatured[0].id,
    targetCandidate.id,
    `Expected Admin-marked Featured university (${targetCandidate.name}) to pin to index 0 at the very top of the directory`
  );
  const onlyFeatured = getFeaturedTopUniversities(customCatalog, 'featured');
  assert.ok(onlyFeatured.length >= 3, 'Expected at least 3 Admin-featured universities');
  assert.ok(onlyFeatured.every((u) => Boolean(u.isFeatured)), 'Expected all items in featured mode to have isFeatured === true');
});

test('Smart Conditional Loader triggers UniKhojGlassLoader ONLY when network/database fetch exceeds 400ms', async () => {
  const {
    HEAVY_TASK_LOADER_THRESHOLD_MS,
    shouldShowHeavyTaskLoader,
    runWithDelayedLoader
  } = await import('./performanceOptimization.ts');

  assert.equal(HEAVY_TASK_LOADER_THRESHOLD_MS, 400);
  assert.equal(shouldShowHeavyTaskLoader(0, true), false);
  assert.equal(shouldShowHeavyTaskLoader(200, true), false);
  assert.equal(shouldShowHeavyTaskLoader(400, true), false);
  assert.equal(shouldShowHeavyTaskLoader(401, true), true);
  assert.equal(shouldShowHeavyTaskLoader(600, false), false);

  // Fast task (5ms <= 400ms) should NEVER trigger loader
  const fastEvents: boolean[] = [];
  const fastResult = await runWithDelayedLoader(
    async () => {
      await new Promise((r) => setTimeout(r, 5));
      return 'fast-ok';
    },
    (visible) => fastEvents.push(visible),
    40
  );
  assert.equal(fastResult, 'fast-ok');
  assert.deepEqual(fastEvents, [], 'Fast task under threshold must never trigger the heavy loader');

  // Heavy task (60ms > 30ms test threshold) SHOULD trigger true then false
  const heavyEvents: boolean[] = [];
  const heavyResult = await runWithDelayedLoader(
    async () => {
      await new Promise((r) => setTimeout(r, 60));
      return 'heavy-ok';
    },
    (visible) => heavyEvents.push(visible),
    25
  );
  assert.equal(heavyResult, 'heavy-ok');
  assert.deepEqual(heavyEvents, [true, false], 'Heavy task exceeding threshold must trigger loader then hide on completion');
});

test('Strict Qualification-to-Program Filtering ensures Class 10/SEE only shows Diploma/Paramedical programs and NEB +2 Science (PCB) includes all PCM + Medical/Allied programs without duplicates', async () => {
  const {
    UNIMATCH_QUALIFICATION_OPTIONS,
    getEligibleProgramsForQualification
  } = await import('./matching.ts');
  const { getNepalCouncilGuardrail } = await import('./nepaliKnowledgeBase.ts');

  const pcbRestrictedDegrees = ['MBBS / BDS', 'B.Sc Nursing', 'B.Pharm / Pharm.D'];
  const pcbQualification = 'NEB +2 Science (Physics, Chemistry, Biology)';
  const pcmQualification = 'NEB +2 Science (Physics, Chemistry, Maths)';

  const pcmPrograms = getEligibleProgramsForQualification(pcmQualification);
  const pcmDegrees = pcmPrograms.map((p) => p.degree);
  const pcbPrograms = getEligibleProgramsForQualification(pcbQualification);
  const pcbDegrees = pcbPrograms.map((p) => p.degree);

  // Verify zero duplicate degree entries in PCB program list
  assert.equal(
    new Set(pcbDegrees).size,
    pcbDegrees.length,
    `Expected zero duplicate programs in PCB list, got [${pcbDegrees.join(', ')}]`
  );

  // Verify PCB includes ALL PCM programs (B.Tech / B.E., B.Arch, BCA, B.Sc (Hons), BBA, B.Com (Hons), BA LLB / BBA LLB, BHMCT, B.Des / BJMC)
  for (const pcmDeg of pcmDegrees) {
    assert.ok(
      pcbDegrees.includes(pcmDeg),
      `Expected "${pcbQualification}" to include PCM program "${pcmDeg}", got [${pcbDegrees.join(', ')}]`
    );
  }

  // Verify PCB also includes all Medical & Allied programs
  for (const medDeg of pcbRestrictedDegrees) {
    assert.ok(
      pcbDegrees.includes(medDeg),
      `Expected "${pcbQualification}" to include Medical/Allied program "${medDeg}"`
    );
  }

  // Verify dynamic Nepal Council Guardrails for PCB & PCM programs
  assert.equal(getNepalCouncilGuardrail('MBBS / BDS').id, 'medical');
  assert.equal(getNepalCouncilGuardrail('B.Pharm / Pharm.D').id, 'pharmacy');
  assert.equal(getNepalCouncilGuardrail('B.Sc Nursing').id, 'nursing_paramedical');
  assert.equal(getNepalCouncilGuardrail('B.Tech / B.E.').id, 'engineering');
  assert.equal(getNepalCouncilGuardrail('B.Arch').id, 'engineering');
  assert.equal(getNepalCouncilGuardrail('BCA').id, 'management_it');
  assert.equal(getNepalCouncilGuardrail('BBA').id, 'management_it');

  for (const qual of UNIMATCH_QUALIFICATION_OPTIONS) {
    const programs = getEligibleProgramsForQualification(qual);
    const degrees = programs.map((p) => p.degree);

    if (qual !== pcbQualification) {
      for (const deg of pcbRestrictedDegrees) {
        assert.ok(
          !degrees.includes(deg),
          `Expected "${qual}" NOT to include PCB-only degree "${deg}", but found in [${degrees.join(', ')}]`
        );
      }
    }

    if (qual.includes('Class 10') || qual.includes('SEE')) {
      assert.ok(
        degrees.every((d) => d.includes('Diploma') || d.includes('Health Assistant')),
        `Expected Class 10 / SEE qualification to ONLY return Diploma & Paramedical programs, got [${degrees.join(', ')}]`
      );
    } else {
      assert.ok(
        !degrees.includes('Diploma in Engineering') &&
          !degrees.includes('Health Assistant (HA)') &&
          !degrees.includes('Diploma in Pharmacy (D.Pharm)'),
        `Expected non-10th qualification "${qual}" NOT to include 10th-base diploma programs`
      );
    }
  }
});
