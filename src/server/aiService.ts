import { GoogleGenAI } from '@google/genai';
import { INITIAL_UNIVERSITIES, INITIAL_SCHOLARSHIPS } from '../data/mockData.ts';
import type { University, Scholarship } from '../types/index.ts';
import {
  calculateSaarcFeeBreakdown,
  formatINR,
  type SaarcFeeBreakdownResult
} from '../utils/saarcFeeCalculator.ts';
import {
  getSeniorCounselorSystemPrompt,
  generateDeterministicCounselorResponse,
  enforceConciseCounselorFormat,
  isDetailedComparisonQuery
} from '../utils/nepaliKnowledgeBase.ts';

export const DEFAULT_COUNSELOR_GEMINI_MODEL = 'gemini-3.5-flash-lite';
export const UNIKHOJ_INR_TO_NPR_RATE = 1.6;
export const UNIKHOJ_WHATSAPP_URL = 'https://wa.me/9779805007407';

export interface SaarcFeeBreakdownWithNpr extends SaarcFeeBreakdownResult {
  inrToNprRate: number;
  grossAnnualTuitionNPR: number;
  netAnnualTuitionNPR: number;
  hostelAnnualNPR: number;
  totalAnnualWithHostelNPR: number;
  totalDegreeCostNPR: number;
  totalScholarshipSavedNPR: number;
  netAnnualTuitionNPRFormatted: string;
  hostelAnnualNPRFormatted: string;
  totalAnnualWithHostelNPRFormatted: string;
  totalDegreeCostNPRFormatted: string;
  totalScholarshipSavedNPRFormatted: string;
}

export function formatNPR(amountNPR: number): string {
  const safeAmount = Math.max(0, Math.round(Number(amountNPR) || 0));
  return `NPR ${safeAmount.toLocaleString('en-IN')}`;
}

/**
 * Computes exact fee & SAARC waiver breakdown using the platform's shared
 * Fee Calculator formula (`calculateSaarcFeeBreakdown`) plus exact INR -> NPR conversion.
 */
export function computeFeeBreakdownWithNpr(params: {
  tuitionINR: number;
  hostelINR?: number;
  scholarshipPct?: number;
  durationYears?: number;
}): SaarcFeeBreakdownWithNpr {
  const base = calculateSaarcFeeBreakdown({
    tuitionINR: params.tuitionINR,
    hostelINR: params.hostelINR ?? 0,
    scholarshipPct: params.scholarshipPct ?? 0,
    durationYears: params.durationYears ?? 4
  });

  const grossAnnualTuitionNPR = Math.round(base.grossAnnualTuitionINR * UNIKHOJ_INR_TO_NPR_RATE);
  const netAnnualTuitionNPR = Math.round(base.netAnnualTuitionINR * UNIKHOJ_INR_TO_NPR_RATE);
  const hostelAnnualNPR = Math.round(base.hostelAnnualINR * UNIKHOJ_INR_TO_NPR_RATE);
  const totalAnnualWithHostelNPR = Math.round(base.totalAnnualWithHostelINR * UNIKHOJ_INR_TO_NPR_RATE);
  const totalDegreeCostNPR = Math.round(base.totalDegreeCostINR * UNIKHOJ_INR_TO_NPR_RATE);
  const totalScholarshipSavedNPR = Math.round(base.totalScholarshipSavedINR * UNIKHOJ_INR_TO_NPR_RATE);

  return {
    ...base,
    inrToNprRate: UNIKHOJ_INR_TO_NPR_RATE,
    grossAnnualTuitionNPR,
    netAnnualTuitionNPR,
    hostelAnnualNPR,
    totalAnnualWithHostelNPR,
    totalDegreeCostNPR,
    totalScholarshipSavedNPR,
    netAnnualTuitionNPRFormatted: formatNPR(netAnnualTuitionNPR),
    hostelAnnualNPRFormatted: formatNPR(hostelAnnualNPR),
    totalAnnualWithHostelNPRFormatted: formatNPR(totalAnnualWithHostelNPR),
    totalDegreeCostNPRFormatted: formatNPR(totalDegreeCostNPR),
    totalScholarshipSavedNPRFormatted: formatNPR(totalScholarshipSavedNPR)
  };
}

/**
 * Adaptive SYSTEM_INSTRUCTION for the UniKhoj AI Counselor.
 * Keeps simple questions short and scannable while automatically expanding
 * for fee breakdowns, comparisons, or multi-step planning—strictly grounded
 * in live Supabase data and the shared Fee Calculator.
 */
export function buildAdaptiveCounselorSystemInstruction(): string {
  return `${getSeniorCounselorSystemPrompt()}

ADAPTIVE RESPONSE ENGINE (SHORT ANSWERS + COMPLETE PROBLEM SOLVING):
1. Simple or factual questions: answer directly in 2–4 concise bullet points (under 110 words) with **bold** key figures and zero fluff.
2. Complex questions (fee calculations, university comparisons, eligibility roadmaps, NOC/scholarship planning): provide a complete, compact, step-by-step breakdown covering every part of the student's question.
3. Follow-up awareness: always use prior conversation turns to resolve references ("its hostel", "with 50% waiver", "compare those two").
4. Fee Calculator Tool: whenever a student asks about tuition, hostel, SAARC/merit waivers, total degree cost, or INR-to-NPR estimates, call \`calculate_saarc_fee_breakdown\` and present the exact tool output (1 INR = 1.60 NPR). Never do fee arithmetic from memory.
5. Live Catalog Lookup Tool: if the student mentions a specific university, course, or scholarship not already detailed in the grounding context below, call \`search_unikhoj_live_catalog\` before answering.
6. ZERO HALLUCINATION RULE: never invent fees, seats, deadlines, rankings, placement packages, or university details. If exact data is missing from our live database context/tool results, clearly state that it is not currently verified in our database and guide the student to connect with a UniKhoj human counselor on WhatsApp ([Connect on WhatsApp](${UNIKHOJ_WHATSAPP_URL})) or via Apply.
7. Language match: reply naturally in the student's language (English, Hindi/Hinglish, or Nepali).`;
}

function scoreTextMatch(haystack: string, tokens: string[], rawQueryLower: string): number {
  const lower = haystack.toLowerCase();
  let score = 0;
  if (rawQueryLower.length >= 3 && lower.includes(rawQueryLower)) score += 12;
  for (const t of tokens) {
    if (lower.includes(t)) score += 3;
  }
  return score;
}

const GENERIC_CATALOG_TOKENS = new Set([
  'university', 'universities', 'college', 'colleges', 'institute', 'institutes',
  'india', 'indian', 'nepal', 'nepali', 'student', 'students', 'study', 'course',
  'courses', 'degree', 'admission', 'admissions', 'hostel', 'mess', 'scholarship',
  'scholarships', 'waiver', 'best', 'top', 'good', 'list', 'compare', 'vs',
  'tuition', 'annual', 'total', 'expected', 'estimate', 'cost', 'inr', 'npr'
]);

function extractQueryTokens(query: string): { allTokens: string[]; specificTokens: string[] } {
  const stop = new Set([
    'the', 'and', 'for', 'with', 'about', 'what', 'how', 'much', 'can', 'get',
    'are', 'from', 'into', 'your', 'this', 'that', 'have', 'want', 'need', 'tell',
    'give', 'please', 'fees', 'fee', 'cost', 'in', 'of', 'to', 'is', 'me', 'my', 'a', 'an',
    'does', 'do', 'will', 'show', 'find', 'check'
  ]);
  const allTokens = Array.from(
    new Set(
      (query || '')
        .toLowerCase()
        .replace(/[^a-z0-9.+]+/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 2 && !stop.has(w))
    )
  ).slice(0, 14);
  const specificTokens = allTokens.filter((w) => !GENERIC_CATALOG_TOKENS.has(w));
  return { allTokens, specificTokens };
}

