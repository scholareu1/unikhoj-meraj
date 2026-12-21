import test from 'node:test';
import assert from 'node:assert';
import {
  processStudentMessage,
  extractEntitiesFromText,
  inferDegreeLevel,
  searchKnowledgeBase,
  buildAdaptiveCounselorSystemInstruction,
  buildLiveCatalogGrounding,
  computeFeeBreakdownWithNpr,
  DEFAULT_COUNSELOR_GEMINI_MODEL,
  UNIKHOJ_INR_TO_NPR_RATE,
  type ConversationState
} from '../server/aiService.ts';
import { calculateSaarcFeeBreakdown } from './saarcFeeCalculator.ts';
import {
  UNIKHOJ_COUNSELOR_CORE_INSTRUCTION,
  UNIKHOJ_COUNSELOR_STRICT_OUTPUT_RULE,
  getSeniorCounselorSystemPrompt,
  enforceConciseCounselorFormat,
  countWords,
  isDetailedComparisonQuery,
  generateDeterministicCounselorResponse
} from './nepaliKnowledgeBase.ts';

process.env.NODE_ENV = 'test';

function createBlankState(sessionId = 'test-session'): ConversationState {
  return {
    sessionId,
    conversationStatus: 'active',
    missingFields: [],
    messagesCount: 0,
    history: []
  };
}

test('UniKhoj AI Counselor System Prompt includes exact required persona and <120 words rule', () => {
  const prompt = getSeniorCounselorSystemPrompt();
  assert.ok(
    prompt.includes(UNIKHOJ_COUNSELOR_CORE_INSTRUCTION),
    'System prompt must include exact UniKhoj AI Counselor instruction'
  );
  assert.ok(
    prompt.includes(UNIKHOJ_COUNSELOR_STRICT_OUTPUT_RULE),
    'System prompt must include strict <120 words output rule'
  );
  assert.ok(prompt.includes('INR') && prompt.includes('NPR'));
});

test('enforceConciseCounselorFormat caps standard replies under 120 words and preserves bold formatting', () => {
  const wallOfText = Array.from(
    { length: 40 },
    (_, i) => `• **Point ${i + 1}:** Indian universities offer SAARC scholarships and NOC support.`
  ).join('\n');

  assert.ok(countWords(wallOfText) > 200);

  const concise = enforceConciseCounselorFormat(wallOfText, false);
  assert.ok(
    countWords(concise) <= 120,
    `Expected <= 120 words, got ${countWords(concise)}`
  );
  assert.ok(concise.includes('• **Point 1:**'));
});

test('isDetailedComparisonQuery detects comparison queries accurately', () => {
  assert.strictEqual(isDetailedComparisonQuery('Give me a detailed comparison of VIT vs SRM'), true);
  assert.strictEqual(isDetailedComparisonQuery('Compare VIT vs Manipal'), true);
  assert.strictEqual(isDetailedComparisonQuery('What are NOC requirements?'), false);
});

test('generateDeterministicCounselorResponse produces concise (<120 words), bulleted replies with bold text', () => {
  const queries = [
    'My NEB GPA is 3.55, what scholarship can I get?',
    'What are the NOC requirements in Nepal?',
    'Tell me about SAARC scholarships and COMPEX',
    'What are expected fees in INR and NPR for B.Tech?'
  ];

  for (const q of queries) {
    const res = generateDeterministicCounselorResponse(q);
    const words = countWords(res.reply);
    assert.ok(words <= 120, `Reply for "${q}" must be <= 120 words (got ${words})`);
    assert.ok(res.reply.includes('•'), `Reply for "${q}" must include bullet points`);
    assert.ok(res.reply.includes('**'), `Reply for "${q}" must include bold text`);
  }
});

test('processStudentMessage extracts student entities, keeps replies under 120 words, and maintains session isolation', async () => {
  const stateA = createBlankState('session-a');
  const stateB = createBlankState('session-b');

  const resA = await processStudentMessage(
    'I completed NEB +2 Science and want B.Tech CSE in VIT Vellore',
    stateA
  );

  assert.strictEqual(resA.updatedState.latestQualification, 'NEB +2 Science');
  assert.strictEqual(resA.updatedState.course, 'B.Tech Computer Science & Engineering');
  assert.strictEqual(resA.updatedState.preferredUniversity, 'VIT Vellore');
  assert.ok(countWords(resA.reply) <= 120);
  assert.ok(resA.reply.includes('**'));
  assert.strictEqual(stateB.course, undefined);
});

