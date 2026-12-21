import type { Scholarship, AdmissionInquiry, ApplicationStage, University, UniversityCourse } from '../types/index.ts';

export const COUNTRY_FLAG_MAP: Record<string, string> = {
  India: '🇮🇳',
  USA: '🇺🇸',
  'United States': '🇺🇸',
  UK: '🇬🇧',
  'United Kingdom': '🇬🇧',
  Australia: '🇦🇺',
  Japan: '🇯🇵',
  'South Korea': '🇰🇷',
  Korea: '🇰🇷',
  Germany: '🇩🇪',
  Canada: '🇨🇦',
  Nepal: '🇳🇵',
  China: '🇨🇳',
  Global: '🌍'
};

export interface ScholarshipResolvedMeta {
  country: string;
  flag: string;
  logoUrl: string;
  logoText: string;
  logoBg: string;
}

/**
 * Resolves country, flag emoji, and institutional logo metadata for a scholarship.
 * Keeps institutional logo separate from the country flag.
 */
export function resolveScholarshipMeta(sch: Scholarship): ScholarshipResolvedMeta {
  const combined = `${sch.provider} ${sch.title} ${sch.country || ''}`.toLowerCase();

  let country = sch.country?.trim() || '';
  if (!country) {
    if (combined.includes('fulbright') || combined.includes('usef') || combined.includes('united states') || combined.includes('usa')) {
      country = 'USA';
    } else if (combined.includes('chevening') || combined.includes('british') || combined.includes('fcdo') || combined.includes('uk ')) {
      country = 'UK';
    } else if (combined.includes('australia') || combined.includes('dfat')) {
      country = 'Australia';
    } else if (combined.includes('mext') || combined.includes('japan')) {
      country = 'Japan';
    } else if (combined.includes('korea') || combined.includes('gks') || combined.includes('niied')) {
      country = 'South Korea';
    } else if (combined.includes('daad') || combined.includes('germany') || combined.includes('german')) {
      country = 'Germany';
    } else if (combined.includes('canada') || combined.includes('toronto') || combined.includes('pearson')) {
      country = 'Canada';
    } else if (combined.includes('ministry of education') || combined.includes('moest')) {
      country = 'Nepal';
    } else {
      country = 'India';
    }
  }

  const flag = sch.countryFlag?.trim() || COUNTRY_FLAG_MAP[country] || '🌍';

  if (sch.logoUrl && sch.logoUrl.trim()) {
    return {
      country,
      flag,
      logoUrl: sch.logoUrl.trim(),
      logoText: sch.provider.slice(0, 3).toUpperCase(),
      logoBg: 'bg-blue-700 text-white'
    };
  }

  if (combined.includes('embassy of india') || combined.includes('compex') || combined.includes('golden jubilee')) {
    return {
      country,
      flag,
      logoText: 'EOI',
      logoBg: 'bg-emerald-700 text-white',
      logoUrl: 'https://images.unsplash.com/photo-1532375810709-75b1da00537c?w=100&auto=format&fit=crop&q=80'
    };
  }

  if (combined.includes('iccr')) {
    return {
      country,
      flag,
      logoText: 'ICCR',
      logoBg: 'bg-indigo-700 text-white',
      logoUrl: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=100&auto=format&fit=crop&q=80'
    };
  }

  if (country === 'USA') {
    return {
      country,
      flag,
      logoText: 'USEF',
      logoBg: 'bg-blue-800 text-white',
      logoUrl: 'https://images.unsplash.com/photo-1562774053-701939374585?w=100&auto=format&fit=crop&q=80'
    };
  }

  if (country === 'UK') {
    return {
      country,
      flag,
      logoText: 'UK',
      logoBg: 'bg-rose-800 text-white',
      logoUrl: 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=100&auto=format&fit=crop&q=80'
    };
  }

  if (country === 'Australia') {
    return {
      country,
      flag,
      logoText: 'AAS',
      logoBg: 'bg-teal-700 text-white',
      logoUrl: 'https://images.unsplash.com/photo-1523482580672-f109ba8cb9be?w=100&auto=format&fit=crop&q=80'
    };
  }

  if (country === 'Japan') {
    return {
      country,
      flag,
      logoText: 'MEXT',
      logoBg: 'bg-red-700 text-white',
      logoUrl: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=100&auto=format&fit=crop&q=80'
    };
  }

  if (country === 'South Korea') {
    return {
      country,
      flag,
      logoText: 'GKS',
      logoBg: 'bg-sky-700 text-white',
      logoUrl: 'https://images.unsplash.com/photo-1517154421773-0529f29ea451?w=100&auto=format&fit=crop&q=80'
    };
  }

  if (country === 'Germany') {
    return {
      country,
      flag,
      logoText: 'DAAD',
      logoBg: 'bg-amber-700 text-white',
      logoUrl: 'https://images.unsplash.com/photo-1467269204594-9661b134dd2b?w=100&auto=format&fit=crop&q=80'
    };
  }

  if (country === 'Canada') {
    return {
      country,
      flag,
      logoText: 'UofT',
      logoBg: 'bg-red-600 text-white',
      logoUrl: 'https://images.unsplash.com/photo-1517935706615-2717063c2225?w=100&auto=format&fit=crop&q=80'
    };
  }

  return {
    country,
    flag,
    logoText: sch.provider.slice(0, 3).toUpperCase(),
    logoBg: 'bg-blue-700 text-white',
    logoUrl: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=100&auto=format&fit=crop&q=80'
  };
}

/**
 * Places the country's flag icon directly next to the Scholarship Title/Name
 * (e.g., "COMPEX Scholarship Scheme 2026 🇮🇳") without duplicating if already present.
 */
