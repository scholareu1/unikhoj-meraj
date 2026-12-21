import test from 'node:test';
import assert from 'node:assert/strict';
import {
  convertNebGpaToIndianEligibility,
  getNepalCouncilGuardrail,
  MANDATORY_NOC_WARNING,
  SCHOLARSHIP_MASTER_DATA,
  formatDualINR_NPR,
  SAFE_FEE_PAYMENT_GUIDE,
  BIRGUNJ_RAXAUL_TRANSIT_GUIDE,
  getRaxaulTransitRouteForUniversity,
  detectStudentLanguage,
  buildBirgunjCounselingWhatsAppUrl,
  generateDeterministicCounselorResponse
} from './nepaliKnowledgeBase.ts';

test('Module 1: NEB (+2) GPA to Indian Percentage & Eligibility Conversion Engine covers all 5 tiers accurately', () => {
  // Tier 1: A+ (3.61 - 4.00)
  const tierAPlus = convertNebGpaToIndianEligibility(3.85);
  assert.equal(tierAPlus.grade, 'A+');
  assert.equal(tierAPlus.indianPercentageRange, '90%+');
  assert.ok(tierAPlus.scholarshipEligibility.includes('50% to 100% Merit/SAARC Tuition Waiver'));
  assert.ok(tierAPlus.recommendedCampuses.includes('VIT'));
  assert.ok(tierAPlus.recommendedCampuses.includes('SRM'));
  assert.ok(tierAPlus.recommendedCampuses.includes('Manipal'));
  assert.ok(tierAPlus.recommendedCampuses.includes('LPU'));
  assert.ok(tierAPlus.recommendedCampuses.includes('Sharda'));
  assert.ok(tierAPlus.recommendedCampuses.includes('Chandigarh University'));

  // Tier 2: A (3.21 - 3.60)
  const tierA = convertNebGpaToIndianEligibility(3.45);
  assert.equal(tierA.grade, 'A');
  assert.equal(tierA.indianPercentageRange, '80% - 89%');
  assert.ok(tierA.scholarshipEligibility.includes('35% to 50% SAARC Scholarship'));

  // Tier 3: B+ (2.81 - 3.20)
  const tierBPlus = convertNebGpaToIndianEligibility('B+');
  assert.equal(tierBPlus.grade, 'B+');
  assert.equal(tierBPlus.indianPercentageRange, '70% - 79%');
  assert.ok(tierBPlus.scholarshipEligibility.includes('25% to 35% SAARC Scholarship'));

  // Tier 4: B (2.41 - 2.80)
  const tierB = convertNebGpaToIndianEligibility(2.60);
  assert.equal(tierB.grade, 'B');
  assert.equal(tierB.indianPercentageRange, '60% - 69%');
  assert.ok(tierB.counselorAdvice.includes('B.Tech, B.Pharm, BBA, BCA, Nursing'));

  // Tier 5: C+ / C (1.61 - 2.40)
  const tierC = convertNebGpaToIndianEligibility(2.10);
  assert.equal(tierC.grade, 'C+ / C');
  assert.equal(tierC.indianPercentageRange, '40% - 59%');
  assert.ok(tierC.counselorAdvice.includes('BCA, BBA, Hotel Management, Polytechnic Diploma, or lateral entry'));
});

test('Module 2: Nepal Council Recognition & Equivalence Guardrail enforces NEC, NMC, NPC, NNC/NHPC and NOC', () => {
  const eng = getNepalCouncilGuardrail('B.Tech Computer Science');
  assert.ok(eng.guardrailWarning.includes('AICTE approved & NBA/NAAC accredited'));
  assert.ok(eng.guardrailWarning.includes('NEC (Nepal Engineering Council)'));
  assert.ok(eng.guardrailWarning.includes('TU (Tribhuvan University)'));

  const med = getNepalCouncilGuardrail('MBBS / BDS');
  assert.ok(med.guardrailWarning.includes('MEC (Medical Education Commission Nepal)'));
  assert.ok(med.guardrailWarning.includes('NEET-UG'));
  assert.ok(med.guardrailWarning.includes('NMC (Nepal Medical Council)'));

  const pharm = getNepalCouncilGuardrail('B.Pharm');
  assert.ok(pharm.guardrailWarning.includes('PCI (Pharmacy Council of India)'));
  assert.ok(pharm.guardrailWarning.includes('NPC (Nepal Pharmacy Council)'));

  const nurs = getNepalCouncilGuardrail('B.Sc Nursing / BPT');
  assert.ok(nurs.guardrailWarning.includes('INC / State Council'));
  assert.ok(nurs.guardrailWarning.includes('NNC (Nepal Nursing Council)'));
  assert.ok(nurs.guardrailWarning.includes('NHPC (Nepal Health Professional Council)'));

  assert.ok(MANDATORY_NOC_WARNING.includes('noc.moest.gov.np'));
  assert.ok(MANDATORY_NOC_WARNING.includes('Sanothimi, Bhaktapur'));
});

