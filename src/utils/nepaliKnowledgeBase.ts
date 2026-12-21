/**
 * UniKhoj — Comprehensive Nepali-to-India Higher Education Knowledge Base
 * Senior Education Counselor Engine — Birgunj Head Office (+977 9805007407)
 */

export const BIRGUNJ_HEAD_OFFICE_PHONE = '+977 9805007407';
export const BIRGUNJ_HEAD_OFFICE_RAW = '9779805007407';

// ============================================================================
// MODULE 1: NEB (+2) GPA TO INDIAN PERCENTAGE & ELIGIBILITY CONVERSION ENGINE
// ============================================================================

export interface NebGpaConversionTier {
  grade: 'A+' | 'A' | 'B+' | 'B' | 'C+ / C';
  minGpa: number;
  maxGpa: number;
  indianPercentageRange: string;
  estimatedMidpointPercentage: number;
  scholarshipEligibility: string;
  scholarshipPercentRange: [number, number];
  eligibleProgramsSummary: string;
  recommendedCampuses: string[];
  counselorAdvice: string;
}

export const NEB_GPA_CONVERSION_TABLE: NebGpaConversionTier[] = [
  {
    grade: 'A+',
    minGpa: 3.61,
    maxGpa: 4.00,
    indianPercentageRange: '90%+',
    estimatedMidpointPercentage: 93,
    scholarshipEligibility: '50% to 100% Merit/SAARC Tuition Waiver + Top Tier Campuses',
    scholarshipPercentRange: [50, 100],
    eligibleProgramsSummary: 'All Premier B.Tech CSE/AI, MBBS/BDS (with NEET/MEC), B.Pharm, BBA, BCA, B.Sc Nursing & COMPEX/ICCR Full Grants',
    recommendedCampuses: ['VIT', 'SRM', 'Manipal', 'LPU', 'Sharda', 'Chandigarh University'],
    counselorAdvice: 'Eligible for 50% to 100% Merit/SAARC Tuition Waiver + Top Tier Campuses (VIT, SRM, Manipal, LPU, Sharda, Chandigarh University) as well as top priority in COMPEX & ICCR.'
  },
  {
    grade: 'A',
    minGpa: 3.21,
    maxGpa: 3.60,
    indianPercentageRange: '80% - 89%',
    estimatedMidpointPercentage: 84,
    scholarshipEligibility: '35% to 50% SAARC Scholarship',
    scholarshipPercentRange: [35, 50],
    eligibleProgramsSummary: 'B.Tech CSE/AI/Civil, B.Pharm, B.Sc Agriculture, B.Sc Nursing, BBA, BCA & COMPEX/ICCR Merit Quota',
    recommendedCampuses: ['VIT', 'SRM', 'Manipal', 'LPU', 'Sharda', 'Chandigarh University'],
    counselorAdvice: 'Eligible for 35% to 50% SAARC Scholarship across NAAC A++ universities and strong cutoff standing for Embassy COMPEX & ICCR schemes.'
  },
  {
    grade: 'B+',
    minGpa: 2.81,
    maxGpa: 3.20,
    indianPercentageRange: '70% - 79%',
    estimatedMidpointPercentage: 75,
    scholarshipEligibility: '25% to 35% SAARC Scholarship',
    scholarshipPercentRange: [25, 35],
    eligibleProgramsSummary: 'B.Tech (All Branches), B.Pharm, B.Sc Nursing, BBA, BCA, B.Sc Biotech & COMPEX (above 60% PCM/PCB)',
    recommendedCampuses: ['Chandigarh University', 'LPU', 'Sharda', 'SRM', 'VIT', 'Manipal'],
    counselorAdvice: 'Eligible for 25% to 35% SAARC Scholarship with direct admission in AICTE/UGC approved programs and COMPEX exam eligibility.'
  },
  {
    grade: 'B',
    minGpa: 2.41,
    maxGpa: 2.80,
    indianPercentageRange: '60% - 69%',
    estimatedMidpointPercentage: 65,
    scholarshipEligibility: 'Standard SAARC Fee Concession (20% - 25%)',
    scholarshipPercentRange: [20, 25],
    eligibleProgramsSummary: 'Eligible for B.Tech, B.Pharm, BBA, BCA, Nursing with standard SAARC fee concession',
    recommendedCampuses: ['Sharda', 'Chandigarh University', 'LPU', 'Parul University', 'Galgotias University'],
    counselorAdvice: 'Eligible for B.Tech, B.Pharm, BBA, BCA, Nursing with standard SAARC fee concession (meets the 60% first-division benchmark).'
  },
  {
    grade: 'C+ / C',
    minGpa: 1.61,
    maxGpa: 2.40,
    indianPercentageRange: '40% - 59%',
    estimatedMidpointPercentage: 52,
    scholarshipEligibility: 'SAARC Regional Baseline Concession (15% - 20%)',
    scholarshipPercentRange: [15, 20],
    eligibleProgramsSummary: 'BCA, BBA, Hotel Management, Polytechnic Diploma, or lateral entry pathways where minimum eligibility is 45%-50%',
    recommendedCampuses: ['Parul University', 'Chandigarh University', 'LPU', 'Sharda'],
    counselorAdvice: 'Guide towards BCA, BBA, Hotel Management, Polytechnic Diploma, or lateral entry pathways where minimum eligibility is 45%-50%.'
  }
];

