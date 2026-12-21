/**
 * Central Technical SEO & GEO (Generative Engine Optimization) constants,
 * 2027 high-intent FAQs (strictly 40–50 words per answer for direct AI citation),
 * and structured JSON-LD schema builders (`Organization`, `WebSite`, `FAQPage`).
 */

export const SEO_LAST_UPDATED_LABEL = 'Last Updated: December 2026';
export const SEO_DATE_MODIFIED_ISO = '2026-12-12';
export const SEO_ADMISSION_YEAR = '2027';

export interface GeoFaqItem {
  id: string;
  question: string;
  answer: string;
  category: string;
}

/**
 * 6 high-intent Nepali student 2027 admission FAQs.
 * Every answer is crafted in a direct, factual 40–50 word format for verbatim AI engine citation.
 */
export const HOME_GEO_FAQS_2027: GeoFaqItem[] = [
  {
    id: 'faq-scholarships-2027',
    category: 'Scholarships',
    question: 'How can Nepali students get scholarships in India in 2027?',
    answer:
      'Nepali students can secure 2027 Indian scholarships through three main pathways: the Embassy of India COMPEX exam, the 100% funded ICCR A2A portal, and direct SAARC merit waivers. Most NAAC A+ and A++ universities grant 20% to 50% annual tuition waivers based directly on NEB +2 GPA.'
  },
  {
    id: 'faq-btech-budget-2027',
    category: 'Budget & Fees',
    question: 'What is the minimum budget for B.Tech in India for Nepali students?',
    answer:
      'After SAARC merit scholarships, Nepali students can complete a four-year B.Tech degree in India starting from ₹1,00,000 to ₹1,80,000 per year in tuition at accredited universities. Adding on-campus hostel and three-time mess meals typically brings the total realistic annual living and study budget to ₹2.2–₹3.5 lakh INR.'
  },
  {
    id: 'faq-neet-jee-2027',
    category: 'Entrance Exams',
    question: 'Do Nepali students need NEET or JEE for Indian universities?',
    answer:
      'For B.Tech, BBA, BCA, and B.Pharm at most private and deemed Indian universities, Nepali students do not need JEE and can enroll directly using NEB +2 marks under the SAARC quota. However, NEET-UG qualification is strictly mandatory for MBBS and BDS admissions in India, plus Nepal Medical Council eligibility.'
  },
  {
    id: 'faq-visa-noc-2027',
    category: 'Visa & NOC',
    question: 'Do Nepali students need a student visa or NOC to study in India in 2027?',
    answer:
      'Under the 1950 Indo-Nepal Treaty, Nepali citizens never need a student visa to study at Indian universities; a valid Citizenship Certificate or Passport suffices. However, obtaining an online No Objection Certificate (NOC) from Nepal’s Ministry of Education (noc.moest.gov.np) is essential for INR bank remittances and degree equivalence.'
  },
  {
    id: 'faq-equivalence-recognition',
    category: 'Recognition',
    question: 'Are Indian B.Tech and MBBS degrees recognized in Nepal by TU, NEC, and NMC?',
    answer:
      'Yes, degrees from Indian universities approved by India’s UGC, AICTE, or NMC and listed under the Association of Indian Universities (AIU) qualify for Tribhuvan University (TU) equivalence. Graduates can then sit for licensing exams conducted by the Nepal Engineering Council (NEC), Nepal Medical Council (NMC), or Nepal Pharmacy Council.'
  },
  {
    id: 'faq-admissions-timeline-2027',
    category: 'Admissions',
    question: 'When do 2027 Indian university admissions open for Nepali NEB +2 students?',
    answer:
      'Applications for the 2027 Indian university intake open between December 2026 and April 2027 for early SAARC scholarship seats, with final merit counseling running through July 2027. Nepali Class 12 students can apply provisionally using Class 11 marksheets to lock higher tuition waivers before NEB board results publish.'
  }
];

export function countWords(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

export function buildHomeFaqJsonLd(baseOrigin = 'https://unikhoj.com') {
  const cleanOrigin = (baseOrigin || 'https://unikhoj.com').replace(/\/$/, '');
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    '@id': `${cleanOrigin}/#faq`,
    dateModified: SEO_DATE_MODIFIED_ISO,
    mainEntity: HOME_GEO_FAQS_2027.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer
      }
    }))
  };
}

export function buildPlatformKnowledgeGraphJsonLd(baseOrigin = 'https://unikhoj.com') {
  const cleanOrigin = (baseOrigin || 'https://unikhoj.com').replace(/\/$/, '');
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${cleanOrigin}/#website`,
        name: 'UniKhoj',
        alternateName: ['UniKhoj Nepal', 'unikhoj.com'],
        url: `${cleanOrigin}/`,
        inLanguage: 'en',
        dateModified: SEO_DATE_MODIFIED_ISO,
        description:
          'Discover 790+ best Indian universities for Nepali students in 2027, compare B.Tech & MBBS fees in INR, explore India scholarships (COMPEX, ICCR, SAARC), and match via UniMatch.',
        potentialAction: {
          '@type': 'SearchAction',
          target: `${cleanOrigin}/universities?q={search_term_string}`,
          'query-input': 'required name=search_term_string'
        }
      },
      {
        '@type': ['Organization', 'EducationalOrganization', 'LocalBusiness'],
        '@id': `${cleanOrigin}/#organization`,
        name: 'UniKhoj',
        alternateName: 'UniKhoj Nepal — Birgunj Head Office',
        url: cleanOrigin,
        logo: `${cleanOrigin}/pwa-512x512.png`,
        image: `${cleanOrigin}/og-banner.png`,
        description:
          'Authoritative educational platform and zero-fee counseling hub helping students from Nepal discover, compare, and apply to 790+ verified Indian universities and 2027 SAARC scholarships.',
        slogan: 'One Dream | One Journey | One Khoj',
        telephone: '+977-9805007407',
        email: 'unikhoj.hq@gmail.com',
        sameAs: [
          'https://wa.me/9779805007407',
          'https://www.facebook.com/share/19Ehzz7jUK/',
          'https://www.linkedin.com/in/uni-khoj-254336457',
          'https://x.com/unikhoj',
          'https://www.instagram.com/unikhoj',
          'https://www.tiktok.com/@unikhoj3'
        ],
        priceRange: 'Free Counseling',
        address: {
          '@type': 'PostalAddress',
          streetAddress: 'Adarshnagar',
          addressLocality: 'Birgunj',
          addressRegion: 'Madhesh Province',
          postalCode: '44300',
          addressCountry: 'NP'
        },
        geo: {
          '@type': 'GeoCoordinates',
          latitude: 27.0104,
          longitude: 84.877
        },
        areaServed: ['Nepal', 'India'],
        knowsAbout: [
          'Best Indian Universities for Nepali Students 2027',
          'India Scholarships for Nepali Students 2027',
          'B.Tech & MBBS Admissions India 2027',
          'COMPEX Scholarship',
          'ICCR Scholarship',
          'SAARC Merit Scholarship',
          'MoEST NOC Nepal',
          'Tribhuvan University Equivalence'
        ]
      },
      {
        '@type': 'FAQPage',
        '@id': `${cleanOrigin}/#faq`,
        dateModified: SEO_DATE_MODIFIED_ISO,
        mainEntity: HOME_GEO_FAQS_2027.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.answer
          }
        }))
      }
    ]
  };
}
