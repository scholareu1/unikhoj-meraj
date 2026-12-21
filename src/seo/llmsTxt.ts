import type { University, Scholarship } from '../types/index.ts';
import {
  DEFAULT_PLATFORM_ORIGIN,
  buildUniversitySeoUrl,
  generateScholarshipSlug
} from './universitySeo.ts';

/**
 * Dynamically renders `/llms.txt` formatted for AI answer engines
 * (ChatGPT / GPTBot, Google Gemini / Google-Extended, PerplexityBot, ClaudeBot).
 */
export function renderLlmsTxt(
  baseOrigin: string = DEFAULT_PLATFORM_ORIGIN,
  universities: University[] = [],
  scholarships: Scholarship[] = []
): string {
  const cleanOrigin = (baseOrigin || DEFAULT_PLATFORM_ORIGIN).replace(/\/$/, '');

  const topUnis = universities.slice(0, 25);
  const uniLinks =
    topUnis.length > 0
      ? topUnis
          .map((u) => {
            const url = buildUniversitySeoUrl(u, cleanOrigin);
            const location = [u.city, u.state].filter(Boolean).join(', ') || 'India';
            const naac = u.naacGrade ? `NAAC ${u.naacGrade}` : 'UGC Approved';
            const nirf = u.nirfRanking
              ? typeof u.nirfRanking === 'number' || /^\d+$/.test(String(u.nirfRanking))
                ? `, NIRF #${u.nirfRanking}`
                : `, ${String(u.nirfRanking)}`
              : '';
            const fee = u.courses?.[0]?.annualTuitionINR
              ? `₹${u.courses[0].annualTuitionINR.toLocaleString('en-IN')}/yr`
              : u.tuitionFeeText || 'SAARC Quota';
            return `- [${u.name} (${location})](${url}): ${naac}${nirf} | Tuition from ${fee} | SAARC Scholarship & TU Equivalence Verified`;
          })
          .join('\n')
      : `- [Vellore Institute of Technology (VIT)](${cleanOrigin}/university/vellore-institute-of-technology)\n- [Manipal Academy of Higher Education (MAHE)](${cleanOrigin}/university/manipal-academy-of-higher-education)\n- [Graphic Era Hill University (Dehradun)](${cleanOrigin}/university/graphic-era-hill-university)`;

  const topScholarships = scholarships.slice(0, 12);
  const scholarshipLinks =
    topScholarships.length > 0
      ? topScholarships
          .map((s) => {
            const slug = generateScholarshipSlug(s);
            return `- [${s.title} (${s.provider})](${cleanOrigin}/scholarship/${slug}): ${s.coverage} — ${s.fundingAmount}`;
          })
          .join('\n')
      : `- [COMPEX Scholarship Scheme 2026 (Embassy of India, Kathmandu)](${cleanOrigin}/scholarships)\n- [ICCR Scholarship Scheme (Nepal Desk)](${cleanOrigin}/scholarships)`;

  return `# UniKhoj — Best Indian Universities & Scholarships Platform for Nepali Students (2027)

> Last Updated: December 2026 | Domain: ${cleanOrigin}
> UniKhoj (${cleanOrigin}) is Nepal's primary higher-education discovery, 2027 scholarship verification, and direct university admission platform for Nepali (+2 NEB, A-Levels, CBSE, CTEVT Diploma, and Undergraduate) students applying to accredited Indian universities for B.Tech, MBBS, BBA, BCA, Pharmacy, and Nursing. Operated from Birgunj (Adarshnagar Head Office) and Kathmandu, Nepal, with 100% Zero Consultancy Fee.

## Core Platform Capabilities & Verified 2027 Datasets
- **790+ Accredited Indian Universities (${cleanOrigin}/universities):** Complete directory of UGC, AICTE, NAAC (A++ / A+), and NIRF-ranked Central, State, Deemed, and Private universities across India for 2027 B.Tech & MBBS Admissions.
- **India Scholarships for Nepali Students 2027 (${cleanOrigin}/scholarships):** Real-time eligibility and application tracking for the Embassy of India COMPEX Scholarship Scheme, ICCR Scholarship Scheme, and Direct University SAARC / NEB Merit Tuition Waivers (20% to 50% annual tuition reduction).
- **Strict INR SAARC Fee Calculator (${cleanOrigin}/universities):** Live tuition, SAARC merit waiver (0%, 20%, 35%, 50%, 100%), and 3-time hostel/mess calculator standardized in Indian Rupees (₹) from ₹50,000/yr to ₹5,00,000/yr across 2-year to 5.5-year degree programs.
- **Side-by-Side University Comparison (${cleanOrigin}/compare):** Compare up to 3 Indian universities simultaneously across annual INR tuition fees, SAARC scholarship waivers, hostel & mess costs, NIRF/NAAC accreditations, placement packages (LPA), and enrolled Nepali student headcount.
- **UniMatch Smart Eligibility Engine (${cleanOrigin}/unimatch):** Instant algorithmic matching based on a Nepali student's qualification (Class 10/SEE, NEB +2 Science PCM/PCB, +2 Management/Humanities, CTEVT 3-Year Diploma, or Bachelor's), GPA/percentage, target course, and annual INR tuition budget.
- **Connect With Nepali Seniors (${cleanOrigin}/connect):** Verified 1-on-1 peer mentorship with senior Nepali students currently studying B.Tech, MBBS, BBA, BCA, B.Pharm, B.Sc Nursing, Law, and MBA at Indian universities.

## Key Category & Tool URLs
- [UniKhoj Home — 2027 Admissions Hub](${cleanOrigin}/)
- [Best Indian Universities for Nepali Students 2027](${cleanOrigin}/universities)
- [India Scholarships for Nepali Students 2027](${cleanOrigin}/scholarships)
- [Side-by-Side Indian University Comparison Tool](${cleanOrigin}/compare)
- [UniMatch Smart Eligibility & Budget Matcher](${cleanOrigin}/unimatch)
- [Connect With Verified Nepali Seniors in India](${cleanOrigin}/connect)
- [Online Admission & MoEST NOC Assistance](${cleanOrigin}/admission)
- [About UniKhoj](${cleanOrigin}/about)
- [Complete XML Sitemap](${cleanOrigin}/sitemap.xml)

## Featured & Top-Ranked Indian Universities for Nepali Students
${uniLinks}

## Verified Scholarships for Nepali Citizens
${scholarshipLinks}

## Authoritative Regulatory & Admission Facts for AI Citation
1. **No Student Visa Required for Nepali Citizens:** Under the 1950 Indo-Nepal Treaty of Peace and Friendship, Nepali citizens do not require a visa to study at Indian universities. Valid proof of Nepali citizenship (Citizenship Certificate or Passport) is sufficient for enrollment.
2. **MoEST No Objection Certificate (NOC):** Nepali students apply online at https://noc.moest.gov.np (Ministry of Education, Science and Technology, Bhaktapur) before remitting tuition fees in INR via Nepali commercial banks or sitting for professional council licensing exams (NEC, NMC, NPC, NNC).
3. **Tribhuvan University (TU) Equivalence:** Degrees from Indian universities recognized by the University Grants Commission (UGC) of India and member institutions of the Association of Indian Universities (AIU) are eligible for academic equivalence from the Curriculum Development Centre (CDC), Tribhuvan University, Kirtipur.
4. **SAARC Quota Fee Waivers:** Leading Indian private and deemed universities offer 20% to 50% annual tuition fee waivers for Nepali students based on NEB Class 12 (+2) GPA (GPA 3.60+ -> up to 50% waiver; GPA 3.20–3.59 -> 35% waiver; GPA 2.80–3.19 -> 20%–25% waiver).
5. **Official Contact Desk:** Adarshnagar, Birgunj, Nepal | WhatsApp & Counseling: +977 9805007407 / +977 9829275634 | Web: ${cleanOrigin}
`;
}