export function convertNebGpaToIndianEligibility(input: string | number): NebGpaConversionTier {
  if (typeof input === 'string') {
    const clean = input.trim().toUpperCase();
    if (clean === 'A+') return NEB_GPA_CONVERSION_TABLE[0];
    if (clean === 'A') return NEB_GPA_CONVERSION_TABLE[1];
    if (clean === 'B+') return NEB_GPA_CONVERSION_TABLE[2];
    if (clean === 'B') return NEB_GPA_CONVERSION_TABLE[3];
    if (clean === 'C+' || clean === 'C' || clean === 'C+ / C') return NEB_GPA_CONVERSION_TABLE[4];
  }

  const num = typeof input === 'number' ? input : parseFloat(String(input).replace(/[^0-9.]/g, ''));
  if (isNaN(num)) {
    return NEB_GPA_CONVERSION_TABLE[2]; // Default B+
  }

  // If user passed percentage (e.g. 85) instead of GPA (<= 4.0)
  if (num > 4.0) {
    if (num >= 90) return NEB_GPA_CONVERSION_TABLE[0];
    if (num >= 80) return NEB_GPA_CONVERSION_TABLE[1];
    if (num >= 70) return NEB_GPA_CONVERSION_TABLE[2];
    if (num >= 60) return NEB_GPA_CONVERSION_TABLE[3];
    return NEB_GPA_CONVERSION_TABLE[4];
  }

  if (num >= 3.61) return NEB_GPA_CONVERSION_TABLE[0];
  if (num >= 3.21) return NEB_GPA_CONVERSION_TABLE[1];
  if (num >= 2.81) return NEB_GPA_CONVERSION_TABLE[2];
  if (num >= 2.41) return NEB_GPA_CONVERSION_TABLE[3];
  return NEB_GPA_CONVERSION_TABLE[4];
}

// ============================================================================
// MODULE 2: NEPAL COUNCIL RECOGNITION & EQUIVALENCE GUARDRAIL
// ============================================================================

export interface NepalCouncilRule {
  id: 'engineering' | 'medical' | 'pharmacy' | 'nursing_paramedical' | 'management_it';
  streamTitle: string;
  coursesCovered: string[];
  indianApprovalRequired: string;
  nepalCouncilName: string;
  nepalCouncilShort: string;
  equivalenceBody: string;
  guardrailWarning: string;
  nocRequirement: string;
}

export const MANDATORY_NOC_WARNING =
  'Mandatory Step: Apply for online NOC (No Objection Certificate) at noc.moest.gov.np (Ministry of Education, Science & Technology, Sanothimi, Bhaktapur) BEFORE paying full tuition fees.';

