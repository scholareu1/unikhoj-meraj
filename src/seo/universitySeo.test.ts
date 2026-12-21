import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateUniversitySlug,
  generateScholarshipSlug,
  buildUniversitySeoPath,
  buildUniversitySeoUrl,
  buildScholarshipSeoPath,
  extractUniversitySlugFromPathname,
  extractScholarshipSlugFromPathname,
  findUniversityBySlugOrId,
  generateMetadata,
  generateScholarshipMetadata,
  generateCompareMetadata,
  generateUniversityJsonLd,
  generateUniversityFaqJsonLd,
  generateScholarshipFaqJsonLd,
  buildUniversitySsrGeoHtmlSnapshot,
  injectSeoIntoHtmlTemplate
} from './universitySeo.ts';
import { generateSitemapEntries, renderSitemapXml } from './sitemap.ts';
import {
  robots,
  renderRobotsTxt,
  AI_ANSWER_ENGINE_BOTS,
  resolveLegacyRedirectUrl,
  getHamburgerStaggerDelays
} from './robots.ts';
import { renderLlmsTxt } from './llmsTxt.ts';
import type { University, Scholarship } from '../types/index.ts';

const SAMPLE_UNIVERSITY: University = {
  id: 'supa-98123-random',
  name: 'Graphic Era Hill University',
  shortName: 'GEHU',
  slug: 'supa-98123-random',
  city: 'Dehradun',
  state: 'Uttarakhand',
  country: 'India',
  established: 2011,
  type: 'Private University',
  nirfRanking: 65,
  naacGrade: 'A+',
  logoUrl: 'https://www.gehu.ac.in/logo.png',
  bannerUrl: 'https://images.unsplash.com/photo-1562774053-701939374585?w=1200',
  campusSize: '85 Acres',
  officialWebsite: 'https://www.gehu.ac.in',
  verifiedStatus: true,
  verifiedDate: '2026-03-15',
  overview: 'Graphic Era Hill University in Dehradun offers B.Tech, BBA, BCA, and MBA programs for Nepali students.',
  courses: [
    {
      id: 'gehu-btech-cse',
      name: 'B.Tech Computer Science & Engineering',
      degree: 'B.Tech',
      stream: 'Engineering & Tech',
      duration: '4 Years',
      annualTuitionINR: 165000,
      eligibility: 'NEB +2 Science (PCM) with min 55%',
      minPercentageNEB: 55,
      scholarshipUpTo: 'Up to 50% SAARC Merit Waiver'
    },
    {
      id: 'gehu-bba',
      name: 'Bachelor of Business Administration (BBA)',
      degree: 'BBA',
      stream: 'Management',
      duration: '3 Years',
      annualTuitionINR: 110000,
      eligibility: 'NEB +2 with min 50%',
      minPercentageNEB: 50,
      scholarshipUpTo: 'Up to 35% SAARC Merit Waiver'
    }
  ],
  hostelFeesAnnualINR: {
    nonAc: 85000,
    ac: 115000
  },
  messDetails: 'North Indian & Nepali Dal-Bhat style 3-time mess',
  scholarshipsAvailable: ['SAARC Student Merit Tuition Waiver (Up to 50%)'],
  placementStats: {
    averagePackageLPA: 7.5,
    highestPackageLPA: 44.0,
    placementRatePercent: 92,
    topRecruiters: ['Amazon', 'Microsoft', 'TCS']
  },
  nepalSupport: {
    internationalDesk: true,
    nepaliStudentCount: 320,
    nepaliAssociation: 'GEHU Nepali Students Society',
    equivalenceSupport: true,
    borderPickupAvailable: true
  },
  admissionDeadlines: {
    session: '2026-2027 Intake',
    deadlineDate: '2026-07-31',
    isOngoing: true
  },
  facilities: ['Wi-Fi Campus', 'Central Library', 'Hostels'],
  isSampleData: false,
  dataSource: 'Supabase Live Directory (2026)'
};

