import type { University } from '../types/index.ts';

export type SupportedCountryCode =
  | 'IN'
  | 'AU'
  | 'GB'
  | 'US'
  | 'CA'
  | 'DE'
  | 'KR'
  | 'JP'
  | 'FR'
  | 'NZ'
  | 'IE'
  | 'CN'
  | 'AE'
  | 'NL'
  | 'IT'
  | 'SG'
  | 'FI'
  | 'DK'
  | 'SE'
  | 'CH'
  | 'MY'
  | 'PL'
  | 'MT'
  | 'CY'
  | 'ES'
  | 'HU'
  | 'NO';

export interface CountryCatalogEntry {
  code: SupportedCountryCode;
  id: string;
  name: string;
  fullName: string;
  currency: 'INR' | 'USD';
  currencySymbol: '₹' | '$';
  rankingType: 'NIRF' | 'QS';
  intakeText: string;
  regionLabel: string; // e.g., "State" for India/USA, "Region / Province" for others
  status: 'active';
  isIndia: boolean;
  displayOrder: number;
  highlightTag: string;
}

export const COUNTRY_CATALOG: CountryCatalogEntry[] = [
  {
    code: 'IN',
    id: 'india',
    name: 'India',
    fullName: 'India',
    currency: 'INR',
    currencySymbol: '₹',
    rankingType: 'NIRF',
    intakeText: '2027-2028 Intake Open',
    regionLabel: 'State',
    status: 'active',
    isIndia: true,
    displayOrder: 0,
    highlightTag: 'No Visa • SAARC Quota'
  },
  {
    code: 'US',
    id: 'usa',
    name: 'USA',
    fullName: 'United States',
    currency: 'USD',
    currencySymbol: '$',
    rankingType: 'QS',
    intakeText: 'Fall & Spring Intakes',
    regionLabel: 'State',
    status: 'active',
    isIndia: false,
    displayOrder: 1,
    highlightTag: 'STEM OPT & Scholarships'
  },
  {
    code: 'GB',
    id: 'uk',
    name: 'UK',
    fullName: 'United Kingdom',
    currency: 'USD',
    currencySymbol: '$',
    rankingType: 'QS',
    intakeText: 'Sep & Jan Intakes',
    regionLabel: 'Region',
    status: 'active',
    isIndia: false,
    displayOrder: 2,
    highlightTag: 'Russell Group & Graduate Route'
  },
  {
    code: 'CA',
    id: 'canada',
    name: 'Canada',
    fullName: 'Canada',
    currency: 'USD',
    currencySymbol: '$',
    rankingType: 'QS',
    intakeText: 'Fall & Winter Intakes',
    regionLabel: 'Province',
    status: 'active',
    isIndia: false,
    displayOrder: 3,
    highlightTag: 'PGWP & Co-op Programs'
  },
  {
    code: 'AU',
    id: 'australia',
    name: 'Australia',
    fullName: 'Australia',
    currency: 'USD',
    currencySymbol: '$',
    rankingType: 'QS',
    intakeText: 'Feb & Jul Intakes',
    regionLabel: 'State',
    status: 'active',
    isIndia: false,
    displayOrder: 4,
    highlightTag: 'Group of Eight & Post-Study Work'
  },
  {
    code: 'DE',
    id: 'germany',
    name: 'Germany',
    fullName: 'Germany',
    currency: 'USD',
    currencySymbol: '$',
    rankingType: 'QS',
    intakeText: 'Winter & Summer',
    regionLabel: 'State',
    status: 'active',
    isIndia: false,
    displayOrder: 5,
    highlightTag: 'Low Tuition Public Universities'
  },
  {
    code: 'SG',
    id: 'singapore',
    name: 'Singapore',
    fullName: 'Singapore',
    currency: 'USD',
    currencySymbol: '$',
    rankingType: 'QS',
    intakeText: 'Aug & Jan Intakes',
    regionLabel: 'District',
    status: 'active',
    isIndia: false,
    displayOrder: 6,
    highlightTag: 'Asia Global Innovation Hub'
  },
  {
    code: 'IE',
    id: 'ireland',
    name: 'Ireland',
    fullName: 'Ireland',
    currency: 'USD',
    currencySymbol: '$',
    rankingType: 'QS',
    intakeText: 'Sep & Jan Intakes',
    regionLabel: 'County',
    status: 'active',
    isIndia: false,
    displayOrder: 7,
    highlightTag: 'EU Tech HQ & 2-Yr Stay Back'
  },
  {
    code: 'NZ',
    id: 'new-zealand',
    name: 'New Zealand',
    fullName: 'New Zealand',
    currency: 'USD',
    currencySymbol: '$',
    rankingType: 'QS',
    intakeText: 'Feb & Jul Intakes',
    regionLabel: 'Region',
    status: 'active',
    isIndia: false,
    displayOrder: 8,
    highlightTag: 'Safe Campus & Work Rights'
  },
  {
    code: 'NL',
    id: 'netherlands',
    name: 'Netherlands',
    fullName: 'Netherlands',
    currency: 'USD',
    currencySymbol: '$',
    rankingType: 'QS',
    intakeText: 'Sep & Feb Intakes',
    regionLabel: 'Province',
    status: 'active',
    isIndia: false,
    displayOrder: 9,
    highlightTag: 'English-Taught Research Unis'
  },
  {
    code: 'FR',
    id: 'france',
    name: 'France',
    fullName: 'France',
    currency: 'USD',
    currencySymbol: '$',
    rankingType: 'QS',
    intakeText: 'Sep & Spring Intakes',
    regionLabel: 'Region',
    status: 'active',
    isIndia: false,
    displayOrder: 10,
    highlightTag: 'Grandes Ecoles & Subsidies'
  },
  {
    code: 'JP',
    id: 'japan',
    name: 'Japan',
    fullName: 'Japan',
    currency: 'USD',
    currencySymbol: '$',
    rankingType: 'QS',
    intakeText: 'Apr & Oct Intakes',
    regionLabel: 'Prefecture',
    status: 'active',
    isIndia: false,
    displayOrder: 11,
    highlightTag: 'MEXT & Research Scholarships'
  },
  {
    code: 'KR',
    id: 'south-korea',
    name: 'South Korea',
    fullName: 'South Korea',
    currency: 'USD',
    currencySymbol: '$',
    rankingType: 'QS',
    intakeText: 'Mar & Sep Intakes',
    regionLabel: 'Region',
    status: 'active',
    isIndia: false,
    displayOrder: 12,
    highlightTag: 'GKS Scholarships & Tech Hub'
  },
  {
    code: 'CN',
    id: 'china',
    name: 'China',
    fullName: 'China',
    currency: 'USD',
    currencySymbol: '$',
    rankingType: 'QS',
    intakeText: 'Sep & Mar Intakes',
    regionLabel: 'Province',
    status: 'active',
    isIndia: false,
    displayOrder: 13,
    highlightTag: 'CSC Grants & C9 League'
  },
  {
    code: 'IT',
    id: 'italy',
    name: 'Italy',
    fullName: 'Italy',
    currency: 'USD',
    currencySymbol: '$',
    rankingType: 'QS',
    intakeText: 'Sep & Feb Intakes',
    regionLabel: 'Region',
    status: 'active',
    isIndia: false,
    displayOrder: 14,
    highlightTag: 'DSU Need-Based Scholarships'
  },
  {
    code: 'FI',
    id: 'finland',
    name: 'Finland',
    fullName: 'Finland',
    currency: 'USD',
    currencySymbol: '$',
    rankingType: 'QS',
    intakeText: 'Aug & Jan Intakes',
    regionLabel: 'Region',
    status: 'active',
    isIndia: false,
    displayOrder: 15,
    highlightTag: 'Top Education & Innovation'
  },
  {
    code: 'AE',
    id: 'uae',
    name: 'UAE',
    fullName: 'United Arab Emirates',
    currency: 'USD',
    currencySymbol: '$',
    rankingType: 'QS',
    intakeText: 'Sep, Jan & May',
    regionLabel: 'Emirate',
    status: 'active',
    isIndia: false,
    displayOrder: 16,
    highlightTag: 'Tax-Free Careers & Global Campuses'
  },
  {
    code: 'DK',
    id: 'denmark',
    name: 'Denmark',
    fullName: 'Denmark',
    currency: 'USD',
    currencySymbol: '$',
    rankingType: 'QS',
    intakeText: 'Sep & Feb Intakes',
    regionLabel: 'Region',
    status: 'active',
    isIndia: false,
    displayOrder: 17,
    highlightTag: 'IT, Business & Applied Sciences'
  },
  {
    code: 'SE',
    id: 'sweden',
    name: 'Sweden',
    fullName: 'Sweden',
    currency: 'USD',
    currencySymbol: '$',
    rankingType: 'QS',
    intakeText: 'Aug & Jan Intakes',
    regionLabel: 'Region',
    status: 'active',
    isIndia: false,
    displayOrder: 18,
    highlightTag: 'SI Scholarships & Innovation Hub'
  },
  {
    code: 'CH',
    id: 'switzerland',
    name: 'Switzerland',
    fullName: 'Switzerland',
    currency: 'USD',
    currencySymbol: '$',
    rankingType: 'QS',
    intakeText: 'Sep & Feb Intakes',
    regionLabel: 'Canton',
    status: 'active',
    isIndia: false,
    displayOrder: 19,
    highlightTag: 'Hospitality Leader & Elite STEM'
  },
  {
    code: 'MY',
    id: 'malaysia',
    name: 'Malaysia',
    fullName: 'Malaysia',
    currency: 'USD',
    currencySymbol: '$',
    rankingType: 'QS',
    intakeText: 'Feb, Jul & Oct',
    regionLabel: 'State',
    status: 'active',
    isIndia: false,
    displayOrder: 20,
    highlightTag: 'UK/AU Branch Campuses & Affordable'
  },
  {
    code: 'PL',
    id: 'poland',
    name: 'Poland',
    fullName: 'Poland',
    currency: 'USD',
    currencySymbol: '$',
    rankingType: 'QS',
    intakeText: 'Oct & Feb Intakes',
    regionLabel: 'Voivodeship',
    status: 'active',
    isIndia: false,
    displayOrder: 21,
    highlightTag: 'Budget Schengen & IT/Engineering'
  },
  {
    code: 'MT',
    id: 'malta',
    name: 'Malta',
    fullName: 'Malta',
    currency: 'USD',
    currencySymbol: '$',
    rankingType: 'QS',
    intakeText: 'Oct, Feb & May',
    regionLabel: 'Region',
    status: 'active',
    isIndia: false,
    displayOrder: 22,
    highlightTag: 'English-Speaking EU/Schengen Hub'
  },
  {
    code: 'CY',
    id: 'cyprus',
    name: 'Cyprus',
    fullName: 'Cyprus',
    currency: 'USD',
    currencySymbol: '$',
    rankingType: 'QS',
    intakeText: 'Sep & Feb Intakes',
    regionLabel: 'District',
    status: 'active',
    isIndia: false,
    displayOrder: 23,
    highlightTag: 'Affordable EU Hospitality & IT'
  },
  {
    code: 'ES',
    id: 'spain',
    name: 'Spain',
    fullName: 'Spain',
    currency: 'USD',
    currencySymbol: '$',
    rankingType: 'QS',
    intakeText: 'Sep & Feb Intakes',
    regionLabel: 'Region',
    status: 'active',
    isIndia: false,
    displayOrder: 24,
    highlightTag: 'Competitive Schengen Tuition & Biz'
  },
  {
    code: 'HU',
    id: 'hungary',
    name: 'Hungary',
    fullName: 'Hungary',
    currency: 'USD',
    currencySymbol: '$',
    rankingType: 'QS',
    intakeText: 'Sep & Feb Intakes',
    regionLabel: 'Region',
    status: 'active',
    isIndia: false,
    displayOrder: 25,
    highlightTag: 'Stipendium Hungaricum Scholarship'
  },
  {
    code: 'NO',
    id: 'norway',
    name: 'Norway',
    fullName: 'Norway',
    currency: 'USD',
    currencySymbol: '$',
    rankingType: 'QS',
    intakeText: 'Aug & Jan Intakes',
    regionLabel: 'Region',
    status: 'active',
    isIndia: false,
    displayOrder: 26,
    highlightTag: 'English Master’s & Quality of Life'
  }
];