export const NEPAL_COUNCIL_GUARDRAILS: Record<NepalCouncilRule['id'], NepalCouncilRule> = {
  engineering: {
    id: 'engineering',
    streamTitle: 'Engineering (B.Tech / B.E. / M.Tech)',
    coursesCovered: ['B.Tech', 'B.E.', 'B.Tech CSE', 'B.Tech AI', 'B.Tech Civil', 'B.Tech Mechanical', 'M.Tech'],
    indianApprovalRequired: 'Must be AICTE approved & NBA/NAAC accredited (UGC recognized regular 4-year degree)',
    nepalCouncilName: 'Nepal Engineering Council (NEC)',
    nepalCouncilShort: 'NEC & TU CDC',
    equivalenceBody: 'Tribhuvan University (TU) Curriculum Development Centre',
    guardrailWarning:
      'Engineering (B.Tech / B.E.): Must be AICTE approved & NBA/NAAC accredited to get NEC (Nepal Engineering Council) license exam eligibility and TU (Tribhuvan University) equivalence.',
    nocRequirement: MANDATORY_NOC_WARNING
  },
  medical: {
    id: 'medical',
    streamTitle: 'Medical & Dental (MBBS / BDS)',
    coursesCovered: ['MBBS', 'BDS', 'MD', 'MS'],
    indianApprovalRequired: 'Must be NMC India (formerly MCI) / DCI approved medical college',
    nepalCouncilName: 'Medical Education Commission (MEC) & Nepal Medical Council (NMC)',
    nepalCouncilShort: 'MEC / NEET-UG & NMC',
    equivalenceBody: 'Nepal Medical Council (NMC) & MEC Nepal',
    guardrailWarning:
      'Medical (MBBS / BDS): Must clear MEC (Medical Education Commission Nepal) entrance OR NEET-UG and meet NMC (Nepal Medical Council) guidelines before enrollment.',
    nocRequirement: MANDATORY_NOC_WARNING
  },
  pharmacy: {
    id: 'pharmacy',
    streamTitle: 'Pharmacy (B.Pharm / Pharm.D / M.Pharm)',
    coursesCovered: ['B.Pharm', 'Pharm.D', 'M.Pharm', 'D.Pharm'],
    indianApprovalRequired: 'Must be PCI (Pharmacy Council of India) approved (not just AICTE)',
    nepalCouncilName: 'Nepal Pharmacy Council (NPC)',
    nepalCouncilShort: 'PCI & NPC',
    equivalenceBody: 'Nepal Pharmacy Council (NPC) & TU CDC',
    guardrailWarning:
      'Pharmacy (B.Pharm / Pharm.D): Must be PCI (Pharmacy Council of India) approved (not just AICTE) to register with NPC (Nepal Pharmacy Council) and sit for the NPC licensure exam.',
    nocRequirement: MANDATORY_NOC_WARNING
  },
  nursing_paramedical: {
    id: 'nursing_paramedical',
    streamTitle: 'Nursing & Paramedical (B.Sc Nursing, BPT, BMIT, BMLT)',
    coursesCovered: ['B.Sc Nursing', 'BPT', 'BMIT', 'BMLT', 'B.Optom', 'B.Sc MLT', 'B.Sc Radiology'],
    indianApprovalRequired: 'Must be INC (Indian Nursing Council) / State Nursing or Paramedical Council approved',
    nepalCouncilName: 'Nepal Nursing Council (NNC) / Nepal Health Professional Council (NHPC)',
    nepalCouncilShort: 'INC & NNC / NHPC',
    equivalenceBody: 'Nepal Nursing Council (NNC) / NHPC & TU CDC',
    guardrailWarning:
      'Nursing & Paramedical (B.Sc Nursing, BPT, BMIT, BMLT): Must be INC / State Council approved to register with NNC (Nepal Nursing Council) or NHPC (Nepal Health Professional Council).',
    nocRequirement: MANDATORY_NOC_WARNING
  },
  management_it: {
    id: 'management_it',
    streamTitle: 'Management, IT, Commerce & Law (BBA, BCA, MBA, MCA, BA LLB)',
    coursesCovered: ['BBA', 'BCA', 'B.Com', 'MBA', 'MCA', 'BHM', 'BA LLB'],
    indianApprovalRequired: 'Must be UGC India recognized & NAAC accredited (BCI approved for Law)',
    nepalCouncilName: 'Tribhuvan University (TU CDC) / Nepal Bar Council (for Law)',
    nepalCouncilShort: 'UGC & TU CDC',
    equivalenceBody: 'Tribhuvan University (TU) Curriculum Development Centre, Kirtipur',
    guardrailWarning:
      'Management & IT (BBA / BCA / MBA / MCA): University must be UGC India recognized & NAAC accredited for smooth TU (Tribhuvan University) degree equivalence.',
    nocRequirement: MANDATORY_NOC_WARNING
  }
};

export function getNepalCouncilGuardrail(courseOrQuery: string): NepalCouncilRule {
  const q = (courseOrQuery || '').toLowerCase();
  if (q.includes('pharm')) {
    return NEPAL_COUNCIL_GUARDRAILS.pharmacy;
  }
  if (
    q.includes('nurs') ||
    q.includes('bpt') ||
    q.includes('physiotherap') ||
    q.includes('bmit') ||
    q.includes('bmlt') ||
    q.includes('dmlt') ||
    q.includes('health assistant') ||
    q.includes('paramedic') ||
    q.includes('nhpc') ||
    q.includes('nnc')
  ) {
    return NEPAL_COUNCIL_GUARDRAILS.nursing_paramedical;
  }
  if (q.includes('mbbs') || q.includes('bds') || q.includes('medical') || q.includes('neet') || q.includes('mec') || q.includes('nmc')) {
    return NEPAL_COUNCIL_GUARDRAILS.medical;
  }
  if (
    q.includes('b.tech') ||
    q.includes('b.e.') ||
    q.includes('m.tech') ||
    q.includes('b.arch') ||
    q.includes('diploma in engineering') ||
    q.includes('engineering')
  ) {
    return NEPAL_COUNCIL_GUARDRAILS.engineering;
  }
  if (
    q.includes('bba') ||
    q.includes('bca') ||
    q.includes('mba') ||
    q.includes('mca') ||
    q.includes('b.com') ||
    q.includes('hotel') ||
    q.includes('bhm') ||
    q.includes('llb') ||
    q.includes('b.sc') ||
    q.includes('m.sc') ||
    q.includes('b.des') ||
    q.includes('bjmc') ||
    q.includes('b.ed') ||
    q.includes('m.ed') ||
    q.includes('ba ')
  ) {
    return NEPAL_COUNCIL_GUARDRAILS.management_it;
  }
  return NEPAL_COUNCIL_GUARDRAILS.engineering;
}