test('Knowledge base and degree level inference work accurately', () => {
  assert.strictEqual(inferDegreeLevel('B.Tech Computer Science'), 'Bachelor');
  assert.strictEqual(inferDegreeLevel('MBA Finance'), 'Master');
  assert.strictEqual(inferDegreeLevel('3-Year CTEVT Diploma'), 'Diploma');

  const vit = searchKnowledgeBase('VIT Vellore B.Tech', 2);
  assert.ok(vit.length > 0);
  assert.ok(vit[0].verifiedStatus);

  const extracted = extractEntitiesFromText(
    'My phone is +977 9841234567 and I studied +2 Management',
    createBlankState()
  );
  assert.strictEqual(extracted.phone, '+977 9841234567');
  assert.strictEqual(extracted.latestQualification, 'NEB +2 Management');
});

test('computeFeeBreakdownWithNpr matches platform Fee Calculator formula and 1.60 NPR rate', () => {
  const params = { tuitionINR: 160000, hostelINR: 85000, scholarshipPct: 35, durationYears: 4 };
  const base = calculateSaarcFeeBreakdown(params);
  const withNpr = computeFeeBreakdownWithNpr(params);

  assert.strictEqual(DEFAULT_COUNSELOR_GEMINI_MODEL, 'gemini-3.5-flash-lite');
  assert.strictEqual(withNpr.netAnnualTuitionINR, base.netAnnualTuitionINR);
  assert.strictEqual(withNpr.totalAnnualWithHostelINR, base.totalAnnualWithHostelINR);
  assert.strictEqual(withNpr.totalDegreeCostINR, base.totalDegreeCostINR);
  assert.strictEqual(withNpr.netAnnualTuitionNPR, Math.round(base.netAnnualTuitionINR * UNIKHOJ_INR_TO_NPR_RATE));
  assert.strictEqual(withNpr.totalDegreeCostNPR, Math.round(base.totalDegreeCostINR * UNIKHOJ_INR_TO_NPR_RATE));
});

test('buildLiveCatalogGrounding selects matching live universities and handles missing data safely', () => {
  const mockLiveUnis: any[] = [
    {
      id: 'u-sharda',
      name: 'Sharda University',
      shortName: 'SU',
      city: 'Greater Noida',
      state: 'UP',
      type: 'Private',
      naacGrade: 'A+',
      officialWebsite: 'https://sharda.ac.in',
      tuitionFeeText: '₹1,80,000/yr',
      hostelFeesAnnualINR: { nonAc: 85000, ac: 120000 },
      nepalSupport: { equivalenceSupport: true, nepaliStudentCount: 300 },
      courses: [
        { name: 'B.Tech CSE', degree: 'B.Tech', duration: '4 years', annualTuitionINR: 180000, eligibility: '60% PCM', scholarshipUpTo: 'Up to 50%' }
      ]
    }
  ];

  const hit = buildLiveCatalogGrounding('What is Sharda University B.Tech fee?', { universities: mockLiveUnis });
  assert.strictEqual(hit.matchedUniversities, 1);
  assert.ok(hit.contextText.includes('Sharda University'));
  assert.ok(hit.contextText.includes('₹1,80,000'));
  assert.ok(hit.contextText.includes('NPR 2,88,000'));

  const miss = buildLiveCatalogGrounding('Tell me fees for Unknown Fake University', { universities: mockLiveUnis });
  assert.strictEqual(miss.matchedUniversities, 0);
  assert.ok(miss.contextText.includes('Do NOT invent'));
  assert.ok(miss.contextText.includes('wa.me/9779805007407'));
});

test('buildAdaptiveCounselorSystemInstruction enforces zero hallucination and fee calculator tool usage', () => {
  const sys = buildAdaptiveCounselorSystemInstruction();
  assert.ok(sys.includes('calculate_saarc_fee_breakdown'));
  assert.ok(sys.includes('search_unikhoj_live_catalog'));
  assert.ok(sys.includes('ZERO HALLUCINATION RULE'));
  assert.ok(sys.includes('wa.me/9779805007407'));
});