export const INTERNATIONAL_COUNTRIES: CountryCatalogEntry[] = COUNTRY_CATALOG.filter((c) => !c.isIndia);

const COUNTRY_BY_CODE_MAP = new Map<SupportedCountryCode, CountryCatalogEntry>(
  COUNTRY_CATALOG.map((c) => [c.code, c])
);

const COUNTRY_ALIAS_MAP: Record<string, SupportedCountryCode> = {
  in: 'IN',
  ind: 'IN',
  india: 'IN',
  au: 'AU',
  aus: 'AU',
  australia: 'AU',
  gb: 'GB',
  gbr: 'GB',
  uk: 'GB',
  'united kingdom': 'GB',
  england: 'GB',
  scotland: 'GB',
  wales: 'GB',
  britain: 'GB',
  us: 'US',
  usa: 'US',
  'united states': 'US',
  'united states of america': 'US',
  america: 'US',
  ca: 'CA',
  can: 'CA',
  canada: 'CA',
  de: 'DE',
  deu: 'DE',
  germany: 'DE',
  kr: 'KR',
  kor: 'KR',
  'south korea': 'KR',
  korea: 'KR',
  'republic of korea': 'KR',
  jp: 'JP',
  jpn: 'JP',
  japan: 'JP',
  fr: 'FR',
  fra: 'FR',
  france: 'FR',
  nz: 'NZ',
  nzl: 'NZ',
  'new zealand': 'NZ',
  ie: 'IE',
  irl: 'IE',
  ireland: 'IE',
  cn: 'CN',
  chn: 'CN',
  china: 'CN',
  ae: 'AE',
  are: 'AE',
  uae: 'AE',
  'united arab emirates': 'AE',
  dubai: 'AE',
  nl: 'NL',
  nld: 'NL',
  netherlands: 'NL',
  'the netherlands': 'NL',
  holland: 'NL',
  it: 'IT',
  ita: 'IT',
  italy: 'IT',
  sg: 'SG',
  sgp: 'SG',
  singapore: 'SG',
  fi: 'FI',
  fin: 'FI',
  finland: 'FI',
  dk: 'DK',
  dnk: 'DK',
  denmark: 'DK',
  se: 'SE',
  swe: 'SE',
  sweden: 'SE',
  ch: 'CH',
  che: 'CH',
  switzerland: 'CH',
  swiss: 'CH',
  my: 'MY',
  mys: 'MY',
  malaysia: 'MY',
  pl: 'PL',
  pol: 'PL',
  poland: 'PL',
  mt: 'MT',
  mlt: 'MT',
  malta: 'MT',
  cy: 'CY',
  cyp: 'CY',
  cyprus: 'CY',
  es: 'ES',
  esp: 'ES',
  spain: 'ES',
  hu: 'HU',
  hun: 'HU',
  hungary: 'HU',
  no: 'NO',
  nor: 'NO',
  norway: 'NO'
};