// ============================================================================
// MODULE 3: COMPLETE SCHOLARSHIP & EMBASSY GRANT MASTER DATA
// ============================================================================

export interface ScholarshipMasterItem {
  id: string;
  name: string;
  authority: string;
  portalOrDesk: string;
  eligibleCourses: string[];
  excludedCourses?: string[];
  coverageAndStipend: string;
  eligibilityRequirements: string;
}

export const SCHOLARSHIP_MASTER_DATA: ScholarshipMasterItem[] = [
  {
    id: 'compex-embassy',
    name: 'COMPEX Scholarship Scheme',
    authority: 'Embassy of India, Kathmandu',
    portalOrDesk: 'https://www.indembkathmandu.gov.np',
    eligibleCourses: ['B.E. / B.Tech', 'B.Sc Agriculture', 'B.Pharm', 'B.Sc Food Tech', 'B.Sc Dairy Tech'],
    coverageAndStipend: '100% Tuition Fee Waiver + Hostel + Monthly Living Stipend',
    eligibilityRequirements: 'Requires +2 Science with Physics, Chemistry, Maths/Biology (min 60% aggregate & min 50% in English).'
  },
  {
    id: 'iccr-a2a',
    name: 'ICCR (Atal Bihari Vajpayee / Silver Jubilee Scheme)',
    authority: 'Indian Council for Cultural Relations (Govt. of India)',
    portalOrDesk: 'https://a2ascholarships.iccr.gov.in',
    eligibleCourses: ['BA', 'B.Sc', 'B.Com', 'BBA', 'BCA', 'M.Tech', 'MBA', 'PhD'],
    excludedCourses: ['MBBS', 'BDS', 'Nursing', 'Medical'],
    coverageAndStipend: '100% Tuition + Hostel + Monthly Stipend (₹18,000 - ₹25,000/month under revised norms)',
    eligibilityRequirements: 'Applied online via A2A Portal (a2ascholarships.iccr.gov.in). Excludes Medical/Nursing programs.'
  },
  {
    id: 'saarc-direct-merit',
    name: 'Direct University SAARC Quota & Merit Waivers',
    authority: 'Partner NAAC A++ Indian Universities via UniKhoj Birgunj Desk',
    portalOrDesk: 'UniKhoj Birgunj Head Office (+977 9805007407)',
    eligibleCourses: ['B.Tech', 'BCA', 'BBA', 'B.Pharm', 'B.Sc Nursing', 'MBA', 'MCA', 'M.Tech'],
    coverageAndStipend: 'Instant 20% to 50% tuition waiver on +2 NEB marks (up to 100% for A+ 3.61+ toppers)',
    eligibilityRequirements: 'Zero entrance exam required — direct seat & waiver verification through UniKhoj Birgunj Desk (+977 9805007407).'
  }
];

// ============================================================================
// MODULE 4: FEE PAYMENT & LIVING EXPENSE GUIDE (INR / ₹)
// ============================================================================

export function formatDualINR_NPR(amountINR: number): {
  inrAmount: number;
  inrFormatted: string;
  combinedBadge: string;
} {
  const safeINR = Math.max(0, Math.round(Number(amountINR) || 0));
  const inrFormatted = `₹${safeINR.toLocaleString('en-IN')}`;
  return {
    inrAmount: safeINR,
    inrFormatted,
    combinedBadge: inrFormatted
  };
}

export const SAFE_FEE_PAYMENT_GUIDE = {
  currencyStandard: 'All fees are quoted in Indian Rupees (INR / ₹)',
  approvedBanksNepal: ['Nepal SBI Bank', 'Everest Bank', 'Nabil Bank'],
  paymentMethod: 'Direct Bank-to-University Wire / SWIFT / RTGS',
  requiredBankDocuments: ['Official University Admission Offer Letter', 'Ministry of Education NOC (noc.moest.gov.np)', 'Student Citizenship & +2 Transcript'],
  parentAdvisory:
    'Always pay tuition directly from Nepal SBI Bank, Everest Bank, or Nabil Bank to the official University Registrar account via Wire/SWIFT/RTGS using your Offer Letter and NOC (Zero middleman commission).'
};

// ============================================================================
// MODULE 5: BIRGUNJ / RAXAUL BORDER TRANSIT & TRAVEL GUIDE
// ============================================================================