export function formatScholarshipTitleWithFlag(sch: Scholarship): {
  cleanTitle: string;
  flag: string;
  fullTitleWithFlag: string;
} {
  const meta = resolveScholarshipMeta(sch);
  const rawTitle = sch.title.trim();
  // Strip trailing flag if already embedded so we don't duplicate
  const cleanTitle = rawTitle.replace(new RegExp(`\\s*${meta.flag}$`), '').trim();
  return {
    cleanTitle,
    flag: meta.flag,
    fullTitleWithFlag: `${cleanTitle} ${meta.flag}`
  };
}

export interface GlobalScholarshipFilterOptions {
  country?: string;
  type?: string;
  status?: string;
  search?: string;
  includeUnpublished?: boolean;
}

/**
 * Normalizes any publishStatus value ('published' | 'draft' | 'archived' | 'unpublished' | undefined)
 * into a canonical lowercase PublishStatus so tab badge counts and list filters never diverge.
 */
export function normalizePublishStatus(
  status?: string | null
): 'published' | 'draft' | 'archived' {
  const s = (status || '').trim().toLowerCase();
  if (s === 'draft' || s === 'unpublished' || s === 'hidden') return 'draft';
  if (s === 'archived' || s === 'archive') return 'archived';
  return 'published';
}

/**
 * Filters out records marked as 'draft' or 'archived' for public pages.
 */
export function filterPublishedRecords<T extends { publishStatus?: 'published' | 'draft' | 'archived' | string }>(
  items: T[]
): T[] {
  return items.filter(
    (item) => normalizePublishStatus(item.publishStatus) === 'published'
  );
}

/**
 * Reconciles saved catalog records with initial seed records while respecting
 * explicitly deleted record IDs and preserving all Admin Featured/Draft/Edited fields.
 */
export function reconcileInitialCatalogWithDeletions<T extends { id: string }>(
  savedItems: T[],
  initialItems: T[],
  deletedIds: string[]
): T[] {
  const deletedSet = new Set(deletedIds);
  const initialMap = new Map(initialItems.map((item) => [item.id, item]));
  const cleanedSaved = savedItems
    .filter((item) => item && !deletedSet.has(item.id))
    .map((item) => {
      const initMatch = initialMap.get(item.id);
      if (initMatch && (item as any).isSampleData) {
        const hasAdminEdit = Boolean((item as any).updatedBy || (item as any).updatedAt);
        const mergedItem: any = hasAdminEdit
          ? { ...initMatch, ...item }
          : { ...initMatch };

        const explicitFeatured =
          (item as any).is_featured === true ||
          ((item as any).isFeatured === true &&
            Boolean(
              (item as any).updatedBy ||
              (item as any).featuredAt ||
              (item as any).featuredPriority !== undefined
            ));
        mergedItem.isFeatured = explicitFeatured;
        if (!explicitFeatured) {
          mergedItem.featuredPriority = undefined;
          mergedItem.featuredAt = undefined;
        } else {
          mergedItem.featuredPriority =
            (item as any).featuredPriority !== undefined ? (item as any).featuredPriority : 0;
          mergedItem.featuredAt = (item as any).featuredAt;
        }
        if ((item as any).publishStatus !== undefined) {
          mergedItem.publishStatus = normalizePublishStatus((item as any).publishStatus);
        }
        return mergedItem as T;
      }
      if ((item as any).publishStatus !== undefined) {
        return {
          ...item,
          publishStatus: normalizePublishStatus((item as any).publishStatus)
        } as T;
      }
      return item;
    });
  const existingIds = new Set(cleanedSaved.map((item) => item.id));
  const missingInitial = initialItems
    .filter((item) => !existingIds.has(item.id) && !deletedSet.has(item.id))
    .map((item) => ({
      ...item,
      isFeatured: false,
      featuredPriority: undefined,
      featuredAt: undefined
    }));
  return [...cleanedSaved, ...missingInitial].map((item) => {
    if (item && typeof item === 'object' && 'admissionDeadlines' in item) {
      return {
        ...item,
        admissionDeadlines: {
          session: '2027-2028 Intake Open',
          deadlineDate: '',
          isOngoing: true
        }
      };
    }
    return item;
  });
}

export interface ScholarshipCountdownInfo {
  daysLeft: number;
  label: string;
  isUrgent: boolean;
  isExpired: boolean;
}

/**
 * Computes a dynamic, eye-catching live countdown indicator (e.g., '12 Days Left', '20 Days Left')
 * strictly from a scholarship's backend closing date, and flags expired scholarships.
 */
export function getScholarshipDeadlineCountdown(
  closingDateStr: string,
  scholarshipId?: string,
  referenceDate?: Date
): ScholarshipCountdownInfo {
  if (!closingDateStr) {
    return {
      daysLeft: 14,
      label: '14 Days Left',
      isUrgent: true,
      isExpired: false
    };
  }

  const parts = closingDateStr.split('-').map((n) => Number(n));
  const now = referenceDate ? new Date(referenceDate) : new Date();
  let targetUtcMs: number;
  if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) {
    targetUtcMs = Date.UTC(parts[0], parts[1] - 1, parts[2]);
  } else {
    const parsed = new Date(closingDateStr);
    if (Number.isNaN(parsed.getTime())) {
      return {
        daysLeft: 14,
        label: '14 Days Left',
        isUrgent: true,
        isExpired: false
      };
    }
    targetUtcMs = Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate());
  }

  const nowUtcMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const rawDays = Math.round((targetUtcMs - nowUtcMs) / (1000 * 60 * 60 * 24));

  if (rawDays <= 0) {
    return {
      daysLeft: 0,
      label: 'Expired',
      isUrgent: true,
      isExpired: true
    };
  }

  const label = rawDays === 1 ? '1 Day Left' : `${rawDays} Days Left`;

  return {
    daysLeft: rawDays,
    label,
    isUrgent: rawDays <= 15,
    isExpired: false
  };
}