export function normalizeCountryCode(raw?: string | null): SupportedCountryCode {
  if (!raw) return 'IN';
  const key = String(raw).trim().toLowerCase().replace(/[-_]+/g, ' ');
  return COUNTRY_ALIAS_MAP[key] || 'IN';
}

export function resolveUniversityCountryCode(
  university?: Partial<Pick<University, 'countryCode' | 'countryName' | 'country' | 'id'>> | null
): SupportedCountryCode {
  if (!university) return 'IN';
  if (university.countryCode) {
    return normalizeCountryCode(university.countryCode);
  }
  if (university.countryName) {
    return normalizeCountryCode(university.countryName);
  }
  if (university.country) {
    return normalizeCountryCode(university.country);
  }
  // Safe fallback for intl-{cc}-* IDs
  const idMatch = String(university.id || '').match(/^intl-([a-z]{2})-/i);
  if (idMatch) {
    return normalizeCountryCode(idMatch[1]);
  }
  return 'IN';
}

export function getCountryByCode(code?: string | null): CountryCatalogEntry {
  const normalized = normalizeCountryCode(code);
  return COUNTRY_BY_CODE_MAP.get(normalized) || COUNTRY_CATALOG[0];
}

export function isIndiaCountry(
  codeOrUni?: string | Partial<Pick<University, 'countryCode' | 'countryName' | 'country' | 'id'>> | null
): boolean {
  if (!codeOrUni) return true;
  if (typeof codeOrUni === 'string') {
    return normalizeCountryCode(codeOrUni) === 'IN';
  }
  return resolveUniversityCountryCode(codeOrUni) === 'IN';
}