const SAMPLE_SCHOLARSHIP: Scholarship = {
  id: 'sch-compex-2026',
  title: 'COMPEX Scholarship Scheme (Embassy of India, Kathmandu)',
  provider: 'Embassy of India, Kathmandu',
  type: 'Embassy of India Scheme',
  country: 'India',
  coverage: 'Full Tuition + Living + Stipend',
  fundingAmount: '100% Tuition Fee Waiver + Hostel Allowance in INR',
  eligibleNationalities: ['Nepali'],
  eligibleCourses: ['B.Tech', 'B.Pharm', 'B.Sc Agriculture'],
  applicationOpeningDate: '2026-04-01',
  applicationClosingDate: '2026-06-30',
  deadline: '2026-06-30',
  status: 'Open',
  description: 'Full scholarship by the Embassy of India in Kathmandu for Nepali students pursuing B.Tech, B.Pharm, and B.Sc Agriculture in India.',
  eligibilityCriteria: ['Nepali citizen with NEB +2 Science (PCM/PCB) min 60%'],
  requiredDocuments: ['Nepali Citizenship Certificate (Nagarikta)', 'NEB +2 Transcript'],
  officialLink: 'https://www.indembkathmandu.gov.in',
  officialSource: 'Embassy of India Kathmandu',
  isSampleData: false,
  verifiedDate: '2026-03-10'
};

test('1. Clean SEO-Friendly URLs: generateUniversitySlug & generateScholarshipSlug produce semantic URLs', () => {
  assert.equal(generateUniversitySlug(SAMPLE_UNIVERSITY), 'graphic-era-hill-university');
  assert.equal(buildUniversitySeoPath(SAMPLE_UNIVERSITY), '/university/graphic-era-hill-university');
  assert.equal(
    buildUniversitySeoUrl(SAMPLE_UNIVERSITY, 'https://unikhoj.com'),
    'https://unikhoj.com/university/graphic-era-hill-university'
  );

  // Strip parenthetical campus codes cleanly
  const vitSlug = generateUniversitySlug({
    id: 'uni-vit-1',
    name: 'Vellore Institute of Technology (VIT)'
  });
  assert.equal(vitSlug, 'vellore-institute-of-technology');

  // Extract slug from pathname and resolve university
  assert.equal(
    extractUniversitySlugFromPathname('/university/graphic-era-hill-university'),
    'graphic-era-hill-university'
  );
  const found = findUniversityBySlugOrId([SAMPLE_UNIVERSITY], 'graphic-era-hill-university');
  assert.ok(found);
  assert.equal(found.name, 'Graphic Era Hill University');

  // Scholarship slug & path
  const schSlug = generateScholarshipSlug(SAMPLE_SCHOLARSHIP);
  assert.equal(schSlug, 'compex-scholarship-scheme');
  assert.equal(buildScholarshipSeoPath(SAMPLE_SCHOLARSHIP), '/scholarship/compex-scholarship-scheme');
  assert.equal(
    extractScholarshipSlugFromPathname('/scholarship/compex-scholarship-scheme'),
    'compex-scholarship-scheme'
  );
});

test('2. Dynamic SEO Metadata: formats university, scholarship, and comparison metadata for Nepali student intent', () => {
  const meta = generateMetadata({
    university: SAMPLE_UNIVERSITY,
    baseOrigin: 'https://unikhoj.com'
  });

  assert.equal(
    meta.title,
    'Graphic Era Hill University Fees, SAARC Scholarship & Admission for Nepali Students | UniKhoj'
  );
  assert.ok(meta.description.includes('Graphic Era Hill University (Dehradun, Uttarakhand)'));
  assert.ok(meta.description.includes('₹1,10,000'));
  assert.ok(meta.description.length <= 160);
  assert.equal(meta.canonicalUrl, 'https://unikhoj.com/university/graphic-era-hill-university');
  assert.equal(meta.openGraph.url, 'https://unikhoj.com/university/graphic-era-hill-university');
  assert.equal(meta.openGraph.title, meta.title);
  assert.equal(meta.twitter.card, 'summary_large_image');

  const schMeta = generateScholarshipMetadata(SAMPLE_SCHOLARSHIP, 'https://unikhoj.com');
  assert.ok(schMeta.title.includes('COMPEX Scholarship Scheme'));
  assert.equal(schMeta.canonicalUrl, 'https://unikhoj.com/scholarship/compex-scholarship-scheme');

  const cmpMeta = generateCompareMetadata([SAMPLE_UNIVERSITY], 'https://unikhoj.com');
  assert.ok(cmpMeta.title.includes('GEHU') || cmpMeta.title.includes('Graphic Era Hill University'));
  assert.ok(cmpMeta.canonicalUrl.startsWith('https://unikhoj.com/compare'));
});