/**
 * Dynamically selects the most relevant live universities, courses, fee structures,
 * hostel charges, and scholarships from the hydrated Supabase catalog for a query.
 */
export function buildLiveCatalogGrounding(
  query: string,
  params?: {
    universities?: University[];
    scholarships?: Scholarship[];
    maxUniversities?: number;
    maxScholarships?: number;
  }
): {
  contextText: string;
  matchedUniversities: number;
  matchedScholarships: number;
  sourceLinks: { label: string; url: string }[];
} {
  const unis = Array.isArray(params?.universities) ? params!.universities : [];
  const schs = Array.isArray(params?.scholarships) ? params!.scholarships : [];
  const maxUnis = params?.maxUniversities ?? 5;
  const maxSchs = params?.maxScholarships ?? 4;

  const rawLower = (query || '').trim().toLowerCase();
  const { allTokens, specificTokens } = extractQueryTokens(query);
  const tokensToScore = specificTokens.length > 0 ? specificTokens : allTokens;

  const scoredUnis = unis
    .map((u) => {
      const courseNames = (u.courses || []).map((c) => `${c.name} ${c.degree} ${c.eligibility}`).join(' ');
      const haystack = `${u.name} ${u.shortName || ''} ${u.city || ''} ${u.state || ''} ${u.type || ''} ${courseNames}`;
      let score = scoreTextMatch(haystack, tokensToScore, rawLower);
      if (u.isFeatured && score > 0) score += 2;
      return { u, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxUnis)
    .map((e) => e.u);

  const scoredSchs = schs
    .map((s) => {
      const haystack = `${s.title} ${s.provider} ${s.type} ${(s.eligibleCourses || []).join(' ')} ${(s.eligibilityCriteria || []).join(' ')} ${s.coverage || ''}`;
      const score = scoreTextMatch(haystack, tokensToScore, rawLower);
      return { s, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxSchs)
    .map((e) => e.s);

  const sections: string[] = [];
  const sourceLinks: { label: string; url: string }[] = [];

  if (scoredUnis.length > 0) {
    const uniLines = scoredUnis.map((u) => {
      const coursesSummary = (u.courses || [])
        .slice(0, 6)
        .map((c) => {
          const tuition = Number(c.annualTuitionINR) || 0;
          const tuitionStr = tuition > 0 ? `${formatINR(tuition)}/yr (${formatNPR(tuition * UNIKHOJ_INR_TO_NPR_RATE)}/yr)` : 'Fee not verified in DB';
          return `  - ${c.name} (${c.degree}, ${c.duration || 'duration unlisted'}): ${tuitionStr}; Eligibility: ${c.eligibility || 'Not specified'}; Waiver/Scholarship: ${c.scholarshipUpTo || 'Verify with counselor'}`;
        })
        .join('\n');

      const nonAc = Number(u.hostelFeesAnnualINR?.nonAc) || 0;
      const ac = Number(u.hostelFeesAnnualINR?.ac) || 0;
      const hostelStr =
        nonAc > 0 || ac > 0
          ? `Non-AC: ${nonAc > 0 ? formatINR(nonAc) : 'N/A'}/yr, AC: ${ac > 0 ? formatINR(ac) : 'N/A'}/yr`
          : 'Not listed in DB (ask human counselor)';

      if (u.officialWebsite && /^https?:\/\//i.test(u.officialWebsite) && sourceLinks.length < 2) {
        sourceLinks.push({ label: `${u.shortName || u.name} Official`, url: u.officialWebsite });
      }

      return `• **${u.name}** (${u.shortName || 'N/A'}) — ${u.city || ''}, ${u.state || ''} | Type: ${u.type || 'N/A'} | NAAC: ${u.naacGrade || 'N/A'}${u.nirfRanking ? ` | NIRF #${u.nirfRanking}` : ''}\n  Hostel: ${hostelStr} | Tuition Summary: ${u.tuitionFeeText || 'See courses'}\n  TU Equivalence Support: ${u.nepalSupport?.equivalenceSupport ? 'Yes' : 'Verify with counselor'} | Nepali Students: ${u.nepalSupport?.nepaliStudentCount || 'Unverified'}\n  Official URL: ${u.officialWebsite || 'Not listed'}\n${coursesSummary || '  - Course fee breakdown not listed in DB'}`;
    });
    sections.push(`LIVE SUPABASE UNIVERSITIES (${scoredUnis.length} matched of ${unis.length}):\n${uniLines.join('\n\n')}`);
  } else if (unis.length > 0) {
    sections.push(
      `LIVE SUPABASE UNIVERSITIES: ${unis.length} universities exist in the catalog, but none directly matched "${query}". Do NOT invent details for unlisted universities; use \`search_unikhoj_live_catalog\` with broader terms or advise connecting with a UniKhoj human counselor on WhatsApp (${UNIKHOJ_WHATSAPP_URL}).`
    );
  } else {
    sections.push(
      `LIVE SUPABASE UNIVERSITIES: Live catalog data is temporarily unavailable. Do NOT invent specific fees or seat counts; direct the student to WhatsApp (${UNIKHOJ_WHATSAPP_URL}).`
    );
  }

  if (scoredSchs.length > 0) {
    const schLines = scoredSchs.map((s) => {
      if (s.officialLink && /^https?:\/\//i.test(s.officialLink) && sourceLinks.length < 3) {
        sourceLinks.push({ label: s.officialSource || s.title, url: s.officialLink });
      }
      return `• **${s.title}** (${s.provider}, ${s.type}) — Coverage: ${s.coverage || s.fundingAmount || 'Verify'} | Status: ${s.status || 'Active'} | Closes: ${s.applicationClosingDate || 'Verify'}\n  Eligible Courses: ${(s.eligibleCourses || []).join(', ') || 'See official link'}\n  Eligibility: ${(s.eligibilityCriteria || []).slice(0, 3).join('; ') || 'Verify on official link'}\n  Link: ${s.officialLink || 'Not listed'}`;
    });
    sections.push(`LIVE SCHOLARSHIPS (${scoredSchs.length} matched of ${schs.length}):\n${schLines.join('\n\n')}`);
  }

  return {
    contextText: sections.join('\n\n'),
    matchedUniversities: scoredUnis.length,
    matchedScholarships: scoredSchs.length,
    sourceLinks: sourceLinks.slice(0, 3)
  };
}

const COUNSELOR_FUNCTION_TOOLS = [
  {
    type: 'function' as const,
    name: 'calculate_saarc_fee_breakdown',
    description:
      'Compute exact annual and total degree tuition, SAARC/merit scholarship savings, hostel/mess cost, and INR-to-NPR estimates (1 INR = 1.60 NPR) using the official UniKhoj Fee Calculator formula.',
    parameters: {
      type: 'object',
      properties: {
        tuitionINR: {
          type: 'number',
          description: 'Gross annual tuition fee in INR (e.g. 160000). Use the verified live database value when available.'
        },
        hostelINR: {
          type: 'number',
          description: 'Annual hostel + mess fee in INR (0 for day scholar, 65000 Non-AC, 85000 3-Seater+Mess, 110000 AC+Mess, 135000 2-Seater AC, or exact live university value).'
        },
        scholarshipPct: {
          type: 'number',
          description: 'SAARC or merit tuition waiver percentage between 0 and 100 (e.g. 20, 35, 50, 100).'
        },
        durationYears: {
          type: 'number',
          description: 'Total course duration in years (2, 3, 4, 5, or 5.5).'
        }
      },
      required: ['tuitionINR']
    }
  },
  {
    type: 'function' as const,
    name: 'search_unikhoj_live_catalog',
    description:
      'Search live UniKhoj Supabase universities, courses, fee structures, hostel costs, eligibility criteria, and active scholarships by name, course, city, or scholarship keyword.',
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Search keywords such as university name, course, city, or scholarship name.'
        }
      },
      required: ['query']
    }
  }
];

/**
 * UniKhoj AI Knowledge Item definition
 */
export interface KnowledgeItem {
  id: string;
  category: 'university' | 'scholarship' | 'procedure' | 'accommodation' | 'faq' | 'document';
  title: string;
  content: string;
  sourceUrl?: string;
  sourceName: string;
  verifiedStatus: boolean;
  verifiedDate: string;
  tags: string[];
}

/**
 * Structured Conversation State for UniKhoj AI
 */
export interface ConversationState {
  sessionId: string;
  studentName?: string;
  phone?: string;
  selectedService?: 1 | 2 | 3 | 4 | null;
  course?: string;
  intendedCountry?: string;
  latestQualification?: string;
  degreeLevel?: 'Bachelor' | 'Master' | 'Diploma' | 'Doctorate';
  preferredUniversity?: string;
  preferredCity?: string;
  budget?: string;
  scholarshipRequirements?: string;
  discussionTopic?: string;
  preferredMeetingDate?: string;
  preferredMeetingTime?: string;
  conversationStatus: 'active' | 'handed_off' | 'meeting_requested' | 'completed';
  missingFields: string[];
  lastQuestionAsked?: string;
  messagesCount: number;
  assignedStaff?: string;
  leadId?: string;
  handoffTimestamp?: string;
  history?: { role: 'user' | 'model'; text: string }[];
}

/**
 * In-memory Knowledge Base with initial verified data
 */
let knowledgeStore: KnowledgeItem[] = [];
let lastKnowledgeSignature = '';

export function initializeKnowledgeStore(customDocs: any[] = [], forceRebuild = false): KnowledgeItem[] {
  const sig = JSON.stringify((customDocs || []).map((d: any) => `${d?.id || ''}:${d?.title || ''}:${(d?.content || '').length}`));
  if (!forceRebuild && knowledgeStore.length > 0 && sig === lastKnowledgeSignature) {
    return knowledgeStore;
  }
  lastKnowledgeSignature = sig;

  const items: KnowledgeItem[] = [];

  // 1. Index Universities
  INITIAL_UNIVERSITIES.forEach(uni => {
    items.push({
      id: `uni-${uni.id}`,
      category: 'university',
      title: `${uni.name} (${uni.shortName}) - Overview, Fees & Campus`,
      content: `University: ${uni.name} (${uni.shortName})
Location: ${uni.city}, ${uni.state}, India. Campus Size: ${uni.campusSize}. Type: ${uni.type}.
Accreditation: NAAC ${uni.naacGrade}${uni.nirfRanking ? `, NIRF Rank #${uni.nirfRanking}` : ''}.
Official Website: ${uni.officialWebsite}
Hostel Fees: Non-AC ₹${uni.hostelFeesAnnualINR.nonAc.toLocaleString('en-IN')}/year, AC ₹${uni.hostelFeesAnnualINR.ac.toLocaleString('en-IN')}/year. Mess details: ${uni.messDetails}.
Nepali Student Support: ${uni.nepalSupport.nepaliStudentCount}+ Nepali students enrolled. Association: ${uni.nepalSupport.nepaliAssociation}. Tribhuvan University (TU) equivalence support: ${uni.nepalSupport.equivalenceSupport ? 'Yes, 100% verified' : 'Requires individual verification'}.
Key Courses:
${uni.courses.map(c => `- ${c.name} (${c.degree}): Annual tuition ₹${c.annualTuitionINR.toLocaleString('en-IN')}. Eligibility: ${c.eligibility}. Scholarship: ${c.scholarshipUpTo}.`).join('\n')}`,
      sourceUrl: uni.officialWebsite,
      sourceName: `${uni.shortName} Official Portal`,
      verifiedStatus: uni.verifiedStatus,
      verifiedDate: uni.verifiedDate,
      tags: [uni.name, uni.shortName, uni.city, uni.state, ...uni.courses.map(c => c.degree), ...uni.courses.map(c => c.name)]
    });
  });

  // 2. Index Verified Scholarships
  INITIAL_SCHOLARSHIPS.forEach(sch => {
    items.push({
      id: `sch-${sch.id}`,
      category: 'scholarship',
      title: `${sch.title} - ${sch.provider}`,
      content: `Scholarship: ${sch.title}
Provider: ${sch.provider} (Type: ${sch.type}). Coverage: ${sch.coverage}.
Funding: ${sch.fundingAmount}.
Eligible Courses: ${sch.eligibleCourses.join(', ')}.
Eligible Nationalities: ${sch.eligibleNationalities.join(', ')}.
Key Eligibility: ${sch.eligibilityCriteria.join('; ')}.
Required Documents: ${sch.requiredDocuments.join('; ')}.
Application Timeline: Opens ${sch.applicationOpeningDate}, Closes ${sch.applicationClosingDate}. Status: ${sch.status}.
Official Link: ${sch.officialLink}
Important: UniKhoj provides guidance and verified notices; UniKhoj does not directly award scholarships or guarantee funding.`,
      sourceUrl: sch.officialLink,
      sourceName: sch.officialSource,
      verifiedStatus: true,
      verifiedDate: sch.verifiedDate,
      tags: [sch.title, sch.provider, sch.type, ...sch.eligibleCourses]
    });
  });

  // 3. Index Procedures & Indo-Nepal Guidelines
  items.push(
    {
      id: 'proc-tu-equivalence',
      category: 'procedure',
      title: 'Tribhuvan University (TU) Equivalence Procedure for Indian Degrees',
      content: `Tribhuvan University (TU) Curriculum Development Centre (CDC), Kirtipur evaluates equivalence for degrees obtained in India.
Key criteria:
1. University must be recognized by UGC India and approved by AICTE (for technical/engineering) or Pharmacy Council of India (PCI) / INC (for nursing).
2. Degree duration must match Nepali benchmark (e.g., 4-year B.Tech, 3-year BBA/BCA).
3. Student must provide original Migration Certificate, Character Certificate, and Official Transcripts.
4. Nepali students studying under the 1950 Indo-Nepal Friendship Treaty do NOT need a study visa; they travel freely on Nepali Passport, Citizenship, or Voter ID.
Source: Ministry of Education, Nepal & TU CDC.`,
      sourceUrl: 'https://tucdc.edu.np',
      sourceName: 'TU Curriculum Development Centre',
      verifiedStatus: true,
      verifiedDate: '2026-03-01',
      tags: ['TU equivalence', 'Tribhuvan University', 'visa', 'Indo-Nepal treaty', 'recognition']
    },
    {
      id: 'proc-unimatch-service',
      category: 'procedure',
      title: 'UniMatch in 10 Minutes Service Details',
      content: `UniMatch in 10 Minutes is UniKhoj's verified university discovery service for Nepali students.
Official form link: https://forms.gle/5SGgKeqhjsdm9u2P9
It matches students across 80+ accredited Indian universities based on:
- Academic Marks / GPA from NEB Class 12, SEE, or Diploma.
- Budget range in Indian Rupees (INR / ₹).
- Target degree (B.Tech, BBA, BCA, Nursing, MBA, etc.).
- Regional preferences (Delhi NCR, Bangalore, Tamil Nadu, Punjab, Pune, etc.).
Admission is not guaranteed until formal evaluation by the university admissions committee.`,
      sourceUrl: 'https://forms.gle/5SGgKeqhjsdm9u2P9',
      sourceName: 'UniMatch Official Engine',
      verifiedStatus: true,
      verifiedDate: '2026-03-15',
      tags: ['UniMatch', '10 minutes', 'matching', 'recommendation', 'forms.gle']
    },
    {
      id: 'proc-counselor-support',
      category: 'procedure',
      title: 'UniKhoj Counselor Support & Advisory Desks',
      content: `UniKhoj provides free one-on-one advisory support for Nepali students.
Head Office: Main Road, Birgunj, Nepal (Helpline: +977 9805007407).
Advisory Desk: Putalisadak, Kathmandu, Nepal (Helpline: +977 9805007407).
WhatsApp Helpline: +977 9805007407.
Official Notification Email: contact@unikhoj.com.
Services: Document verification, scholarship form checking, SAARC quota seat booking, expected INR fee structure guidance, and campus accommodation advice.`,
      sourceUrl: 'https://unikhoj.com',
      sourceName: 'UniKhoj Birgunj Head Office',
      verifiedStatus: true,
      verifiedDate: '2026-03-20',
      tags: ['counselor', 'support', 'human handoff', 'birgunj', 'kathmandu', 'phone', 'whatsapp']
    },
    {
      id: 'proc-neb-gpa-conversion',
      category: 'procedure',
      title: 'NEB (+2) GPA to Indian Percentage & Eligibility Conversion Engine',
      content: `Official NEB (+2) GPA to Indian Percentage & Eligibility Conversion Engine:
• A+ (3.61 - 4.00 GPA) = 90%+ -> Eligible for 50% to 100% Merit/SAARC Tuition Waiver + Top Tier Campuses (VIT, SRM, Manipal, LPU, Sharda, Chandigarh University).
• A (3.21 - 3.60 GPA) = 80% - 89% -> Eligible for 35% to 50% SAARC Scholarship.
• B+ (2.81 - 3.20 GPA) = 70% - 79% -> Eligible for 25% to 35% SAARC Scholarship.
• B (2.41 - 2.80 GPA) = 60% - 69% -> Eligible for B.Tech, B.Pharm, BBA, BCA, Nursing with standard SAARC fee concession.
• C+ / C (1.61 - 2.40 GPA) = 40% - 59% -> Guide towards BCA, BBA, Hotel Management, Polytechnic Diploma, or lateral entry pathways where minimum eligibility is 45%-50%.`,
      sourceUrl: 'https://neb.gov.np',
      sourceName: 'National Examination Board & AIU Equivalence',
      verifiedStatus: true,
      verifiedDate: '2026-03-25',
      tags: ['NEB', 'GPA', 'percentage', 'conversion', 'Class 12', '+2', 'eligibility', 'marks', 'A+', 'B+']
    },
    {
      id: 'proc-compex-scholarship',
      category: 'scholarship',
      title: 'COMPEX Scholarship Scheme (Embassy of India, Kathmandu) Complete Guide',
      content: `The COMPEX Scholarship Scheme is conducted by the Embassy of India, Kathmandu for Nepali nationals.
• Covered Courses: B.E./B.Tech, B.Sc Agriculture, B.Pharm, B.Sc Food Tech.
• Coverage: Covers 100% full tuition fee waiver + monthly living stipend.
• Minimum Eligibility: Requires +2 Science with Physics, Chemistry, Maths/Biology (min 60% aggregate & 50% in English).
• Guidance: UniKhoj Birgunj Head Office (+977 9805007407) provides free mock test links and document checking.`,
      sourceUrl: 'https://www.indembkathmandu.gov.np',
      sourceName: 'Embassy of India Kathmandu (Education Wing)',
      verifiedStatus: true,
      verifiedDate: '2026-03-25',
      tags: ['COMPEX', 'Indian Embassy', 'Kathmandu', 'scholarship', 'exam pattern', 'B.Tech', 'Birgunj', 'B.Sc Agriculture', 'B.Sc Food Tech']
    },
    {
      id: 'proc-iccr-goldenjubilee',
      category: 'scholarship',
      title: 'ICCR (Atal Bihari Vajpayee / Silver Jubilee Scheme) & Direct SAARC Waivers',
      content: `1. ICCR (Atal Bihari Vajpayee / Silver Jubilee Scheme):
• Applied via A2A Portal (a2ascholarships.iccr.gov.in) for BA, B.Sc, B.Com, BBA, BCA, M.Tech, MBA, PhD (Excludes Medical/Nursing).
• Coverage: Covers 100% Tuition + Hostel + Monthly Stipend (₹18,000 - ₹25,000/month under revised norms).
2. Direct University SAARC Quota & Merit Waivers:
• Instant 20% to 50% tuition waiver on +2 NEB marks with zero entrance exam required through UniKhoj Birgunj Desk (+977 9805007407).`,
      sourceUrl: 'https://a2ascholarships.iccr.gov.in',
      sourceName: 'Indian Council for Cultural Relations (ICCR)',
      verifiedStatus: true,
      verifiedDate: '2026-03-25',
      tags: ['ICCR', 'Atal Bihari Vajpayee', 'Silver Jubilee', 'A2A portal', 'stipend', 'scholarship', 'SAARC']
    },
    {
      id: 'proc-equivalence-councils',
      category: 'procedure',
      title: 'Nepal Council Recognition & Equivalence Guardrail (NEC, NMC, NPC, NNC, NHPC & NOC)',
      content: `Critical Nepal Council Recognition & Equivalence Guardrail before enrolling in India:
• Engineering (B.Tech / B.E.): Must be AICTE approved & NBA/NAAC accredited to get NEC (Nepal Engineering Council) license exam eligibility and TU (Tribhuvan University) equivalence.
• Medical (MBBS / BDS): Must clear MEC (Medical Education Commission Nepal) entrance OR NEET-UG and meet NMC (Nepal Medical Council) guidelines.
• Pharmacy (B.Pharm / Pharm.D): Must be PCI (Pharmacy Council of India) approved (not just AICTE) to register with NPC (Nepal Pharmacy Council).
• Nursing & Paramedical (B.Sc Nursing, BPT, BMIT, BMLT): Must be INC / State Council approved to register with NNC (Nepal Nursing Council) or NHPC (Nepal Health Professional Council).
• Mandatory Step: Apply for online NOC (No Objection Certificate) at noc.moest.gov.np (Ministry of Education, Sanothimi, Bhaktapur) before paying full tuition fees.`,
      sourceUrl: 'https://noc.moest.gov.np',
      sourceName: 'MOEST NOC & Nepal Professional Councils (NEC/NMC/NPC/NNC)',
      verifiedStatus: true,
      verifiedDate: '2026-03-25',
      tags: ['TU equivalence', 'NEC', 'NMC', 'NPC', 'NNC', 'NHPC', 'PCI', 'INC', 'MEC', 'NOC', 'noc.moest.gov.np', 'council', 'licensing']
    },
    {
      id: 'proc-border-transit-currency',
      category: 'procedure',
      title: 'Birgunj/Raxaul Border Transit & Safe Bank Wire Fee Payment Guide (INR)',
      content: `1. Expected Annual Tuition & Safe Bank Wire Fee Payment (INR / ₹):
• All university tuition fees, hostel charges, and total 4-year packages are quoted strictly in Indian Rupees (INR / ₹).
• Safe Fee Payment for Nepali Parents: Direct Bank-to-University Wire/SWIFT/RTGS via Nepal SBI Bank, Everest Bank, or Nabil Bank using the University Offer Letter and NOC (Zero middleman commission).
2. Birgunj / Raxaul Border Transit & Travel Guide:
• No Passport or Visa required for Nepali citizens traveling by land/train to India—only original Nepali Citizenship Certificate (Nagarikta) or Voter ID / Passport + University Admission Letter.
• Direct train route guidance from Raxaul Junction (just across Birgunj border):
  - To Delhi / NCR (Sharda, Galgotias, Noida): Satyagraha Express (15273) or Sadbhavana Express (14007/14015) directly from Raxaul.
  - To Punjab / Chandigarh (LPU, CU, MMU): Direct trains via Gorakhpur / Muzaffarpur / Ambala Cantt.
  - To South India (VIT, SRM, Manipal, Bangalore): Raxaul-Hyderabad Express or via Patna/Kolkata flights & trains.
• Birgunj Head Office Helpline: +977 9805007407.`,
      sourceUrl: 'https://unikhoj.com',
      sourceName: 'UniKhoj Birgunj Head Office (+977 9805007407)',
      verifiedStatus: true,
      verifiedDate: '2026-03-25',
      tags: ['border', 'transit', 'Birgunj', 'Raxaul', 'train', 'Satyagraha Express', 'Sadbhavana Express', 'INR', 'Nepal SBI Bank', 'Everest Bank', 'Nabil Bank', 'Nagarikta']
    },
    {
      id: 'proc-hostel-mess-safety',
      category: 'procedure',
      title: 'Hostel Facilities, Mess Types (Nepali/North Indian food) & Campus Safety',
      content: `Campus life and safety details for Nepali students:
• Food & Mess Options:
  - North Indian Mess: Provides Dal, Rice (Bhat), Roti/Chapati, Sabji, Paneer, and Curd, very similar to Nepali homemade food.
  - South Indian Mess: Offers Dosa, Idli, Sambar, Rice varieties.
  - Non-Veg Food: Most top private universities (VIT, Chandigarh Univ, Sharda, Manipal) serve chicken/egg meals 3 to 4 days a week, with dedicated non-veg counters.
• Hostel Comfort & Room Sharing:
  - 2, 3, or 4-seater rooms available with Non-AC or AC options. Annual fees range from ₹70,000 to ₹1,40,000 INR inclusive of 3 meals + evening tea.
  - High-speed campus Wi-Fi, 24/7 power backup, RO water purifiers, and laundromat facilities.
• Safety for Nepali Students:
  - Biometric gate entry, 24/7 security guards, CCTV cameras across hostels and campus, and strict anti-ragging committees mandated by UGC.
  - Active Nepali Student Associations (NSAs) celebrate Dashain, Tihar, and Holi together on campus.`,
      sourceUrl: 'https://unikhoj.com',
      sourceName: 'UniKhoj Student Welfare Cell',
      verifiedStatus: true,
      verifiedDate: '2026-03-25',
      tags: ['hostel', 'mess', 'food', 'Nepali food', 'safety', 'girls safety', 'accommodation']
    },
    {
      id: 'proc-student-connect',
      category: 'procedure',
      title: 'UniKhoj Connect With Student Mentorship Program',
      content: `Connect With Student pairs prospective Nepali applicants with senior Nepali students currently studying at Indian universities.
Topics covered: Campus life, classes, hostel quality, food (Nepali mess availability), exam culture, fees, and safety.
Format: Free 1-on-1 virtual sessions arranged via Zoom or WhatsApp by the UniKhoj coordination team.
Privacy: Senior student direct contact info is never disclosed without mutual consent. Meetings are confirmed only after checking availability.`,
      sourceUrl: 'https://unikhoj.com/connect',
      sourceName: 'UniKhoj Senior Ambassador Network',
      verifiedStatus: true,
      verifiedDate: '2026-03-18',
      tags: ['connect with student', 'seniors', 'mentorship', 'zoom', 'whatsapp', 'nepali seniors']
    }
  );

  // 4. Index Custom Documents
  if (customDocs && Array.isArray(customDocs)) {
    customDocs.forEach((doc, idx) => {
      items.push({
        id: `doc-${doc.id || idx}`,
        category: 'document',
        title: doc.title || 'Uploaded Document',
        content: doc.content || '',
        sourceUrl: doc.url || '',
        sourceName: doc.sourceName || 'Uploaded Admin Resource',
        verifiedStatus: doc.verifiedStatus !== undefined ? doc.verifiedStatus : true,
        verifiedDate: doc.verifiedDate || new Date().toISOString().split('T')[0],
        tags: doc.tags || ['admin-doc']
      });
    });
  }

  knowledgeStore = items;
  return knowledgeStore;
}

/**
 * Retrieve relevant knowledge items using full-text and tag matching (RAG)
 */
export function searchKnowledgeBase(query: string, limit: number = 4): KnowledgeItem[] {
  const store = initializeKnowledgeStore();
  if (!query || query.trim().length === 0) {
    return store.slice(0, limit);
  }

  const stopWords = new Set(['university', 'college', 'about', 'tell', 'want', 'what', 'which', 'where', 'how', 'show', 'give']);
  const allTerms = query.toLowerCase().split(/\s+/).filter(t => t.length > 2);
  const specificTerms = allTerms.filter(t => !stopWords.has(t));
  const terms = specificTerms.length > 0 ? specificTerms : allTerms;

  const scored = store.map(item => {
    let score = 0;
    const lowerTitle = item.title.toLowerCase();
    const lowerContent = item.content.toLowerCase();

    for (const term of terms) {
      if (lowerTitle.includes(term)) score += 5;
      if (lowerContent.includes(term)) score += 2;
      for (const tag of item.tags) {
        if (tag.toLowerCase().includes(term)) score += 3;
      }
    }

    return { item, score };
  });

  return scored
    .filter(s => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(s => s.item);
}

/**
 * Initialize Gemini API client on the server side (strictly server-only GEMINI_API_KEY).
 */
let geminiClient: GoogleGenAI | null = null;
let cachedGeminiApiKey = '';

function resolveActiveGeminiApiKey(): string {
  const raw = (process.env.GEMINI_API_KEY || '').trim().replace(/^(['"])(.*)\1$/, '$2').trim();
  if (!raw || raw === 'YOUR_GEMINI_API_KEY' || /^<.*>$/.test(raw) || /^(your_|replace_with)/i.test(raw)) {
    return '';
  }
  return raw;
}

export function isGeminiConfigured(): boolean {
  return Boolean(resolveActiveGeminiApiKey());
}

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = resolveActiveGeminiApiKey();
  if (!apiKey) return null;
  if (geminiClient && cachedGeminiApiKey === apiKey) {
    return geminiClient;
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build'
        }
      }
    });
    geminiClient = ai;
    cachedGeminiApiKey = apiKey;
    return geminiClient;
  } catch (err) {
    console.warn('Unable to initialize Gemini client:', err);
    return null;
  }
}

/**
 * Smart Degree Level Inference
 */
export function inferDegreeLevel(courseOrDegree: string): 'Bachelor' | 'Master' | 'Diploma' | 'Doctorate' | undefined {
  const c = courseOrDegree.toLowerCase();
  if (c.includes('b.tech') || c.includes('btech') || c.includes('bba') || c.includes('bca') || c.includes('b.sc') || c.includes('bsc') || c.includes('b.pharm') || c.includes('bpharm') || c.includes('b.ed') || c.includes('bachelor') || c.includes('mbbs') || c.includes('bds') || c.includes('bhm')) {
    return 'Bachelor';
  }
  if (c.includes('m.tech') || c.includes('mtech') || c.includes('mba') || c.includes('mca') || c.includes('m.sc') || c.includes('msc') || c.includes('m.pharm') || c.includes('mpharm') || c.includes('master') || c.includes('llm') || c.includes('m.ed')) {
    return 'Master';
  }
  if (c.includes('diploma') || c.includes('polytechnic') || c.includes('ctevt') || c.includes('lateral')) {
    return 'Diploma';
  }
  if (c.includes('phd') || c.includes('doctorate') || c.includes('doctoral')) {
    return 'Doctorate';
  }
  return undefined;
}

/**
 * Smart Natural Language Entity Extractor
 * Extracts course, qualification, country, phone, university, budget, etc. from student text
 */
export function extractEntitiesFromText(text: string, existingState: ConversationState): Partial<ConversationState> {
  const updates: Partial<ConversationState> = {};
  const t = text.trim();
  const lower = t.toLowerCase();

  // 1. Phone number extraction (Nepal +977 or 10-digit mobile)
  const phoneMatch = t.match(/(\+?977[- ]?)?[98][0-9]{8,9}\b/);
  if (phoneMatch && !existingState.phone) {
    updates.phone = phoneMatch[0].trim();
  }

  // 2. Target Course / Degree
  if (!existingState.course) {
    if (lower.match(/\bb\.?tech\b/i) || lower.includes('computer science') || lower.includes('cse') || lower.includes('engineering')) {
      updates.course = 'B.Tech Computer Science & Engineering';
    } else if (lower.match(/\bbba\b/i) || lower.includes('business administration')) {
      updates.course = 'BBA (Bachelor of Business Administration)';
    } else if (lower.match(/\bbca\b/i) || lower.includes('computer applications')) {
      updates.course = 'BCA (Bachelor of Computer Applications)';
    } else if (lower.match(/\bmba\b/i)) {
      updates.course = 'MBA (Master of Business Administration)';
    } else if (lower.match(/\bmca\b/i)) {
      updates.course = 'MCA (Master of Computer Applications)';
    } else if (lower.match(/\bb\.?pharm\b/i) || lower.includes('pharmacy')) {
      updates.course = 'B.Pharm (Bachelor of Pharmacy)';
    } else if (lower.includes('nursing') || lower.match(/\bb\.?sc nursing\b/i)) {
      updates.course = 'B.Sc Nursing (INC Approved)';
    } else if (lower.includes('diploma') || lower.includes('polytechnic')) {
      updates.course = 'Diploma in Engineering';
    }
  }

  if (updates.course) {
    updates.degreeLevel = inferDegreeLevel(updates.course);
  }

  // 3. Intended Country
  if (!existingState.intendedCountry) {
    if (lower.includes('india') || lower.includes('delhi') || lower.includes('bangalore') || lower.includes('punjab') || lower.includes('tamil nadu')) {
      updates.intendedCountry = 'India';
    } else if (lower.includes('australia') || lower.includes('uk') || lower.includes('usa') || lower.includes('canada') || lower.includes('germany')) {
      const found = ['australia', 'uk', 'usa', 'canada', 'germany'].find(c => lower.includes(c));
      if (found) updates.intendedCountry = found.toUpperCase();
    }
  }

  // 4. Latest Qualification
  if (!existingState.latestQualification) {
    if (lower.includes('+2') || lower.includes('plus two') || lower.includes('neb') || lower.includes('class 12') || lower.includes('12th')) {
      if (lower.includes('science')) updates.latestQualification = 'NEB +2 Science';
      else if (lower.includes('management') || lower.includes('commerce')) updates.latestQualification = 'NEB +2 Management';
      else updates.latestQualification = 'NEB +2';
    } else if (lower.includes('see') || lower.includes('10th') || lower.includes('slc')) {
      updates.latestQualification = 'SEE / 10th';
    } else if (lower.includes('bachelor') || lower.includes('undergrad') || lower.includes('graduate')) {
      updates.latestQualification = 'Bachelor Degree';
    } else if (lower.includes('diploma') || lower.includes('ctevt')) {
      updates.latestQualification = '3-Year CTEVT Diploma';
    }
  }

  // 5. Preferred University
  if (!existingState.preferredUniversity) {
    if (lower.includes('vit') || lower.includes('vellore')) updates.preferredUniversity = 'VIT Vellore';
    else if (lower.includes('chandigarh') || lower.includes('cu')) updates.preferredUniversity = 'Chandigarh University';
    else if (lower.includes('manipal') || lower.includes('mahe')) updates.preferredUniversity = 'Manipal University';
    else if (lower.includes('sharda')) updates.preferredUniversity = 'Sharda University';
    else if (lower.includes('amity')) updates.preferredUniversity = 'Amity University';
    else if (lower.includes('parul')) updates.preferredUniversity = 'Parul University';
  }

  // 6. Discussion Topic for Connect With Student
  if (existingState.selectedService === 4 && !existingState.discussionTopic) {
    if (lower.includes('hostel') || lower.includes('room') || lower.includes('food') || lower.includes('mess')) {
      updates.discussionTopic = 'Hostel & Food Facilities';
    } else if (lower.includes('fee') || lower.includes('cost') || lower.includes('expenses')) {
      updates.discussionTopic = 'Fees & Living Expenses';
    } else if (lower.includes('admission') || lower.includes('exam') || lower.includes('eligibility')) {
      updates.discussionTopic = 'Admission Procedure & Eligibility';
    } else if (lower.includes('placement') || lower.includes('job') || lower.includes('internship')) {
      updates.discussionTopic = 'Campus Placements & Internships';
    } else if (lower.includes('nepali') || lower.includes('community') || lower.includes('student life')) {
      updates.discussionTopic = 'Nepali Student Community & Campus Life';
    }
  }

  // 7. Preferred Meeting Date / Time
  if (existingState.selectedService === 4) {
    if (!existingState.preferredMeetingDate) {
      if (lower.includes('tomorrow')) {
        const tomorrow = new Date(Date.now() + 24 * 3600 * 1000);
        updates.preferredMeetingDate = tomorrow.toISOString().split('T')[0];
      } else if (lower.match(/\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i)) {
        const day = lower.match(/\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i)![0];
        updates.preferredMeetingDate = `Upcoming ${day.charAt(0).toUpperCase() + day.slice(1)}`;
      }
    }
    if (!existingState.preferredMeetingTime) {
      const timeMatch = lower.match(/\b([1-9]|1[0-2])(\s*(am|pm|:\d\d\s*(am|pm)?))\b/i) || lower.match(/\b(morning|afternoon|evening)\b/i);
      if (timeMatch) {
        updates.preferredMeetingTime = timeMatch[0].trim();
      }
    }
  }

  return updates;
}

/**
 * UniMatch fast recommendation engine for Option 1
 */
export function getUniMatchRecommendations(qualification: string, course: string, budgetStr?: string) {
  const unis = INITIAL_UNIVERSITIES;
  return unis.map(u => {
    let matchScore = 80;
    const matchingCourse = u.courses.find(c => 
      c.degree.toLowerCase().includes(course.toLowerCase()) || 
      c.name.toLowerCase().includes(course.toLowerCase()) ||
      course.toLowerCase().includes(c.degree.toLowerCase())
    ) || u.courses[0];

    if (u.naacGrade === 'A++') matchScore += 10;
    if (u.nepalSupport.nepaliStudentCount > 50) matchScore += 5;
    if (matchingCourse) matchScore += 4;

    return {
      university: u,
      course: matchingCourse,
      matchScore: Math.min(matchScore, 98),
      whyMatch: [
        `Verified SAARC International Seat for ${matchingCourse.name}`,
        `NAAC ${u.naacGrade} accredited institution recognized for TU Equivalence`,
        `Thriving community with ${u.nepalSupport.nepaliStudentCount}+ Nepali students enrolled`
      ]
    };
  }).slice(0, 3);
}

const COUNSELOR_STARTER_CHIPS = [
  'Top B.Tech Colleges',
  'SAARC Scholarships',
  'NOC Requirements',
  'Expected Fees in INR/NPR'
];

export interface AiExecutionOptions {
  modelPreference?: string;
  ragEnabled?: boolean;
  approvedGuidanceNotes?: string[];
  liveUniversities?: University[];
  liveScholarships?: Scholarship[];
}

function buildCounselorPrompt(
  userMessage: string,
  state: ConversationState,
  contextSnippets: string,
  approvedGuidanceNotes?: string[],
  liveCatalogContext?: string
): string {
  const isDetailed = isDetailedComparisonQuery(userMessage);
  const cleanNotes = (approvedGuidanceNotes || [])
    .map((n) => String(n || '').trim())
    .filter(Boolean)
    .slice(0, 12);

  return `${liveCatalogContext ? `${liveCatalogContext}\n\n` : ''}GROUNDING CONTEXT FROM UNIKHOJ KNOWLEDGE BASE:
${contextSnippets || 'No external custom knowledge snippets attached for this turn.'}
${
  cleanNotes.length > 0
    ? `\nAPPROVED OWNER COUNSELOR GUIDANCE & POLICIES:\n${cleanNotes.map((n) => `• ${n}`).join('\n')}\n`
    : ''
}
STUDENT PROFILE & SESSION MEMORY:
- Name: ${state.studentName || 'Nepali Student'}
- Qualification: ${state.latestQualification || 'NEB +2 / Equivalent'}
- Interested Course: ${state.course || 'Exploring options'}
- Preferred University: ${state.preferredUniversity || 'Open to verified Indian universities'}

STUDENT QUESTION:
"${userMessage}"

RESPONSE TARGET:
- ${
    isDetailed
      ? 'Provide a complete, structured comparison or breakdown with bold highlights and exact INR/NPR figures (1 INR = 1.60 NPR).'
      : 'Answer directly and concisely using short bullet points (•) and **bold text**. Expand cleanly only when computing fees or solving a multi-step problem.'
  }
- If data is missing from the live catalog above, state that clearly and share the WhatsApp counselor link (${UNIKHOJ_WHATSAPP_URL}).`;
}

function resolveCounselorModel(preferred?: string): string {
  const clean = String(preferred || '').trim();
  if (clean === 'gemini-helium' || clean === 'gemini-3.5-flash-lite') {
    return clean;
  }
  return DEFAULT_COUNSELOR_GEMINI_MODEL;
}

function executeCounselorToolCall(
  name: string,
  args: Record<string, any>,
  options?: AiExecutionOptions
): { payload: Record<string, any>; feeCalculation?: SaarcFeeBreakdownWithNpr; extraLinks?: { label: string; url: string }[] } {
  if (name === 'calculate_saarc_fee_breakdown') {
    const feeCalc = computeFeeBreakdownWithNpr({
      tuitionINR: Number(args?.tuitionINR) || 0,
      hostelINR: Number(args?.hostelINR) || 0,
      scholarshipPct: Number(args?.scholarshipPct) || 0,
      durationYears: Number(args?.durationYears) || 4
    });
    return { payload: { ok: true, feeBreakdown: feeCalc }, feeCalculation: feeCalc };
  }

  if (name === 'search_unikhoj_live_catalog') {
    const q = String(args?.query || '').trim();
    const res = buildLiveCatalogGrounding(q, {
      universities: options?.liveUniversities,
      scholarships: options?.liveScholarships,
      maxUniversities: 5,
      maxScholarships: 4
    });
    return {
      payload: {
        ok: true,
        matchedUniversities: res.matchedUniversities,
        matchedScholarships: res.matchedScholarships,
        results: res.contextText
      },
      extraLinks: res.sourceLinks
    };
  }

  return { payload: { ok: false, error: `Unknown tool: ${name}` } };
}

function buildStatelessHistoryTurns(
  history: Array<{ role: 'user' | 'model'; text: string }> | undefined,
  currentPrompt: string
): Array<Record<string, any>> {
  const turns: Array<Record<string, any>> = [];
  for (const h of (history || []).slice(-8)) {
    if (!h?.text?.trim()) continue;
    if (h.role === 'user') {
      turns.push({ type: 'user_input', content: [{ type: 'text', text: h.text }] });
    } else {
      turns.push({ type: 'model_output', content: [{ type: 'text', text: h.text }] });
    }
  }
  turns.push({ type: 'user_input', content: [{ type: 'text', text: currentPrompt }] });
  return turns;
}

/**
 * Core Dialogue Orchestrator — Live Google Gemini 2.5 Flash Interactions API
 * with live Supabase grounding and Fee Calculator function calling.
 */
export async function processStudentMessage(
  userMessage: string,
  state: ConversationState,
  options?: AiExecutionOptions
): Promise<{
  reply: string;
  updatedState: ConversationState;
  sourceLinks?: { label: string; url: string }[];
  quickOptions?: string[];
  actionRequired?: 'handoff' | 'meeting_requested' | 'unimatch_form';
  modelUsed?: string;
  feeCalculation?: SaarcFeeBreakdownWithNpr;
  error?: string;
  statusCode?: number;
}> {
  const text = userMessage.trim();
  const lower = text.toLowerCase();
  const detailed = isDetailedComparisonQuery(text);
  const updatedState: ConversationState = {
    ...state,
    messagesCount: state.messagesCount + 1,
    history: [...(state.history || [])]
  };

  // Extract entities from current input to enrich conversation memory
  const extracted = extractEntitiesFromText(text, updatedState);
  Object.assign(updatedState, extracted);

  const ragEnabled = options?.ragEnabled !== false;
  const retrievedDocs = ragEnabled ? searchKnowledgeBase(userMessage, 4) : [];
  const contextSnippets = retrievedDocs
    .map((d) => `[${d.title}] (${d.sourceName})\n${d.content}`)
    .join('\n\n');

  const liveGrounding = buildLiveCatalogGrounding(userMessage, {
    universities: options?.liveUniversities,
    scholarships: options?.liveScholarships
  });

  const mergedLinks: { label: string; url: string }[] = [
    ...liveGrounding.sourceLinks,
    ...retrievedDocs
      .filter((d) => d.sourceUrl)
      .map((d) => ({ label: d.sourceName, url: d.sourceUrl! }))
  ].filter((item, idx, arr) => arr.findIndex((x) => x.url === item.url) === idx).slice(0, 3);

  const gemini = getGeminiClient();

  if (gemini && process.env.NODE_ENV !== 'test') {
    const modelName = resolveCounselorModel(options?.modelPreference);
    const systemInstruction = buildAdaptiveCounselorSystemInstruction();
    const prompt = buildCounselorPrompt(
      userMessage,
      updatedState,
      contextSnippets,
      options?.approvedGuidanceNotes,
      liveGrounding.contextText
    );

    try {
      let inputTurns = buildStatelessHistoryTurns(state.history, prompt);
      let feeCalculation: SaarcFeeBreakdownWithNpr | undefined;
      let finalReplyText = '';

      for (let round = 0; round < 3; round++) {
        let timeoutId: NodeJS.Timeout | undefined;
        const timeoutPromise = new Promise<never>((_, reject) => {
          timeoutId = setTimeout(() => reject(new Error('Gemini API timeout')), 15000);
          timeoutId.unref();
        });

        let interaction: any;
        try {
          interaction = await Promise.race([
            (gemini as any).interactions.create({
              model: modelName,
              input: inputTurns,
              system_instruction: systemInstruction,
              tools: COUNSELOR_FUNCTION_TOOLS,
              store: false
            }),
            timeoutPromise
          ]);
        } finally {
          if (timeoutId) clearTimeout(timeoutId);
        }

        const pendingCalls = (interaction?.steps ?? []).filter(
          (step: any) => step?.type === 'function_call'
        );

        if (pendingCalls.length === 0) {
          finalReplyText = String(interaction?.output_text || '').trim();
          break;
        }

        const resultSteps = pendingCalls.map((call: any) => {
          const toolArgs =
            call?.arguments && typeof call.arguments === 'object' ? call.arguments : {};
          const outcome = executeCounselorToolCall(String(call?.name || ''), toolArgs, options);
          if (outcome.feeCalculation) feeCalculation = outcome.feeCalculation;
          if (outcome.extraLinks) {
            for (const link of outcome.extraLinks) {
              if (mergedLinks.length < 3 && !mergedLinks.some((x) => x.url === link.url)) {
                mergedLinks.push(link);
              }
            }
          }
          return {
            type: 'function_result' as const,
            call_id: call.id,
            name: call.name,
            result: JSON.stringify(outcome.payload)
          };
        });

        inputTurns = [...inputTurns, ...(interaction?.steps ?? []), ...resultSteps];
      }

      if (finalReplyText) {
        const formattedReply = feeCalculation || detailed
          ? enforceConciseCounselorFormat(finalReplyText, true)
          : enforceConciseCounselorFormat(finalReplyText, false);

        updatedState.history = [
          ...(updatedState.history || []),
          { role: 'user' as const, text: userMessage },
          { role: 'model' as const, text: formattedReply }
        ].slice(-10);

        return {
          reply: formattedReply,
          updatedState,
          sourceLinks: mergedLinks,
          quickOptions: COUNSELOR_STARTER_CHIPS,
          modelUsed: modelName,
          feeCalculation
        };
      }

      return {
        reply: '',
        updatedState,
        error: 'The AI counselor did not return a response. Please try again in a moment.',
        statusCode: 502,
        modelUsed: modelName
      };
    } catch (err: any) {
      const errMsg = String(err?.message || err || '');
      const lowerErr = errMsg.toLowerCase();
      console.error(`[UniKhoj AI][${modelName}] Error:`, errMsg);
      if (lowerErr.includes('429') || lowerErr.includes('resource_exhausted') || lowerErr.includes('quota')) {
        return {
          reply: '',
          updatedState,
          error: 'The AI counselor is temporarily busy due to high demand. Please try again shortly or connect on WhatsApp.',
          statusCode: 429,
          modelUsed: modelName
        };
      }
      if (lowerErr.includes('401') || lowerErr.includes('403') || lowerErr.includes('api_key_invalid') || lowerErr.includes('permission_denied')) {
        return {
          reply: '',
          updatedState,
          error: 'The AI counselor service is temporarily misconfigured. Please contact our counselor team on WhatsApp.',
          statusCode: 503,
          modelUsed: modelName
        };
      }
      return {
        reply: '',
        updatedState,
        error: 'Connection error while contacting the AI counselor. Please try again in a moment.',
        statusCode: 502,
        modelUsed: modelName
      };
    }
  }

  // Greeting check ("hi", "hello", "namaste", "hey")
  if (
    /^(hi+|hello+|hey+|namaste|namaskar|hola|good morning|good afternoon|good evening|hlo|hlw)[\s!.,?]*$/i.test(
      lower
    )
  ) {
    const greetingReply = `Namaste! 👋 I am the **UniKhoj AI Counselor** for Nepali (+2 / NEB) students:

• **Indian Universities:** Compare **VIT, SRM, Manipal, Chandigarh Univ, LPU, Sharda, DIT & SRU**.
• **SAARC Scholarships:** **20%–50% tuition waivers** on your NEB GPA + **COMPEX/ICCR** grants.
• **Fees & NOC:** Expected fees in **INR/NPR** & online **MoEST NOC (noc.moest.gov.np)** steps.

What is your **+2 GPA** and **target course**?`;

    updatedState.history = [
      ...(updatedState.history || []),
      { role: 'user' as const, text: userMessage },
      { role: 'model' as const, text: greetingReply }
    ].slice(-10);

    return {
      reply: greetingReply,
      updatedState,
      quickOptions: COUNSELOR_STARTER_CHIPS,
      modelUsed: options?.modelPreference || 'deterministic-counselor'
    };
  }

  const counselorResult = generateDeterministicCounselorResponse(userMessage, {
    course: updatedState.course,
    preferredUni: updatedState.preferredUniversity
  });

  updatedState.history = [
    ...(updatedState.history || []),
    { role: 'user' as const, text: userMessage },
    { role: 'model' as const, text: counselorResult.reply }
  ].slice(-10);

  return {
    reply: counselorResult.reply,
    updatedState,
    sourceLinks: ragEnabled ? counselorResult.sourceLinks : [],
    quickOptions: COUNSELOR_STARTER_CHIPS,
    modelUsed: options?.modelPreference || 'deterministic-counselor'
  };
}

/**
 * Streaming Dialogue Orchestrator — Live Google Gemini 2.5 Flash Interactions API Stream for SSE
 */
export async function streamStudentMessage(
  userMessage: string,
  state: ConversationState,
  onChunk: (chunkText: string) => void,
  options?: AiExecutionOptions
): Promise<{
  reply: string;
  updatedState: ConversationState;
  sourceLinks?: { label: string; url: string }[];
  quickOptions?: string[];
  actionRequired?: 'handoff' | 'meeting_requested' | 'unimatch_form';
  modelUsed?: string;
  error?: string;
  statusCode?: number;
}> {
  const result = await processStudentMessage(userMessage, state, options);
  if (result.error || !result.reply) {
    return result;
  }
  const tokens = result.reply.split(/(?<=\s)/);
  const step = Math.max(2, Math.ceil(tokens.length / 18));
  for (let i = 0; i < tokens.length; i += step) {
    onChunk(tokens.slice(i, i + step).join(''));
  }
  return result;
}