export function parseNumericRankValue(raw?: string | number | null): number {
  if (raw === null || raw === undefined) return 999999;
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return raw;
  const s = String(raw).trim();
  if (!s) return 999999;
  const hashMatch = s.match(/#\s*(\d{1,5})/);
  if (hashMatch) return Number(hashMatch[1]);
  const firstNum = s.match(/(\d{1,5})/);
  if (firstNum) return Number(firstNum[1]);
  return 999999;
}

export function formatRankingBadge(university?: Partial<University> | null): string | null {
  if (!university) return null;
  const cc = resolveUniversityCountryCode(university);
  const isIndia = cc === 'IN';
  const rankingType = university.rankingType || (isIndia ? 'NIRF' : 'QS');
  const rawVal = university.rankingValue ?? university.nirfRanking;
  if (rawVal === null || rawVal === undefined || String(rawVal).trim() === '') return null;
  const strVal = String(rawVal).trim();

  if (isIndia) {
    if (/^nirf/i.test(strVal)) return strVal;
    if (/^#?\d+(-\d+)?$/.test(strVal)) {
      return `NIRF #${strVal.replace(/^#/, '')}`;
    }
    return strVal;
  }

  // International QS ranking badge
  const prefix = rankingType === 'NIRF' ? 'QS' : rankingType;
  if (/^(qs|the|arwu)\b/i.test(strVal)) return strVal;
  if (/^#?\d+(-\d+)?$/.test(strVal)) {
    return `${prefix} #${strVal.replace(/^#/, '')}`;
  }
  return `${prefix} ${strVal}`;
}

export function formatUsdAmount(amount?: number | null): string {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) return '$0';
  return `$${Math.round(amount).toLocaleString('en-US')}`;
}