test('3. Rich Structured Data (JSON-LD) & SSR GEO Snapshot: injects CollegeOrUniversity, EducationalOccupationalProgram, Review & FAQPage', () => {
  const meta = generateMetadata({
    university: SAMPLE_UNIVERSITY,
    baseOrigin: 'https://unikhoj.com'
  });
  const jsonLd = generateUniversityJsonLd(SAMPLE_UNIVERSITY, 'https://unikhoj.com');
  const faqJsonLd = generateUniversityFaqJsonLd(SAMPLE_UNIVERSITY);
  const ssrSnapshot = buildUniversitySsrGeoHtmlSnapshot(SAMPLE_UNIVERSITY);

  assert.equal(jsonLd['@context'], 'https://schema.org');
  assert.deepEqual(jsonLd['@type'], ['CollegeOrUniversity', 'EducationalOrganization']);
  assert.equal(jsonLd.name, 'Graphic Era Hill University');
  assert.equal(jsonLd.address.addressLocality, 'Dehradun');
  assert.equal(jsonLd.address.addressRegion, 'Uttarakhand');
  assert.equal(jsonLd.address.addressCountry, 'IN');
  assert.equal(jsonLd.priceRange, '₹1,10,000 – ₹1,65,000 / year');
  assert.equal(jsonLd.aggregateRating.ratingValue, '4.6');
  assert.equal(jsonLd.aggregateRating.ratingCount, '320');

  // Verify EducationalOccupationalProgram offers & INR currency
  assert.equal(jsonLd.hasOfferCatalog.itemListElement.length, 2);
  assert.equal(jsonLd.hasOfferCatalog.itemListElement[0]['@type'], 'EducationalOccupationalProgram');
  assert.equal(jsonLd.hasOfferCatalog.itemListElement[0].offers.priceCurrency, 'INR');
  assert.equal(jsonLd.hasOfferCatalog.itemListElement[0].offers.price, '165000');

  // Verify verified student Review schema
  assert.ok(jsonLd.review.length >= 2);
  assert.equal(jsonLd.review[0]['@type'], 'Review');

  // Verify FAQPage JSON-LD schema for university & scholarship
  assert.equal(faqJsonLd['@type'], 'FAQPage');
  assert.ok(faqJsonLd.mainEntity.length >= 4);
  assert.ok(
    faqJsonLd.mainEntity.some((q) =>
      q.name.includes('Is NOC required for Graphic Era Hill University for Nepali students?')
    )
  );

  const schFaqJsonLd = generateScholarshipFaqJsonLd(SAMPLE_SCHOLARSHIP);
  assert.equal(schFaqJsonLd['@type'], 'FAQPage');
  assert.ok(schFaqJsonLd.mainEntity.length >= 3);

  const sampleHtml = `<!doctype html><html><head><title>Default</title><meta name="description" content="Default" /><meta property="og:title" content="Default" /><meta property="og:description" content="Default" /></head><body><div id="root"></div></body></html>`;
  const injected = injectSeoIntoHtmlTemplate(sampleHtml, meta, jsonLd, faqJsonLd, ssrSnapshot);

  assert.ok(injected.includes('<title>Graphic Era Hill University Fees, SAARC Scholarship &amp; Admission for Nepali Students | UniKhoj</title>'));
  assert.ok(injected.includes('<link rel="canonical" href="https://unikhoj.com/university/graphic-era-hill-university" />'));
  assert.ok(injected.includes('"@type":["CollegeOrUniversity","EducationalOrganization"]'));
  assert.ok(injected.includes('"@type":"EducationalOccupationalProgram"'));
  assert.ok(injected.includes('"@type":"FAQPage"'));
  assert.ok(injected.includes('id="unikhoj-ssr-geo-snapshot"'));
});