export interface RaxaulTrainRoute {
  regionId: 'delhi_ncr' | 'punjab_chandigarh' | 'south_india';
  regionTitle: string;
  targetUniversities: string[];
  routeAndTrains: string;
  travelTip: string;
}

export const BIRGUNJ_RAXAUL_TRANSIT_GUIDE = {
  borderCrossing: 'Birgunj (Nepal) ↔ Raxaul Junction (India) — 15 mins from UniKhoj Birgunj Head Office (+977 9805007407)',
  idRequirement:
    'No Passport or Visa required for Nepali citizens traveling by land/train to India — carry original Nepali Citizenship Certificate (Nagarikta) or Voter ID / Passport + University Admission Offer Letter.',
  routes: [
    {
      regionId: 'delhi_ncr',
      regionTitle: 'To Delhi / NCR (Sharda, Galgotias, Noida, Amity)',
      targetUniversities: ['Sharda University', 'Galgotias University', 'Amity University', 'Noida / Delhi NCR Campuses'],
      routeAndTrains: 'Satyagraha Express (15273) or Sadbhavana Express (14007 / 14015) directly from Raxaul Junction to Delhi.',
      travelTip: 'Board directly at Raxaul Junction (RXL) across Birgunj border; reaches Anand Vihar / Old Delhi overnight.'
    },
    {
      regionId: 'punjab_chandigarh',
      regionTitle: 'To Punjab / Chandigarh (LPU, CU, MMU)',
      targetUniversities: ['Chandigarh University (CU)', 'Lovely Professional University (LPU)', 'MMU Ambala'],
      routeAndTrains: 'Direct & connecting express trains via Gorakhpur / Muzaffarpur to Ambala Cantt, Chandigarh & Jalandhar.',
      travelTip: 'High Nepali student group travel from Birgunj/Raxaul & Gorakhpur every intake season.'
    },
    {
      regionId: 'south_india',
      regionTitle: 'To South India (VIT, SRM, Manipal, Bangalore)',
      targetUniversities: ['VIT Vellore', 'SRM Chennai', 'Manipal (MAHE)', 'Jain University Bangalore'],
      routeAndTrains: 'Raxaul-Hyderabad Express (17006) or fast transit via Patna / Darbhanga / Kolkata flights & superfast trains.',
      travelTip: 'Book 3AC/2AC train tickets or Patna/Kolkata connecting flights early with your University Offer Letter.'
    }
  ] as RaxaulTrainRoute[]
};

export function getRaxaulTransitRouteForUniversity(uniOrRegion: string): RaxaulTrainRoute {
  const q = (uniOrRegion || '').toLowerCase();
  if (q.includes('sharda') || q.includes('galgotia') || q.includes('noida') || q.includes('delhi') || q.includes('amity') || q.includes('ncr')) {
    return BIRGUNJ_RAXAUL_TRANSIT_GUIDE.routes[0];
  }
  if (q.includes('vit') || q.includes('srm') || q.includes('manipal') || q.includes('bangalore') || q.includes('chennai') || q.includes('vellore') || q.includes('karnataka') || q.includes('tamil') || q.includes('south')) {
    return BIRGUNJ_RAXAUL_TRANSIT_GUIDE.routes[2];
  }
  return BIRGUNJ_RAXAUL_TRANSIT_GUIDE.routes[1];
}

// ============================================================================
// MODULE 6: MULTILINGUAL "SATHI" PERSONA & INSTANT WHATSAPP HANDOFF
// ============================================================================

export type DetectedStudentLanguage = 'nepali' | 'hindi_hinglish' | 'english';

export function detectStudentLanguage(text: string): DetectedStudentLanguage {
  const t = (text || '').trim();
  const lower = t.toLowerCase();

  // Devanagari script check
  if (/[\u0900-\u097F]/.test(t)) {
    if (lower.includes('छ') || lower.includes('हुन्छ') || lower.includes('कति') || lower.includes('नेपाल') || lower.includes('पढ्न')) {
      return 'nepali';
    }
    return 'hindi_hinglish';
  }

  // Romanized Nepali keywords
  const nepaliTokens = ['kati', 'hunxa', 'huncha', 'padhna', 'laagcha', 'lagcha', 'malai', 'tapai', 'cha', 'chha', 'kasari', 'milcha', 'namaste sathi', 'hajur', 'scholarship ko'];
  if (nepaliTokens.some(tok => lower.includes(tok))) {
    return 'nepali';
  }

  // Romanized Hindi / Hinglish keywords
  const hindiTokens = ['कितना', 'कैसे', 'मुझे', 'चाहिए', 'kitna', 'kaise', 'chahiye', 'milega', 'batao', 'bataiye', 'bhai', 'sir ji', 'kya hai', 'mein admission', 'fees kitni'];
  if (hindiTokens.some(tok => lower.includes(tok))) {
    return 'hindi_hinglish';
  }

  return 'english';
}