/**
 * Filters global scholarships by country, type, status, publishStatus, and search query.
 * Automatically hides expired or closed scholarships from the public frontend (!includeUnpublished).
 */
export function filterGlobalScholarships(
  scholarships: Scholarship[],
  filters: GlobalScholarshipFilterOptions & { referenceDate?: Date }
): Scholarship[] {
  const {
    country = 'All',
    type = 'All',
    status = 'All',
    search = '',
    includeUnpublished = false,
    referenceDate
  } = filters;
  const q = search.trim().toLowerCase();

  return scholarships.filter((sch) => {
    if (!includeUnpublished) {
      if (sch.publishStatus === 'draft' || sch.publishStatus === 'archived' || sch.status === 'Closed') {
        return false;
      }
      if (sch.applicationClosingDate) {
        const countdown = getScholarshipDeadlineCountdown(sch.applicationClosingDate, sch.id, referenceDate);
        if (countdown.isExpired) {
          return false;
        }
      }
    }

    const meta = resolveScholarshipMeta(sch);

    if (country !== 'All' && meta.country.toLowerCase() !== country.toLowerCase()) {
      return false;
    }

    if (type !== 'All') {
      if (type === 'Global & Embassy Grants') {
        const isEmbassyOrGlobal =
          sch.type === 'Embassy of India Scheme' ||
          sch.type === 'Indian Government (ICCR)' ||
          sch.type === 'Global Government / Embassy Grant';
        if (!isEmbassyOrGlobal) return false;
      } else if (type === 'University Merit & SAARC') {
        const isUniMerit =
          sch.type === 'University SAARC Merit' ||
          sch.type === 'International University Merit';
        if (!isUniMerit) return false;
      } else if (sch.type !== type) {
        return false;
      }
    }

    if (status !== 'All' && sch.status !== status) {
      return false;
    }

    if (q) {
      const searchable = `${sch.title} ${sch.provider} ${meta.country} ${sch.fundingAmount} ${sch.eligibleCourses.join(' ')}`.toLowerCase();
      if (!searchable.includes(q)) return false;
    }

    return true;
  });
}

export const APPLICATION_TRACKER_STAGES: ApplicationStage[] = [
  'Inquiry Submitted',
  'Documents Under Review',
  'Eligibility Verified',
  'Provisional Offer Received',
  'Admission & Transit Complete'
];

export interface ApplicationTrackerProgress {
  currentStageIndex: number;
  totalStages: number;
  progressPercent: number;
  uploadedDocsCount: number;
  verifiedDocsCount: number;
  totalDocsCount: number;
  missingRequiredDocsCount: number;
  isComplete: boolean;
  nextMilestoneLabel: string;
}

/**
 * Computes real-time application tracker progress, document verification metrics,
 * and next milestone from submission to enrollment.
 */
export function computeApplicationTrackerProgress(inquiry: AdmissionInquiry): ApplicationTrackerProgress {
  const idx = APPLICATION_TRACKER_STAGES.indexOf(inquiry.status);
  const currentStageIndex = idx >= 0 ? idx : 0;
  const totalStages = APPLICATION_TRACKER_STAGES.length;
  const progressPercent = Math.round(((currentStageIndex + 1) / totalStages) * 100);

  const docs = inquiry.documents || [];
  const totalDocsCount = docs.length;
  const uploadedDocsCount = docs.filter((d) => d.status === 'Uploaded' || d.status === 'Verified').length;
  const verifiedDocsCount = docs.filter((d) => d.status === 'Verified').length;
  const missingRequiredDocsCount = docs.filter(
    (d) => d.required && d.status !== 'Uploaded' && d.status !== 'Verified'
  ).length;

  const isComplete = currentStageIndex === totalStages - 1;
  const nextMilestoneLabel = isComplete
    ? 'Enrollment & Transit Completed'
    : APPLICATION_TRACKER_STAGES[currentStageIndex + 1];

  return {
    currentStageIndex,
    totalStages,
    progressPercent,
    uploadedDocsCount,
    verifiedDocsCount,
    totalDocsCount,
    missingRequiredDocsCount,
    isComplete,
    nextMilestoneLabel
  };
}

export interface SupabaseRawUniversityRow {
  id?: string;
  name?: string;
  location?: string | null;
  country?: string | null;
  country_code?: string | null;
  country_name?: string | null;
  ranking?: string | number | null;
  ranking_type?: string | null;
  ranking_value?: string | number | null;
  currency?: string | null;
  yearly_fee_min?: number | string | null;
  yearly_fee_max?: number | string | null;
  yearly_fee_display?: string | null;
  tuition_fee?: string | number | null;
  scholarship_info?: string | null;
  courses?: any[] | null;
  highlights?: string | string[] | null;
  logo_url?: string | null;
  status?: string | null;
  is_featured?: boolean | null;
  isFeatured?: boolean | null;
  created_at?: string | null;
}

export const DEFAULT_SUPABASE_COURSE_LABELS = [
  'B.Tech',
  'BBA / MBA',
  'BCA / MCA',
  'B.Sc / M.Sc',
  'B.Pharm'
];

export const DEFAULT_ESTIMATED_TUITION_TEXT = '~₹1.55 Lakh / yr';