export function formatYearlyFeeDisplayUSD(university?: Partial<University> | null): string {
  if (!university) return 'Contact for Fee';
  if (university.yearlyFeeDisplay && String(university.yearlyFeeDisplay).trim()) {
    return String(university.yearlyFeeDisplay).trim();
  }
  const min = typeof university.yearlyFeeMin === 'number' && university.yearlyFeeMin > 0 ? university.yearlyFeeMin : 0;
  const max = typeof university.yearlyFeeMax === 'number' && university.yearlyFeeMax > 0 ? university.yearlyFeeMax : 0;
  if (min > 0 && max > min) {
    return `${formatUsdAmount(min)} - ${formatUsdAmount(max)} / yr`;
  }
  if (min > 0) {
    return `${formatUsdAmount(min)} / yr`;
  }
  if (university.tuitionFeeText && String(university.tuitionFeeText).trim()) {
    return String(university.tuitionFeeText).trim();
  }
  const firstCourseUsd = university.courses?.[0]?.annualTuitionUSD;
  if (typeof firstCourseUsd === 'number' && firstCourseUsd > 0) {
    return `${formatUsdAmount(firstCourseUsd)} / yr`;
  }
  return 'Fee on Request';
}

export function filterUniversitiesByCountry(
  universities: University[],
  countryCode: string
): University[] {
  const target = normalizeCountryCode(countryCode);
  return universities.filter((u) => resolveUniversityCountryCode(u) === target);
}

export function getCountryUniversityCounts(
  universities: University[],
  options?: { publishedOnly?: boolean }
): Record<SupportedCountryCode, number> {
  const counts = Object.fromEntries(COUNTRY_CATALOG.map((c) => [c.code, 0])) as Record<
    SupportedCountryCode,
    number
  >;
  const publishedOnly = options?.publishedOnly !== false;
  for (const u of universities) {
    if (!u) continue;
    if (publishedOnly && u.publishStatus && u.publishStatus !== 'published') continue;
    const cc = resolveUniversityCountryCode(u);
    counts[cc] = (counts[cc] || 0) + 1;
  }
  return counts;
}

export function formatCountryCountLabel(code: SupportedCountryCode, count: number): string {
  if (code === 'IN') {
    const floored = count >= 750 ? Math.floor(count / 50) * 50 : count;
    return `${floored}+ Universities`;
  }
  if (count >= 10) return `${count}+ Universities`;
  if (count === 1) return '1 University';
  return `${count} Universities`;
}

export function sortUniversitiesByCountryRank(
  universities: University[],
  countryCode?: string
): University[] {
  const isIntl = countryCode ? normalizeCountryCode(countryCode) !== 'IN' : false;
  return [...universities].sort((a, b) => {
    const aFeat = a.isFeatured ? 1 : 0;
    const bFeat = b.isFeatured ? 1 : 0;
    if (aFeat !== bFeat) return bFeat - aFeat;
    if (aFeat && bFeat) {
      const aPrio = a.featuredPriority ?? 9999;
      const bPrio = b.featuredPriority ?? 9999;
      if (aPrio !== bPrio) return aPrio - bPrio;
    }
    const aRank = parseNumericRankValue(a.rankingValue ?? a.nirfRanking);
    const bRank = parseNumericRankValue(b.rankingValue ?? b.nirfRanking);
    if (aRank !== bRank) return aRank - bRank;
    if (isIntl) {
      const aFee = a.yearlyFeeMin ?? Number.MAX_SAFE_INTEGER;
      const bFee = b.yearlyFeeMin ?? Number.MAX_SAFE_INTEGER;
      if (aFee !== bFee) return aFee - bFee;
    }
    return String(a.name || '').localeCompare(String(b.name || ''));
  });
}

export const INTERNATIONAL_FOOTER_CTA_COPY =
  'More universities being added regularly — Need a specific university? Apply or request counseling.';