test('4. AI-Crawler Discovery (/llms.txt), Robots.txt & Dynamic Sitemap (/sitemap.xml)', () => {
  const entries = generateSitemapEntries(
    [SAMPLE_UNIVERSITY],
    'https://unikhoj.com',
    [SAMPLE_SCHOLARSHIP]
  );
  const uniEntry = entries.find((e) => e.url.endsWith('/university/graphic-era-hill-university'));
  const schEntry = entries.find((e) => e.url.endsWith('/scholarship/compex-scholarship-scheme'));
  const llmsEntry = entries.find((e) => e.url.endsWith('/llms.txt'));
  assert.ok(uniEntry, 'Expected /university/graphic-era-hill-university in sitemap');
  assert.ok(schEntry, 'Expected /scholarship/compex-scholarship-scheme in sitemap');
  assert.ok(llmsEntry, 'Expected /llms.txt in sitemap');

  const xml = renderSitemapXml(entries);
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.ok(xml.includes('<loc>https://unikhoj.com/university/graphic-era-hill-university</loc>'));
  assert.ok(xml.includes('<loc>https://unikhoj.com/scholarship/compex-scholarship-scheme</loc>'));
  assert.ok(xml.includes('<loc>https://unikhoj.com/llms.txt</loc>'));

  const robotsRule = robots('https://unikhoj.com');
  assert.ok(robotsRule.rules.allow.includes('/llms.txt'));
  assert.ok(Array.isArray(robotsRule.aiCrawlerRules));
  assert.ok(AI_ANSWER_ENGINE_BOTS.includes('GPTBot'));
  assert.ok(AI_ANSWER_ENGINE_BOTS.includes('Google-Extended'));
  assert.ok(AI_ANSWER_ENGINE_BOTS.includes('PerplexityBot'));
  assert.ok(AI_ANSWER_ENGINE_BOTS.includes('ClaudeBot'));

  const txt = renderRobotsTxt('https://unikhoj.com');
  assert.ok(txt.includes('User-agent: GPTBot'));
  assert.ok(txt.includes('User-agent: PerplexityBot'));
  assert.ok(txt.includes('User-agent: ClaudeBot'));
  assert.ok(txt.includes('Allow: /llms.txt'));
  assert.ok(txt.includes('Allow: /university/'));
  assert.ok(txt.includes('Disallow: /account'));
  assert.ok(txt.includes('Sitemap: https://unikhoj.com/sitemap.xml'));

  const llmsTxt = renderLlmsTxt('https://unikhoj.com', [SAMPLE_UNIVERSITY], [SAMPLE_SCHOLARSHIP]);
  assert.ok(llmsTxt.includes('# UniKhoj'));
  assert.ok(llmsTxt.includes('https://unikhoj.com/university/graphic-era-hill-university'));
  assert.ok(llmsTxt.includes('https://unikhoj.com/scholarship/compex-scholarship-scheme'));
  assert.ok(llmsTxt.includes('noc.moest.gov.np'));
});

test('5. Legacy URL 301 Redirects, Googlebot/Bingbot Access & Hamburger 40ms Follow-Through Stagger Timing', () => {
  assert.equal(resolveLegacyRedirectUrl('/colleges'), '/universities');
  assert.equal(resolveLegacyRedirectUrl('/college/vit-vellore'), '/university/vit-vellore');
  assert.equal(resolveLegacyRedirectUrl('/match'), '/unimatch');
  assert.equal(resolveLegacyRedirectUrl('/cws'), '/connect');
  assert.equal(resolveLegacyRedirectUrl('/track'), '/admission');
  assert.equal(resolveLegacyRedirectUrl('/universities'), null);

  const txt = renderRobotsTxt('https://unikhoj.com');
  assert.ok(txt.includes('User-agent: Googlebot'));
  assert.ok(txt.includes('User-agent: Bingbot'));

  const openDelays = getHamburgerStaggerDelays(9, true, 40);
  assert.deepEqual(openDelays, [0, 40, 80, 120, 160, 200, 240, 280, 320]);

  const closedDelays = getHamburgerStaggerDelays(9, false, 40);
  assert.deepEqual(closedDelays, [0, 0, 0, 0, 0, 0, 0, 0, 0]);
});