test('Module 3: Scholarship & Embassy Grant Master Data contains COMPEX, ICCR, and Direct SAARC Waivers', () => {
  const compex = SCHOLARSHIP_MASTER_DATA.find(s => s.id === 'compex-embassy');
  assert.ok(compex);
  assert.ok(compex.eligibilityRequirements.includes('min 60% aggregate & min 50% in English'));

  const iccr = SCHOLARSHIP_MASTER_DATA.find(s => s.id === 'iccr-a2a');
  assert.ok(iccr);
  assert.ok(iccr.coverageAndStipend.includes('₹18,000 - ₹25,000/month'));
  assert.ok(iccr.portalOrDesk.includes('a2ascholarships.iccr.gov.in'));

  const saarc = SCHOLARSHIP_MASTER_DATA.find(s => s.id === 'saarc-direct-merit');
  assert.ok(saarc);
  assert.ok(saarc.eligibilityRequirements.includes('+977 9805007407'));
});

test('Module 4: Strict INR (₹) Currency & Safe Parent Bank Wire Guide', () => {
  const inrSummary = formatDualINR_NPR(100000);
  assert.equal(inrSummary.inrAmount, 100000);
  assert.equal(inrSummary.inrFormatted, '₹1,00,000');
  assert.equal(inrSummary.combinedBadge, '₹1,00,000');

  assert.ok(SAFE_FEE_PAYMENT_GUIDE.approvedBanksNepal.includes('Nepal SBI Bank'));
  assert.ok(SAFE_FEE_PAYMENT_GUIDE.approvedBanksNepal.includes('Everest Bank'));
  assert.ok(SAFE_FEE_PAYMENT_GUIDE.approvedBanksNepal.includes('Nabil Bank'));
});

test('Module 5: Birgunj / Raxaul Border Transit & Train Route Guide', () => {
  assert.ok(BIRGUNJ_RAXAUL_TRANSIT_GUIDE.idRequirement.includes('Nepali Citizenship Certificate (Nagarikta)'));

  const delhiRoute = getRaxaulTransitRouteForUniversity('Sharda University Greater Noida');
  assert.ok(delhiRoute.routeAndTrains.includes('Satyagraha Express (15273)'));
  assert.ok(delhiRoute.routeAndTrains.includes('Sadbhavana Express (14007 / 14015)'));

  const punjabRoute = getRaxaulTransitRouteForUniversity('Chandigarh University LPU');
  assert.ok(punjabRoute.routeAndTrains.includes('Gorakhpur / Muzaffarpur'));

  const southRoute = getRaxaulTransitRouteForUniversity('VIT Vellore SRM Bangalore');
  assert.ok(southRoute.routeAndTrains.includes('Raxaul-Hyderabad Express'));
});

test('Module 6: Multilingual Sathi Persona & Instant Birgunj Head Office (+977 9805007407) WhatsApp Handoff', () => {
  assert.equal(detectStudentLanguage('Malai B.Tech padhna kati fee lagcha?'), 'nepali');
  assert.equal(detectStudentLanguage('B.Tech admission kaise milega aur kitna fee hai?'), 'hindi_hinglish');
  assert.equal(detectStudentLanguage('What is the GPA conversion for VIT?'), 'english');

  const handoffUrl = buildBirgunjCounselingWhatsAppUrl({
    studentName: 'Aarav',
    gpaOrMarks: 'A+ (3.80)',
    course: 'B.Tech CSE',
    matchedUniversities: ['VIT', 'SRM', 'Manipal']
  });
  assert.ok(handoffUrl.startsWith('https://wa.me/9779805007407?text='));
  assert.ok(decodeURIComponent(handoffUrl).includes('B.Tech CSE'));
  assert.ok(decodeURIComponent(handoffUrl).includes('VIT, SRM, Manipal'));

  const counselorAns = generateDeterministicCounselorResponse('I have 3.7 GPA in NEB +2 Science');
  assert.equal(counselorAns.matchedGpaTier.grade, 'A+');
  assert.ok(counselorAns.reply.includes('90%+'));
  assert.ok(counselorAns.whatsappHandoffUrl.startsWith('https://wa.me/9779805007407?text='));
});