export function buildBirgunjCounselingWhatsAppUrl(params: {
  studentName?: string;
  gpaOrMarks?: string;
  course?: string;
  matchedUniversities?: string[];
  summaryNote?: string;
}): string {
  const gpaText = params.gpaOrMarks || 'NEB +2';
  const courseText = params.course || 'Higher Education in India';
  const unisText =
    params.matchedUniversities && params.matchedUniversities.length > 0
      ? params.matchedUniversities.join(', ')
      : 'VIT, SRM, Manipal, LPU, Sharda, Chandigarh University';

  const lines = [
    `Namaste UniKhoj Birgunj Head Office (${BIRGUNJ_HEAD_OFFICE_PHONE}),`,
    `Please review my AI Counseling Plan:`,
    params.studentName ? `• Student: ${params.studentName}` : undefined,
    `• NEB (+2) GPA / Score: ${gpaText}`,
    `• Target Course: ${courseText}`,
    `• Matched Universities: ${unisText}`,
    params.summaryNote ? `• Counselor Note: ${params.summaryNote}` : undefined,
    `Please verify my SAARC scholarship waiver, Nepal Council (NEC/NMC/NPC/NNC) equivalence, and NOC steps.`
  ].filter(Boolean);

  return `https://wa.me/${BIRGUNJ_HEAD_OFFICE_RAW}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function formatBirgunjCounselingReportText(params: {
  studentName?: string;
  gpaOrMarks?: string;
  course?: string;
  matchedUniversities?: string[];
  summaryNote?: string;
}): string {
  const gpaText = params.gpaOrMarks || 'NEB +2';
  const courseText = params.course || 'Higher Education in India';
  const unisText =
    params.matchedUniversities && params.matchedUniversities.length > 0
      ? params.matchedUniversities.join(', ')
      : 'VIT, SRM, Manipal, LPU, Sharda, Chandigarh University';

  return [
    `Namaste UniKhoj Birgunj Head Office (${BIRGUNJ_HEAD_OFFICE_PHONE}),`,
    `Please review my AI Counseling Plan:`,
    params.studentName ? `• Student: ${params.studentName}` : undefined,
    `• NEB (+2) GPA / Score: ${gpaText}`,
    `• Target Course: ${courseText}`,
    `• Matched Universities: ${unisText}`,
    params.summaryNote ? `• Counselor Note: ${params.summaryNote}` : undefined,
    `Please verify my SAARC scholarship waiver, Nepal Council (NEC/NMC/NPC/NNC) equivalence, and NOC steps.`
  ]
    .filter(Boolean)
    .join('\n');
}

export const UNIKHOJ_COUNSELOR_CORE_INSTRUCTION =
  'You are the official UniKhoj AI Counselor helping Nepali students (+2 / NEB graduates) explore Indian universities, SAARC scholarships, NOC requirements, and expected fees in INR/NPR.';

export const UNIKHOJ_COUNSELOR_STRICT_OUTPUT_RULE =
  'STRICT OUTPUT RULE: Keep responses concise, scannable, and conversational (under 120 words per reply unless detailed comparison is requested). Use short bullet points and bold text. Never dump walls of raw text.';

export function countWords(text: string): number {
  const clean = (text || '').trim();
  if (!clean) return 0;
  return clean.split(/\s+/).filter(Boolean).length;
}

export function isDetailedComparisonQuery(query: string): boolean {
  const q = (query || '').toLowerCase();
  return (
    q.includes('detailed comparison') ||
    q.includes('compare in detail') ||
    q.includes('full comparison') ||
    (q.includes('compare') && q.includes('vs'))
  );
}

/**
 * Guarantees that counselor responses remain scannable, use bullet points/bold text,
 * and stay under 120 words unless a detailed comparison was explicitly requested.
 */
export function enforceConciseCounselorFormat(
  rawText: string,
  detailedComparisonRequested = false
): string {
  const cleaned = (rawText || '')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (!cleaned) return '';

  const maxWords = detailedComparisonRequested ? 240 : 118;
  const words = cleaned.split(/\s+/);
  if (words.length <= maxWords) {
    return cleaned;
  }

  // Keep complete lines/bullet points up to maxWords so we never cut mid-sentence with '...'
  const lines = cleaned.split('\n');
  const keptLines: string[] = [];
  let runningWords = 0;

  for (const line of lines) {
    const lineWords = countWords(line);
    if (runningWords + lineWords <= maxWords) {
      keptLines.push(line);
      runningWords += lineWords;
    } else {
      break;
    }
  }

  if (keptLines.length === 0) {
    return words.slice(0, maxWords).join(' ');
  }

  return keptLines.join('\n').trim();
}

/**
 * Generates the complete system instruction prompt for Gemini
 * embedding the official UniKhoj AI Counselor persona and strict conciseness rules.
 */
export function getSeniorCounselorSystemPrompt(): string {
  return `${UNIKHOJ_COUNSELOR_CORE_INSTRUCTION}

${UNIKHOJ_COUNSELOR_STRICT_OUTPUT_RULE}

VERIFIED UNIKHOJ KNOWLEDGE FOR NEPALI STUDENTS:
• **NEB (+2) GPA & SAARC Waivers:** **A+ (3.61–4.00)** = 50%–100% waiver; **A (3.21–3.60)** = 35%–50% waiver; **B+ (2.81–3.20)** = 25%–35% waiver; **B (2.41–2.80)** = 20%–25% waiver at top campuses (**VIT, SRM, Manipal, Chandigarh Univ, LPU, Sharda, DIT Dehradun, SR University**).
• **Embassy Scholarships:** **COMPEX** (Embassy of India, Kathmandu — 100% tuition for B.Tech/B.Pharm/Agri, min 60% PCM/PCB) & **ICCR A2A Portal** (100% tuition + hostel + stipend for BBA/BCA/B.Sc/Master's).
• **NOC & Council Equivalence:** Apply online for **MoEST NOC (noc.moest.gov.np)** before paying tuition. Check **AICTE/NEC** (Engineering), **PCI/NPC** (Pharmacy), **INC/NNC** (Nursing), and **TU CDC** equivalence. No visa needed for Nepali citizens (carry original **Nagarikta/Passport**).
• **Expected Fees (INR & NPR at 1 INR = 1.60 NPR):**
  - **Net Tuition (after SAARC waiver):** **₹95,000 – ₹1,80,000/yr** (**NPR 1.52L – 2.88L/yr**)
  - **Hostel + 3-Time Mess:** **₹75,000 – ₹1,05,000/yr** (**NPR 1.20L – 1.68L/yr**)
  - **Safe Payment:** Direct bank wire/SWIFT from **Nepal SBI, Everest, or Nabil Bank** with Offer Letter + NOC.
• **Helpline:** **UniKhoj Birgunj & Kathmandu Desk (+977 9805007407)** — 100% free counseling.`;
}

/**
 * Deterministic Senior Counselor Answer Generator
 * Produces concise (<120 words), scannable bulleted responses in English, Hindi/Hinglish, or Nepali
 */
export function generateDeterministicCounselorResponse(
  query: string,
  context?: { gpa?: string; course?: string; preferredUni?: string }
): {
  reply: string;
  matchedGpaTier: NebGpaConversionTier;
  councilGuardrail: NepalCouncilRule;
  transitRoute: RaxaulTrainRoute;
  whatsappHandoffUrl: string;
  quickOptions: string[];
  sourceLinks: { label: string; url: string }[];
} {
  const q = (query || '').toLowerCase();
  const detailed = isDetailedComparisonQuery(query);

  const gpaMatch = query.match(/\b([1-3]\.\d{1,2}|4\.00?|4)\b/) || query.match(/\b(a\+|b\+|c\+|grade\s*[abc])\b/i);
  const pctMatch = query.match(/\b([4-9]\d)\s*%/);
  const gpaInput = gpaMatch ? gpaMatch[1] : pctMatch ? Number(pctMatch[1]) : context?.gpa || '3.40';
  const matchedGpaTier = convertNebGpaToIndianEligibility(gpaInput);

  const councilGuardrail = getNepalCouncilGuardrail(query + ' ' + (context?.course || ''));
  const transitRoute = getRaxaulTransitRouteForUniversity(query + ' ' + (context?.preferredUni || ''));

  let replyBody = '';
  let sourceLinks: { label: string; url: string }[] = [
    { label: 'MoEST NOC Portal', url: 'https://noc.moest.gov.np' }
  ];

  if (
    q.includes('gpa') ||
    q.includes('neb') ||
    q.includes('grade') ||
    q.includes('percentage') ||
    q.includes('marks') ||
    q.includes('a+') ||
    q.includes('b+') ||
    Boolean(gpaMatch) ||
    Boolean(pctMatch)
  ) {
    replyBody = `Namaste Sathi! 👋 Here is your **NEB (+2) GPA & SAARC Scholarship** match:

• **Your Tier (${matchedGpaTier.grade} | ${matchedGpaTier.indianPercentageRange}):** Qualifies for **${matchedGpaTier.scholarshipEligibility}**.
• **Top Campuses:** **${matchedGpaTier.recommendedCampuses.slice(0, 5).join(', ')}**.
• **Expected Net Tuition:** **₹1,05,000 – ₹1,65,000/yr** (**NPR 1.68L – 2.64L/yr**) after waiver.
• **Mandatory Step:** Apply for **MoEST NOC (noc.moest.gov.np)** before fee payment.

Share your **target course** to check exact seat availability!`;
    sourceLinks = [
      { label: 'NEB Official Portal', url: 'https://neb.gov.np' },
      { label: 'MoEST NOC Portal', url: 'https://noc.moest.gov.np' }
    ];
  } else if (
    q.includes('noc') ||
    q.includes('council') ||
    q.includes('nec') ||
    q.includes('nmc') ||
    q.includes('npc') ||
    q.includes('nnc') ||
    q.includes('equivalence') ||
    q.includes('tu ') ||
    q.includes('tribhuvan')
  ) {
    replyBody = `Here are the **NOC & Nepal Council Equivalence** rules for Nepali students:

• **MoEST NOC:** Apply online at **noc.moest.gov.np** using your **Citizenship (Nagarikta)**, **+2 Transcript**, and **University Offer Letter**.
• **Council Approval:** ${councilGuardrail.guardrailWarning}
• **Visa-Free Entry:** No Indian visa needed under the **1950 Indo-Nepal Treaty**—carry original **Nagarikta** or **Passport**.`;
    sourceLinks = [
      { label: 'MoEST Online NOC', url: 'https://noc.moest.gov.np' },
      { label: 'TU Equivalence (CDC)', url: 'https://tucdc.edu.np' }
    ];
  } else if (
    q.includes('compex') ||
    q.includes('iccr') ||
    q.includes('scholarship') ||
    q.includes('saarc') ||
    q.includes('waiver')
  ) {
    replyBody = `Top **Scholarships for Nepali (+2 / NEB) Students** in India:

• **Direct SAARC Merit Waiver:** Instant **20% to 50% tuition waiver** on NEB GPA (no entrance exam via **UniKhoj Desk: +977 9805007407**).
• **COMPEX (Embassy of India, Kathmandu):** **100% tuition + stipend** for **B.Tech, B.Pharm & B.Sc Agri** (min 60% in +2 PCM/PCB).
• **ICCR Scheme (A2A Portal):** **100% tuition + hostel + ₹18k–₹25k/mo stipend** for **BBA, BCA, B.Sc & Master's**.`;
    sourceLinks = [
      { label: 'ICCR A2A Portal', url: 'https://a2ascholarships.iccr.gov.in' },
      { label: 'Embassy of India Kathmandu', url: 'https://www.indembkathmandu.gov.np' }
    ];
  } else if (
    q.includes('fee') ||
    q.includes('inr') ||
    q.includes('npr') ||
    q.includes('cost') ||
    q.includes('budget') ||
    q.includes('hostel')
  ) {
    replyBody = `Here is the **Expected Annual Fee Breakdown (INR & NPR)** for Nepali students:

• **Net Tuition (after SAARC Waiver):** **₹1,00,000 – ₹1,80,000/yr** (**NPR 1,60,000 – 2,88,000/yr**).
• **Hostel + 3-Time Mess:** **₹75,000 – ₹1,05,000/yr** (**NPR 1,20,000 – 1,68,000/yr**).
• **Est. 4-Year B.Tech Total:** **₹7.0L – ₹10.5L INR** (**NPR 11.2L – 16.8L**).
• **Safe Payment:** Pay directly via **Nepal SBI, Everest, or Nabil Bank** wire transfer with your **NOC & Offer Letter**.`;
    sourceLinks = [
      { label: 'MoEST NOC Portal', url: 'https://noc.moest.gov.np' }
    ];
  } else {
    replyBody = `Namaste! 👋 Here are top **UGC & AICTE-verified Indian Universities** for Nepali students:

• **Top Campuses:** **VIT Vellore, SRM, Manipal, Chandigarh Univ, LPU, Sharda, DIT Dehradun & SR University**.
• **SAARC Waiver:** **20%–50% tuition scholarship** based on your **NEB (+2) GPA**.
• **Expected Fees:** **₹1.0L–₹1.8L/yr** (**NPR 1.6L–2.88L/yr**) tuition + **₹80k/yr** (**NPR 1.28L/yr**) hostel/mess.
• **Next Step:** Tell me your **+2 GPA & target course** for a tailored shortlist!`;
  }

  const conciseReply = enforceConciseCounselorFormat(replyBody, detailed);

  const whatsappHandoffUrl = buildBirgunjCounselingWhatsAppUrl({
    gpaOrMarks: `${matchedGpaTier.grade} (${matchedGpaTier.indianPercentageRange})`,
    course: context?.course || councilGuardrail.streamTitle,
    matchedUniversities: matchedGpaTier.recommendedCampuses.slice(0, 4),
    summaryNote: query.slice(0, 120)
  });

  return {
    reply: conciseReply,
    matchedGpaTier,
    councilGuardrail,
    transitRoute,
    whatsappHandoffUrl,
    quickOptions: [
      'Top B.Tech Colleges',
      'SAARC Scholarships',
      'NOC Requirements',
      'Expected Fees in INR/NPR'
    ],
    sourceLinks
  };
}