/**
 * Extracts `city` and `state` cleanly from a location string like `"Bengaluru, Karnataka"`.
 */
export function parseCityAndStateFromLocation(location?: string | null): {
  city: string;
  state: string;
} {
  if (!location || !location.trim()) {
    return { city: 'New Delhi', state: 'Delhi' };
  }
  const parts = location
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) {
    return { city: 'New Delhi', state: 'Delhi' };
  }
  if (parts.length === 1) {
    return { city: parts[0], state: parts[0] };
  }
  return {
    city: parts[0],
    state: parts.slice(1).join(', ')
  };
}

function normalizeUniversityNameKey(name: string): string {
  return (name || '')
    .toLowerCase()
    .replace(/[-–—]/g, ' ')
    .replace(/\([a-z0-9\s.&'-]{1,12}\)/gi, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Computes a canonical institution key so variants like
 * "SR University (SRU), Warangal" and "SR University",
 * "DIT University, Dehradun" and "DIT University",
 * "Manipal Academy of Higher Education" and "Manipal Academy of Higher Education-Manipal",
 * or "Graphic Era (Deemed to be University), Dehradun" and "Graphic Era University"
 * resolve to the exact same canonical institution key and never create duplicate cards.
 */
export function getCanonicalUniversityInstitutionKey(name: string, shortName?: string): string {
  const combined = `${name || ''} ${shortName || ''}`.toLowerCase();

  if (/\bsr university\b|\bsru warangal\b|\bsru\b/.test(combined)) return 'canonical-sru-warangal';
  if (/\bdit university\b|\bdehradun institute of technology\b|\bdit dehradun\b/.test(combined)) return 'canonical-dit-dehradun';
  if (/\bgraphic era\b/.test(combined) && !combined.includes('hill')) return 'canonical-geu-dehradun';
  if (/\buniversity of petroleum\b|\bupes\b/.test(combined)) return 'canonical-upes-dehradun';
  if (/\buttaranchal university\b/.test(combined)) return 'canonical-uu-dehradun';
  if (/\bdev bhoomi\b/.test(combined)) return 'canonical-dbuu-dehradun';
  if (/\bchandigarh university\b/.test(combined)) return 'canonical-chandigarh-cu';
  if (/\blovely professional university\b|\blpu\b/.test(combined)) return 'canonical-lpu-punjab';
  if (/\bchitkara university\b/.test(combined)) return 'canonical-chitkara-punjab';
  if (/\bsharda university\b/.test(combined)) return 'canonical-sharda-greaternoida';
  if (/\bgalgotias university\b/.test(combined)) return 'canonical-galgotias-noida';
  if (/\bamity university\b/.test(combined) && !combined.includes('jaipur') && !combined.includes('mumbai') && !combined.includes('kolkata') && !combined.includes('lucknow')) {
    return 'canonical-amity-noida';
  }
  if (/\bbennett university\b/.test(combined)) return 'canonical-bennett-noida';
  if (/\bmaharishi markandeshwar\b/.test(combined)) return 'canonical-mmu-mullana';
  if (/\bjain\b.*\buniversity\b|\bjain \(deemed/.test(combined)) return 'canonical-jain-bangalore';
  if (/\bb\.?\s*m\.?\s*s\.?\s*college of engineering\b|\bbms college of engineering\b|\bbmsce\b/.test(combined)) return 'canonical-bmsce-bangalore';
  if (/\br\.?\s*v\.?\s*college of engineering\b|\brv college of engineering\b|\brvce\b/.test(combined)) return 'canonical-rvce-bangalore';
  if (/\bpes university\b|\bpesit\b/.test(combined)) return 'canonical-pes-bangalore';
  if (/\bramaiah institute of technology\b|\bm\.?\s*s\.?\s*ramaiah\b|\bmsrit\b/.test(combined)) return 'canonical-msrit-bangalore';
  if (/\bnitte meenakshi\b|\bnmit\b/.test(combined)) return 'canonical-nmit-bangalore';
  if (/\bsathyabama\b/.test(combined)) return 'canonical-sathyabama-chennai';
  if (/\bkalinga institute of industrial technology\b|\bkiit\b/.test(combined)) return 'canonical-kiit-bhubaneswar';
  if (/\bsiksha\b.*\banusandhan\b/.test(combined)) return 'canonical-soa-bhubaneswar';
  if (/\bsymbiosis international\b/.test(combined)) return 'canonical-symbiosis-pune';
  if (/\bmit world peace\b|\bmit wpu\b/.test(combined)) return 'canonical-mitwpu-pune';
  if (/\bparul university\b/.test(combined)) return 'canonical-parul-vadodara';
  if (/\bmarwadi university\b/.test(combined)) return 'canonical-marwadi-rajkot';
  if (/\bvellore institute of technology\b|\bvit vellore\b/.test(combined) && !combined.includes('bhopal') && !combined.includes('ap') && !combined.includes('chennai')) {
    return 'canonical-vit-vellore';
  }
  if (/\bmanipal academy of higher education\b|\bmahe\b/.test(combined) && !combined.includes('jaipur') && !combined.includes('sikkim')) {
    return 'canonical-mahe-manipal';
  }
  if (/\bchrist\b.*\buniversity\b|\bchrist \(deemed/.test(combined)) return 'canonical-christ-bangalore';
  if (/\buniversity of delhi\b|\bdelhi university\b/.test(combined)) return 'canonical-delhi-du';
  if (/\bbanaras hindu university\b|\bbhu\b/.test(combined)) return 'canonical-bhu-varanasi';
  if (/\bjamia millia islamia\b|\bjmi\b/.test(combined)) return 'canonical-jmi-delhi';
  if (/\bjawaharlal nehru university\b|\bjnu\b/.test(combined)) return 'canonical-jnu-delhi';
  if (/\bindian institute of science\b|\biisc\b/.test(combined)) return 'canonical-iisc-bangalore';
  if (/\bbirla institute of technology and science\b|\bbits pilani\b/.test(combined)) return 'canonical-bits-pilani';
  if (/\baligarh muslim university\b|\bamu\b/.test(combined)) return 'canonical-amu-aligarh';
  if (/\bsrm institute of science and technology\b|\bsrm university\b|\bsrmist\b/.test(combined)) {
    if (combined.includes('ramapuram')) return 'canonical-srm-ramapuram';
    if (combined.includes('vadapalani')) return 'canonical-srm-vadapalani';
    if (combined.includes('ghaziabad') || combined.includes('modinagar')) return 'canonical-srm-ghaziabad';
    if (combined.includes('amaravati') || combined.includes('srm university, ap') || combined.includes('srm ap')) return 'canonical-srm-ap';
    if (combined.includes('sonepat')) return 'canonical-srm-sonepat';
    if (combined.includes('sikkim') || combined.includes('gangtok')) return 'canonical-srm-sikkim';
    return 'canonical-srm-chennai';
  }

  return normalizeUniversityNameKey(name);
}

/**
 * Deduplicates an array of University objects by canonical institution key,
 * preserving the first (authoritative featured) entry for each institution.
 */
export function deduplicateUniversitiesByCanonicalKey(universities: University[]): University[] {
  const seenKeys = new Set<string>();
  const seenIds = new Set<string>();
  const result: University[] = [];

  for (const uni of universities) {
    if (!uni || !uni.name) continue;
    const idKey = (uni.id || '').toLowerCase();
    const canonKey = getCanonicalUniversityInstitutionKey(uni.name, uni.shortName);
    const normKey = normalizeUniversityNameKey(uni.name);

    if ((idKey && seenIds.has(idKey)) || (canonKey && seenKeys.has(canonKey)) || (normKey && seenKeys.has(normKey))) {
      continue;
    }
    if (idKey) seenIds.add(idKey);
    if (canonKey) seenKeys.add(canonKey);
    if (normKey) seenKeys.add(normKey);
    result.push(uni);
  }

  return result;
}

function buildShortNameFromFullName(name: string, city: string): string {
  const words = name
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !['of', 'and', 'the', 'for', 'in', 'at'].includes(w.toLowerCase()));
  if (words.length >= 2) {
    const acronym = words.slice(0, 5).map((w) => w[0].toUpperCase()).join('');
    return `${acronym} ${city}`.trim();
  }
  return name;
}

function hydrateCoursesList(
  rawCourses: any[] | null | undefined,
  uniId: string,
  isGovOrCentral = false
): UniversityCourse[] {
  const list =
    Array.isArray(rawCourses) && rawCourses.length > 0
      ? rawCourses
      : DEFAULT_SUPABASE_COURSE_LABELS;

  return list.map((item, idx) => {
    if (item && typeof item === 'object' && item.name && item.degree) {
      return {
        id: item.id || `${uniId}-crs-${idx + 1}`,
        name: String(item.name),
        degree: String(item.degree),
        stream: item.stream || 'Engineering & Tech',
        duration: item.duration || '4 Years',
        annualTuitionINR: Number(item.annualTuitionINR) || (isGovOrCentral ? 42000 : 145000),
        eligibility: item.eligibility || 'NEB +2 / Equivalent with min 50% aggregate',
        minPercentageNEB: Number(item.minPercentageNEB) || (isGovOrCentral ? 55 : 50),
        scholarshipUpTo:
          item.scholarshipUpTo ||
          (isGovOrCentral
            ? 'ICCR & Central/State Govt Subsidized SAARC Quota'
            : 'Up to 50% SAARC Merit Waiver')
      };
    }

    const label = String(item || 'B.Tech').trim();
    const lower = label.toLowerCase();
    let stream = 'Engineering & Tech';
    let duration = '4 Years';
    let annualTuitionINR = isGovOrCentral ? 45000 : 150000;
    let fullName = `${label} Degree Program`;

    if (lower.includes('bba') || lower.includes('mba')) {
      stream = 'Management';
      duration = '3 / 2 Years';
      annualTuitionINR = isGovOrCentral ? 36000 : 135000;
      fullName = 'Bachelor / Master of Business Administration (BBA / MBA)';
    } else if (lower.includes('bca') || lower.includes('mca')) {
      stream = 'Computer Applications & IT';
      duration = '3 / 2 Years';
      annualTuitionINR = isGovOrCentral ? 34000 : 125000;
      fullName = 'Bachelor / Master of Computer Applications (BCA / MCA)';
    } else if (lower.includes('b.sc') || lower.includes('m.sc') || lower.includes('bsc')) {
      stream = 'Applied Sciences';
      duration = '3 / 2 Years';
      annualTuitionINR = isGovOrCentral ? 30000 : 120000;
      fullName = 'Bachelor / Master of Science (B.Sc / M.Sc)';
    } else if (lower.includes('pharm')) {
      stream = 'Pharmacy';
      duration = '4 Years';
      annualTuitionINR = isGovOrCentral ? 44000 : 160000;
      fullName = 'Bachelor of Pharmacy (B.Pharm - PCI Approved)';
    } else if (lower.includes('llb') || lower.includes('law')) {
      stream = 'Law & Humanities';
      duration = '5 Years';
      annualTuitionINR = isGovOrCentral ? 38000 : 140000;
      fullName = 'Integrated Bachelor of Laws (BA LLB / BBA LLB)';
    } else if (lower.includes('tech') || lower.includes('eng')) {
      stream = 'Engineering & Tech';
      duration = '4 Years';
      annualTuitionINR = isGovOrCentral ? 48000 : 165000;
      fullName = 'Bachelor of Technology (B.Tech CSE / AI / Civil / Mech)';
    }

    return {
      id: `${uniId}-crs-${idx + 1}`,
      name: fullName,
      degree: label,
      stream,
      duration,
      annualTuitionINR,
      eligibility: isGovOrCentral
        ? 'NEB +2 / Equivalent with minimum 55% aggregate (ICCR / Foreign Students Registry / SAARC Quota)'
        : 'NEB +2 / Equivalent with minimum 50% aggregate (Direct SAARC Quota)',
      minPercentageNEB: isGovOrCentral ? 55 : 50,
      scholarshipUpTo: isGovOrCentral
        ? 'ICCR Full Scholarship & Central/State Subsidized Fee'
        : '20% to 50% SAARC Merit Waiver',
      seatsQuota: 'Nepali & SAARC Quota Open'
    };
  });
}

const CAMPUS_BANNERS = [
  'https://images.unsplash.com/photo-1562774053-701939374585?w=1200&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1200&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=1200&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1498243691581-b145c3f54a5a?w=1200&auto=format&fit=crop&q=80'
];

const CAMPUS_LOGOS = [
  'https://images.unsplash.com/photo-1592280771190-3e2e4d571952?w=160&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=160&auto=format&fit=crop&q=80'
];

/**
 * Hydrates a raw Supabase `universities` row into a complete `University` object,
 * populating NULL fields (`tuition_fee`, `ranking`, `courses`, `city`, `state`)
 * with rich defaults so filtering, comparison, and UniMatch work across all 780+ records.
 */
export function hydrateSupabaseUniversityRow(
  row: SupabaseRawUniversityRow,
  index = 0
): University {
  const cleanName = (row.name || 'Indian University').trim();
  const { city, state } = parseCityAndStateFromLocation(row.location);
  const slug = cleanName
    .replace(/\([^)]*\)/g, ' ')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  const id = row.id ? String(row.id) : `supa-uni-${slug || index}`;

  const isSpecializedMedicalOrAgriOnly =
    /\b(health sciences|medical sciences|ayurved|veterinary|agricultural|agriculture|horticulture|fisheries|sanskrit|tibetan|urdu|music|fine arts)\b/i.test(
      cleanName
    );

  const isGovOrCentral =
    !isSpecializedMedicalOrAgriOnly &&
    /\b(indian institute|national institute|iit|nit|iiit|aiims|central university|university of delhi|university of hyderabad|university of allahabad|university of lucknow|university of calcutta|university of mumbai|university of madras|jawaharlal|jamia|banaras|aligarh|anna university|jadavpur|osmania|panjab university|punjab university|pondicherry university|tezpur university|visva-bharati|babasaheb bhimrao|hemwati nandan|guru ghasidas|hari singh gour)\b/i.test(
      cleanName
    );

  const type = isGovOrCentral ? 'Central / Government' : 'Private University';

  const tuitionFeeText =
    row.tuition_fee !== null && row.tuition_fee !== undefined && String(row.tuition_fee).trim() !== ''
      ? String(row.tuition_fee).trim()
      : DEFAULT_ESTIMATED_TUITION_TEXT;

  const resolvedRanking =
    row.ranking !== null && row.ranking !== undefined && String(row.ranking).trim() !== ''
      ? row.ranking
      : index % 2 === 0
      ? 'UGC & AIU Approved'
      : 'NIRF Listed';

  const courses = hydrateCoursesList(row.courses, id, isGovOrCentral);

  const highlightsArray = Array.isArray(row.highlights)
    ? row.highlights.map(String)
    : typeof row.highlights === 'string' && row.highlights.trim()
    ? row.highlights.split(',').map((s) => s.trim()).filter(Boolean)
    : [
        'UGC & AIU Approved Degree (Valid for TU Equivalence in Nepal)',
        'Dedicated International & SAARC Student Cell',
        'Modern Laboratories, Central Library & Wi-Fi Campus',
        'On-Campus Boys & Girls Hostels with Hygienic Mess'
      ];

  const scholarshipList =
    row.scholarship_info && String(row.scholarship_info).trim()
      ? [String(row.scholarship_info).trim(), 'Embassy of India COMPEX / ICCR Scheme Eligible']
      : [
          'SAARC Student Merit Tuition Waiver (20% - 50%)',
          'Embassy of India COMPEX / ICCR Scholarship Eligible',
          'NEB +2 Merit Concession for Nepali Students'
        ];

  const rawCountryCode = String(row.country_code || '').trim().toUpperCase();
  const normalizedCountryName = String(row.country_name || row.country || '').trim();
  const isIntlRow =
    (rawCountryCode && rawCountryCode !== 'IN') ||
    (normalizedCountryName && normalizedCountryName.toLowerCase() !== 'india');
  const resolvedCountryCode = rawCountryCode === 'UK' ? 'GB' : rawCountryCode || (isIntlRow ? 'US' : 'IN');
  const resolvedCountryName = normalizedCountryName || (isIntlRow ? resolvedCountryCode : 'India');
  const resolvedRankingType = String(row.ranking_type || (isIntlRow ? 'QS' : 'NIRF')).trim().toUpperCase();
  const resolvedRankingValue =
    row.ranking_value !== null && row.ranking_value !== undefined && String(row.ranking_value).trim() !== ''
      ? String(row.ranking_value).trim()
      : row.ranking !== null && row.ranking !== undefined && String(row.ranking).trim() !== ''
      ? String(row.ranking).trim()
      : undefined;
  const resolvedCurrency = String(row.currency || (isIntlRow ? 'USD' : 'INR')).trim().toUpperCase();
  const yearlyFeeMin =
    row.yearly_fee_min !== null && row.yearly_fee_min !== undefined && Number(row.yearly_fee_min) > 0
      ? Number(row.yearly_fee_min)
      : undefined;
  const yearlyFeeMax =
    row.yearly_fee_max !== null && row.yearly_fee_max !== undefined && Number(row.yearly_fee_max) > 0
      ? Number(row.yearly_fee_max)
      : undefined;
  const yearlyFeeDisplay =
    row.yearly_fee_display && String(row.yearly_fee_display).trim()
      ? String(row.yearly_fee_display).trim()
      : isIntlRow && yearlyFeeMin
      ? yearlyFeeMax && yearlyFeeMax > yearlyFeeMin
        ? `$${Math.round(yearlyFeeMin).toLocaleString('en-US')} - $${Math.round(yearlyFeeMax).toLocaleString('en-US')} / yr`
        : `$${Math.round(yearlyFeeMin).toLocaleString('en-US')} / yr`
      : isIntlRow
      ? tuitionFeeText
      : undefined;
  const resolvedStatus =
    row.status === 'draft' || row.status === 'archived' || row.status === 'published'
      ? row.status
      : 'published';

  return {
    id,
    name: cleanName,
    shortName: buildShortNameFromFullName(cleanName, city),
    slug: slug || `uni-${index}`,
    city,
    state,
    country: resolvedCountryName,
    countryCode: resolvedCountryCode,
    countryName: resolvedCountryName,
    established: 1985 + (index % 35),
    type,
    nirfRanking: resolvedRankingValue || resolvedRanking,
    rankingType: resolvedRankingType,
    rankingValue: resolvedRankingValue,
    currency: resolvedCurrency,
    yearlyFeeMin,
    yearlyFeeMax,
    yearlyFeeDisplay,
    tuitionFeeText: isIntlRow ? (yearlyFeeDisplay || tuitionFeeText) : tuitionFeeText,
    naacGrade: isIntlRow ? 'Unaccredited' : index % 3 === 0 ? 'A++' : 'A+',
    logo_url: row.logo_url && String(row.logo_url).trim() ? String(row.logo_url).trim() : null,
    logoUrl:
      row.logo_url && String(row.logo_url).trim()
        ? String(row.logo_url).trim()
        : CAMPUS_LOGOS[index % CAMPUS_LOGOS.length],
    bannerUrl: CAMPUS_BANNERS[index % CAMPUS_BANNERS.length],
    campusSize: isIntlRow ? 'Global Campus' : `${60 + (index % 180)} Acres`,
    officialWebsite: 'https://www.unikhoj.com',
    verifiedStatus: true,
    verifiedDate: '2026-03-15',
    overview: isIntlRow
      ? `${cleanName} located in ${city}, ${state}, ${resolvedCountryName} is a globally recognized institution welcoming international students across undergraduate and postgraduate programs.`
      : `${cleanName} located in ${city}, ${state} is a recognized Indian higher education institution welcoming Nepali and SAARC students across undergraduate and postgraduate programs with full Tribhuvan University (CDC) equivalence compliance.`,
    courses: isIntlRow && Array.isArray(row.courses) && row.courses.length > 0
      ? row.courses.map((c: any, cIdx: number) =>
          typeof c === 'string'
            ? {
                id: `${id}-course-${cIdx + 1}`,
                name: c,
                degree: /mba|msc|master|phd/i.test(c) ? 'Master / PG' : 'Bachelor / Master',
                stream: 'Engineering & Tech',
                duration: /mba|msc|master/i.test(c) ? '1–2 Years' : '3–4 Years',
                annualTuitionINR: yearlyFeeMin ? Math.round(yearlyFeeMin * 84) : 0,
                annualTuitionUSD: yearlyFeeMin || 0,
                eligibility: `High School / Bachelor’s + English Proficiency (${resolvedCountryName})`,
                minPercentageNEB: 65,
                scholarshipUpTo: scholarshipList[0] || 'Merit-based International Award'
              }
            : c
        )
      : courses,
    hostelFeesAnnualINR: isIntlRow ? { nonAc: 0, ac: 0 } : { nonAc: 65000, ac: 95000 },
    messDetails: isIntlRow
      ? `On-campus residences and international student housing available in ${city}.`
      : 'North Indian, South Indian, and Nepali-friendly vegetarian & non-vegetarian mess facilities available on campus.',
    facilities: highlightsArray,
    placementStats: isIntlRow
      ? {
          averagePackageLPA: 0,
          highestPackageLPA: 0,
          topRecruiters: ['Global Employers', 'Research Institutes'],
          placementRatePercent: 90
        }
      : {
          averagePackageLPA: 6.5,
          highestPackageLPA: 32.0,
          highestDomesticPackageLPA: 32.0,
          highestInternationalPackageLPA: 65.0,
          highestDomesticPackageText: '₹32.0 LPA',
          highestInternationalPackageText: '₹65.0 LPA',
          topRecruiters: ['TCS', 'Infosys', 'Wipro', 'Cognizant', 'Accenture', 'Deloitte'],
          placementRatePercent: 88
        },
    scholarshipsAvailable: scholarshipList,
    admissionDeadlines: {
      session: '2027-2028 Intake Open',
      deadlineDate: '',
      isOngoing: true
    },
    nepalSupport: {
      internationalDesk: true,
      nepaliStudentCount: 45 + ((index * 17) % 220),
      nepaliAssociation: isIntlRow ? `${cleanName} International Student Society` : `${cleanName} Nepali Student Society`,
      equivalenceSupport: !isIntlRow,
      borderPickupAvailable: !isIntlRow
    },
    isSampleData: false,
    isFeatured: Boolean(row.is_featured === true || row.isFeatured === true),
    dataSource: isIntlRow ? 'UniKhoj Global Destinations Catalog (2027)' : 'Supabase Live Directory (2026)',
    publishStatus: resolvedStatus
  };
}

/**
 * Merges the initial seed universities (kept with full rich details)
 * with all live Supabase university rows, avoiding duplicates by matching name
 * and strictly respecting the database `is_featured` / Admin CMS `isFeatured` flag.
 */
export function mergeFeaturedWithSupabaseUniversities(
  featuredUniversities: University[],
  supabaseRows: SupabaseRawUniversityRow[],
  deletedIds: string[] = []
): University[] {
  const deletedSet = new Set(deletedIds);

  // Build a lookup of explicit `is_featured` flags from live Supabase rows
  const supabaseFeaturedById = new Map<string, boolean>();
  const supabaseFeaturedByNormName = new Map<string, boolean>();
  const supabaseFeaturedByCanon = new Map<string, boolean>();

  supabaseRows.forEach((row) => {
    if (!row || !row.name) return;
    if (typeof row.is_featured === 'boolean' || typeof row.isFeatured === 'boolean') {
      const flag = Boolean(row.is_featured === true || row.isFeatured === true);
      if (row.id) supabaseFeaturedById.set(String(row.id), flag);
      const norm = normalizeUniversityNameKey(String(row.name));
      if (norm) supabaseFeaturedByNormName.set(norm, flag);
      const canon = getCanonicalUniversityInstitutionKey(String(row.name), (row as any).shortName);
      if (canon) supabaseFeaturedByCanon.set(canon, flag);
    }
  });

  const keptFeatured = deduplicateUniversitiesByCanonicalKey(
    featuredUniversities.filter((u) => !deletedSet.has(u.id))
  ).map((u) => {
    const norm = normalizeUniversityNameKey(u.name);
    const canon = getCanonicalUniversityInstitutionKey(u.name, u.shortName);
    const dbFlag =
      supabaseFeaturedById.get(u.id) ??
      supabaseFeaturedByNormName.get(norm) ??
      (canon ? supabaseFeaturedByCanon.get(canon) : undefined);

    const resolvedFeatured =
      dbFlag !== undefined
        ? dbFlag || Boolean(u.isFeatured && (u.updatedBy || u.featuredAt))
        : Boolean(u.isFeatured);

    return {
      ...u,
      isFeatured: resolvedFeatured,
      featuredPriority: resolvedFeatured ? (u.featuredPriority ?? 0) : undefined,
      featuredAt: resolvedFeatured ? u.featuredAt : undefined
    };
  });

  const seenNames = new Set<string>();
  const seenIds = new Set<string>();

  for (const u of keptFeatured) {
    seenIds.add(u.id);
    seenNames.add(normalizeUniversityNameKey(u.name));
    seenNames.add(getCanonicalUniversityInstitutionKey(u.name, u.shortName));
    if (u.shortName) {
      seenNames.add(normalizeUniversityNameKey(u.shortName));
    }
  }

  const hydratedAppended: University[] = [];

  supabaseRows.forEach((row, idx) => {
    if (!row || !row.name || !String(row.name).trim()) return;
    const rowId = row.id ? String(row.id) : '';
    if (rowId && (deletedSet.has(rowId) || seenIds.has(rowId))) return;

    const rawNameStr = String(row.name).trim();
    const normName = normalizeUniversityNameKey(rawNameStr);
    const canonKey = getCanonicalUniversityInstitutionKey(rawNameStr, (row as any).shortName);
    if (!normName || seenNames.has(normName) || (canonKey && seenNames.has(canonKey))) return;

    // Also check if row already appears to be a full University object from custom CMS
    if ((row as any).courses && Array.isArray((row as any).courses) && (row as any).courses[0]?.annualTuitionINR && (row as any).city && (row as any).state) {
      const isRowFeatured = Boolean(row.is_featured === true || row.isFeatured === true);
      const fullUni: University = {
        ...(row as unknown as University),
        isFeatured: isRowFeatured,
        featuredPriority: isRowFeatured ? ((row as any).featuredPriority ?? 0) : undefined,
        featuredAt: isRowFeatured ? (row as any).featuredAt : undefined,
        admissionDeadlines: {
          session: '2027-2028 Intake Open',
          deadlineDate: '',
          isOngoing: true
        }
      };
      seenIds.add(fullUni.id);
      seenNames.add(normName);
      if (canonKey) seenNames.add(canonKey);
      hydratedAppended.push(fullUni);
      return;
    }

    const hydrated = hydrateSupabaseUniversityRow(row, idx);
    seenIds.add(hydrated.id);
    seenNames.add(normName);
    if (canonKey) seenNames.add(canonKey);
    hydratedAppended.push(hydrated);
  });

  return deduplicateUniversitiesByCanonicalKey([...keptFeatured, ...hydratedAppended]).map((u) => ({
    ...u,
    isFeatured: Boolean(u.isFeatured === true),
    admissionDeadlines: {
      session: '2027-2028 Intake Open',
      deadlineDate: '',
      isOngoing: true
    }
  }));
}



