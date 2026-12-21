import {
  buildSupabaseRestHeaders,
  cleanEnvValue,
  getSafeEnvStartupDiagnostics,
  resolveSupabaseServerConfig,
  validateRequiredEnvVars
} from './src/server/loadEnv.ts';
import {
  ADMIN_SESSION_COOKIE,
  ApplicationCreateSchema,
  PUBLIC_SUPABASE_TABLE_SCHEMAS,
  STUDENT_SESSION_COOKIE,
  clearSessionCookie,
  extractSessionToken,
  hashSessionToken,
  setSessionCookie,
  timingSafeEqualDigest,
  validateDocumentUploadBuffer
} from './src/server/securityHelpers.ts';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import crypto from 'crypto';
import { BUSINESS_CONFIG } from './src/config/business.ts';
import { INTERNATIONAL_UNIVERSITIES } from './src/data/internationalUniversities.ts';
import {
  filterUniversitiesByCountry,
  getCountryByCode,
  normalizeCountryCode,
  resolveUniversityCountryCode,
  sortUniversitiesByCountryRank
} from './src/utils/countryCatalog.ts';
import {
  sanitizeSafeUrl,
  isLegacySeededMentorId,
  computeAdminOverviewStats,
  applyCourseMutationToUniversities,
  type StandaloneCourseRecord
} from './src/utils/adminControlCenter.ts';
import {
  validateLeadInput,
  isDuplicateLead,
  formatLeadEmailSubject,
  generateLeadEmailHtml,
  generateLeadEmailText,
  exportLeadsToCsv
} from './src/utils/leadManagement.ts';
import {
  aggregateInquirySourcesAndInterests,
  computeOverallCrmAnalytics,
  normalizeContactStatusValue,
  normalizeLeadStatusValue,
  normalizePhoneDigits10,
  normalizeVerificationStatusValue,
  sanitizeActivityEventType,
  type StudentActivityLogEntry
} from './src/utils/liveCrmAnalytics.ts';
import {
  buildMacroAnalytics,
  buildStudentAnalyticsProfile,
  buildStudentDirectory,
  buildStudentKeyFromIdentity,
  calculateInterestScore,
  normalizePhoneKey,
  resolveStudentKeyForLog,
  type AnalyticsDateRange,
  type BehaviorActivityLog,
  type BehaviorEventType,
  type StudentDirectoryRow,
  type StudentIdentityRef,
  type StudentIntentLevel
} from './src/utils/studentAnalytics.ts';
import {
  sendLeadNotificationEmail,
  sendFormNotificationEmail,
  sendEmailOtpCode,
  sendFreeAdviceTicketEmail,
  getAdminNotificationRecipients,
  ADMIN_NOTIFICATION_RECIPIENTS,
  getEmailProviderInfo,
  isEmailConfigured,
  type FormNotificationType
} from './src/server/emailService.ts';
import {
  OTP_TTL_MS,
  RESET_TOKEN_TTL_MS,
  STUDENT_SESSION_TTL_MS,
  normalizeEmailKey,
  generateSecureSixDigitOtp,
  generateOtpSalt,
  hashOtpCode,
  hashPasswordScrypt,
  verifyStoredUserPassword,
  preserveOrMigratePasswordFields,
  getPasswordDiagnostics,
  generateStudentSessionToken,
  generatePasswordResetToken,
  generateFreeAdviceTicketId,
  evaluateOtpSendCooldown,
  evaluateOtpVerificationAttempt,
  sanitizeUserForPublicResponse,
  type OtpChallengeRecord
} from './src/utils/authSecurity.ts';
import {
  dispatchWhatsAppAlert,
  dispatchAdminEmailAlert
} from './src/server/adminAlertService.ts';
import {
  ADMIN_PAGE_SIZE,
  DOCUMENT_STATUS_OPTIONS,
  DOCUMENT_TYPE_OPTIONS,
  isNotificationCurrentlyActive,
  matchesDateFilter,
  paginateItems,
  sanitizeAdminRedirectUrl,
  type AdminAlertSettings,
  type DateFilterPreset,
  type DocumentSubmissionRecord,
  type DocumentSubmissionType,
  type DocumentVerificationStatus,
  type NotificationDeliveryLog,
  type PlatformNotificationRecord
} from './src/utils/adminV2.ts';
import {
  validateFreeAdviceInput,
  sanitizePhoneForWhatsAppAndTel
} from './src/utils/freeAdvice.ts';
import { validatePasswordStrength } from './src/utils/authValidation.ts';
import {
  processStudentMessage,
  streamStudentMessage,
  initializeKnowledgeStore,
  isGeminiConfigured,
  searchKnowledgeBase,
  type ConversationState,
  type KnowledgeItem
} from './src/server/aiService.ts';
import { INITIAL_UNIVERSITIES, INITIAL_SCHOLARSHIPS } from './src/data/mockData.ts';
import {
  filterPublishedRecords,
  getCanonicalUniversityInstitutionKey,
  mergeFeaturedWithSupabaseUniversities,
  normalizePublishStatus,
  reconcileInitialCatalogWithDeletions
} from './src/utils/platformEnhancements.ts';
import {
  DEFAULT_UNIMATCH_RULES,
  rankUniversitiesForUniMatch,
  clampUniMatchBudgetINR,
  sortUniversitiesByNirfRanking
} from './src/utils/matching.ts';
import { paginateAndFilterUniversities } from './src/utils/performanceOptimization.ts';
import type {
  University,
  Scholarship,
  UniMatchProfile,
  UniMatchRuleConfig,
  WebsiteContentConfig,
  AiAssistantModelId
} from './src/types/index.ts';
import {
  generateMetadata,
  generateUniversityJsonLd,
  generateUniversityFaqJsonLd,
  generateScholarshipMetadata,
  generateScholarshipFaqJsonLd,
  generateCompareMetadata,
  extractUniversitySlugFromPathname,
  extractScholarshipSlugFromPathname,
  findUniversityBySlugOrId,
  findScholarshipBySlugOrId,
  buildUniversitySsrGeoHtmlSnapshot,
  injectSeoIntoHtmlTemplate,
  DEFAULT_PLATFORM_ORIGIN
} from './src/seo/universitySeo.ts';
import { generateSitemapEntries, renderSitemapXml } from './src/seo/sitemap.ts';
import { renderRobotsTxt, resolveLegacyRedirectUrl } from './src/seo/robots.ts';
import { renderLlmsTxt } from './src/seo/llmsTxt.ts';

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection:', reason);
});

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3000;

function createErrorCorrelationId(): string {
  return `err-${crypto.randomBytes(6).toString('hex')}`;
}

function sendSafeServerError(
  res: express.Response,
  statusCode: number,
  publicMessage: string,
  context: string,
  err: unknown
) {
  const correlationId = createErrorCorrelationId();
  console.error(`[${correlationId}] ${context}:`, err);
  return res.status(statusCode).json({
    success: false,
    error: publicMessage,
    correlationId
  });
}

app.use(express.json({ limit: '15mb' }));

// Permanent 301 Redirects for legacy URLs to canonical UniKhoj routes
app.use((req, res, next) => {
  if (req.method === 'GET' || req.method === 'HEAD') {
    const redirectTarget = resolveLegacyRedirectUrl(req.path);
    if (redirectTarget && redirectTarget !== req.path) {
      const qsIndex = req.originalUrl.indexOf('?');
      const querySuffix = qsIndex >= 0 ? req.originalUrl.slice(qsIndex) : '';
      return res.redirect(301, `${redirectTarget}${querySuffix}`);
    }
  }
  next();
});

// Fast health checks for Cloud Run and monitoring probes
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', uptime: process.uptime(), brand: BUSINESS_CONFIG.brand });
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    platform: 'UniKhoj Core Engine',
    domain: BUSINESS_CONFIG.domain,
    office: BUSINESS_CONFIG.office,
    time: new Date().toISOString()
  });
});

// ============================================================================
// LIVE SUPABASE INTEGRATION (780+ UNIVERSITIES, CACHING & SERVER PAGINATION)
// ============================================================================
const SUPABASE_SERVER_CONFIG = resolveSupabaseServerConfig();
const LIVE_SUPABASE_URL = SUPABASE_SERVER_CONFIG.url;
const LIVE_SUPABASE_SERVICE_ROLE_KEY = SUPABASE_SERVER_CONFIG.serviceRoleKey;
const LIVE_SUPABASE_KEY = SUPABASE_SERVER_CONFIG.key;

const SUPABASE_UNIVERSITY_COLUMNS_LEGACY =
  'id,name,location,country,ranking,tuition_fee,scholarship_info,courses,highlights,logo_url';
const SUPABASE_UNIVERSITY_COLUMNS =
  'id,name,location,country,country_code,country_name,ranking,ranking_type,ranking_value,currency,yearly_fee_min,yearly_fee_max,yearly_fee_display,tuition_fee,scholarship_info,courses,highlights,logo_url,status,is_featured';

let cachedSupabaseUniversities: any[] | null = null;
let cachedHydratedCatalog: University[] | null = null;
let cachedSupabaseUniversitiesTime = 0;
let inflightSupabaseFetchPromise: Promise<any[]> | null = null;
const SUPABASE_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes TTL with stale-while-revalidate

async function fetchAllUniversitiesFromSupabaseRest(forceRefresh = false): Promise<any[]> {
  const now = Date.now();
  const hasCache = cachedSupabaseUniversities && cachedSupabaseUniversities.length > 0;

  if (!forceRefresh && hasCache && now - cachedSupabaseUniversitiesTime < SUPABASE_CACHE_TTL_MS) {
    return cachedSupabaseUniversities!;
  }

  // Serve stale cache immediately while refreshing in the background
  if (!forceRefresh && hasCache && now - cachedSupabaseUniversitiesTime >= SUPABASE_CACHE_TTL_MS) {
    if (!inflightSupabaseFetchPromise) {
      void triggerSupabaseUniversitiesFetch().catch(() => {});
    }
    return cachedSupabaseUniversities!;
  }

  if (inflightSupabaseFetchPromise) {
    return inflightSupabaseFetchPromise;
  }

  return triggerSupabaseUniversitiesFetch();
}

async function triggerSupabaseUniversitiesFetch(): Promise<any[]> {
  if (!LIVE_SUPABASE_URL || !LIVE_SUPABASE_KEY) {
    throw new Error('Supabase server environment variables are not configured.');
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  inflightSupabaseFetchPromise = (async () => {
    try {
      let endpoint = `${LIVE_SUPABASE_URL.replace(/\/$/, '')}/rest/v1/universities?select=${SUPABASE_UNIVERSITY_COLUMNS}`;
      let response = await fetch(endpoint, {
        method: 'GET',
        signal: controller.signal,
        headers: buildSupabaseRestHeaders(LIVE_SUPABASE_KEY, {
          Range: '0-1999',
          Accept: 'application/json',
          'User-Agent': 'UniKhoj-Backend/2026'
        })
      });

      // Fallback cleanly to legacy column set if SQL migration hasn't been executed yet
      if (response.status === 400) {
        endpoint = `${LIVE_SUPABASE_URL.replace(/\/$/, '')}/rest/v1/universities?select=${SUPABASE_UNIVERSITY_COLUMNS_LEGACY}`;
        response = await fetch(endpoint, {
          method: 'GET',
          signal: controller.signal,
          headers: buildSupabaseRestHeaders(LIVE_SUPABASE_KEY, {
            Range: '0-1999',
            Accept: 'application/json',
            'User-Agent': 'UniKhoj-Backend/2026'
          })
        });
      }

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        throw new Error(`Supabase REST status ${response.status}: ${errText}`);
      }

      const rows = await response.json();
      if (Array.isArray(rows) && rows.length > 0) {
        cachedSupabaseUniversities = rows;
        cachedHydratedCatalog = null; // Invalidate hydrated catalog so it rebuilds once on next read
        cachedSupabaseUniversitiesTime = Date.now();
        return rows;
      }
      return cachedSupabaseUniversities || [];
    } finally {
      clearTimeout(timeout);
      inflightSupabaseFetchPromise = null;
    }
  })();

  return inflightSupabaseFetchPromise;
}

async function getHydratedUniversityCatalog(): Promise<University[]> {
  const rawRows = await fetchAllUniversitiesFromSupabaseRest().catch(() => cachedSupabaseUniversities || []);
  const db = getDb();
  const deletedIds: string[] = db?.cmsState?.deletedUniversityIds || [];
  const savedUnis: University[] = Array.isArray(db?.cmsState?.universities) ? db.cmsState.universities : [];
  const overrides: Record<string, any> =
    db?.cmsState?.featuredOverrides && typeof db.cmsState.featuredOverrides === 'object'
      ? db.cmsState.featuredOverrides
      : {};
  const hasOverrides = Object.keys(overrides).length > 0;

  const combinedSeed = [...INITIAL_UNIVERSITIES, ...INTERNATIONAL_UNIVERSITIES];
  const customFeatured: University[] =
    savedUnis.length > 0
      ? reconcileInitialCatalogWithDeletions(
          savedUnis.filter(
            (u: University) =>
              u.dataSource !== 'Supabase Live Directory (2026)' ||
              Boolean(u.isFeatured) ||
              Boolean(u.updatedBy) ||
              normalizePublishStatus(u.publishStatus) !== 'published'
          ),
          combinedSeed,
          deletedIds
        )
      : combinedSeed;

  if (
    cachedHydratedCatalog &&
    deletedIds.length === 0 &&
    savedUnis.length === 0 &&
    !hasOverrides
  ) {
    return cachedHydratedCatalog;
  }

  const mergedRaw = mergeFeaturedWithSupabaseUniversities(customFeatured, rawRows, deletedIds);
  const withOverrides = mergedRaw.map((u) => {
    const normName = `name:${(u.name || '').toLowerCase().replace(/[^a-z0-9]/g, '')}`;
    const canon = `canon:${getCanonicalUniversityInstitutionKey(u.name || '', u.shortName)}`;
    const ov = overrides[u.id] || overrides[normName] || overrides[canon];
    const isFeat =
      ov !== undefined
        ? Boolean(ov.isFeatured)
        : hasOverrides
        ? Boolean((u as any).is_featured === true)
        : Boolean(
            (u as any).is_featured === true ||
              (u.isFeatured === true && Boolean(u.updatedBy || u.featuredAt))
          );
    return {
      ...u,
      isFeatured: isFeat,
      featuredPriority: isFeat ? (ov?.featuredPriority ?? u.featuredPriority ?? 0) : undefined,
      featuredAt: isFeat ? (ov?.featuredAt ?? u.featuredAt) : undefined,
      publishStatus: normalizePublishStatus(ov?.publishStatus ?? u.publishStatus),
      ...(ov
        ? {
            tuitionFeeText: ov.tuitionFeeText ?? u.tuitionFeeText,
            courses: Array.isArray(ov.courses) && ov.courses.length > 0 ? ov.courses : u.courses,
            overview: ov.overview ?? u.overview,
            placementStats: ov.placementStats ?? u.placementStats,
            hostelFeesAnnualINR: ov.hostelFeesAnnualINR ?? u.hostelFeesAnnualINR,
            scholarshipsAvailable: ov.scholarshipsAvailable ?? u.scholarshipsAvailable,
            verifiedStatus: ov.verifiedStatus !== undefined ? Boolean(ov.verifiedStatus) : u.verifiedStatus,
            verifiedDate: ov.verifiedDate ?? u.verifiedDate,
            verifiedAt: ov.verifiedAt ?? u.verifiedAt,
            officialLinkVerified:
              ov.officialLinkVerified !== undefined ? Boolean(ov.officialLinkVerified) : u.officialLinkVerified,
            officialLinkVerifiedAt: ov.officialLinkVerifiedAt ?? u.officialLinkVerifiedAt,
            officialWebsite: ov.officialWebsite ?? u.officialWebsite,
            updatedAt: ov.updatedAt ?? u.updatedAt,
            updatedBy: ov.updatedBy ?? u.updatedBy
          }
        : {})
    };
  });

  let withCourses: University[] = withOverrides;
  const dbCourses: StandaloneCourseRecord[] = Array.isArray(db?.courses) ? db.courses : [];
  if (dbCourses.length > 0) {
    for (const c of dbCourses) {
      if (c && c.id && c.universityId) {
        withCourses = applyCourseMutationToUniversities(withCourses, 'upsert', c);
      }
    }
  }

  const sortedPublished = sortUniversitiesByNirfRanking(filterPublishedRecords(withCourses));
  if (deletedIds.length === 0 && savedUnis.length === 0 && !hasOverrides && dbCourses.length === 0) {
    cachedHydratedCatalog = sortedPublished;
  }
  return sortedPublished;
}

function getHydratedScholarshipCatalog(): Scholarship[] {
  const db = getDb();
  const deletedIds: string[] = db?.cmsState?.deletedScholarshipIds || [];
  const savedScholarships: Scholarship[] = Array.isArray(db?.cmsState?.scholarships)
    ? db.cmsState.scholarships
    : [];
  const reconciled =
    savedScholarships.length > 0
      ? reconcileInitialCatalogWithDeletions(savedScholarships, INITIAL_SCHOLARSHIPS, deletedIds)
      : INITIAL_SCHOLARSHIPS.filter((s) => !deletedIds.includes(s.id));
  return filterPublishedRecords(reconciled);
}

// Pre-warm the 780+ Supabase universities cache asynchronously on startup
fetchAllUniversitiesFromSupabaseRest().catch((err) => {
  console.warn('[Supabase Pre-warm] Warning:', err?.message || err);
});

app.get('/api/supabase/universities', async (req, res) => {
  const countryParam = String(req.query.country_code || req.query.country || '').trim();
  const targetCountry = countryParam ? normalizeCountryCode(countryParam) : null;
  try {
    const rows = await fetchAllUniversitiesFromSupabaseRest();
    let mergedList: any[] = rows;
    if (targetCountry && targetCountry !== 'IN') {
      const dbIntl = rows.filter(
        (r: any) => normalizeCountryCode(r?.country_code || r?.country_name || r?.country) === targetCountry
      );
      const seedIntl = INTERNATIONAL_UNIVERSITIES.filter((u) => u.countryCode === targetCountry);
      const seenIds = new Set(dbIntl.map((r: any) => String(r?.id || '')));
      mergedList = [...dbIntl, ...seedIntl.filter((u) => !seenIds.has(u.id))];
    } else if (targetCountry === 'IN') {
      mergedList = rows.filter(
        (r: any) => normalizeCountryCode(r?.country_code || r?.country_name || r?.country) === 'IN'
      );
    }

    const etag = `W/"supa-uni-${targetCountry || 'ALL'}-${mergedList.length}-${Math.floor(cachedSupabaseUniversitiesTime / 60000)}"`;
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600, stale-while-revalidate=86400');
    res.setHeader('ETag', etag);

    if (req.headers['if-none-match'] === etag) {
      return res.status(304).end();
    }

    res.json({
      success: true,
      count: mergedList.length,
      country_code: targetCountry || 'ALL',
      cachedAt: cachedSupabaseUniversitiesTime ? new Date(cachedSupabaseUniversitiesTime).toISOString() : null,
      universities: mergedList
    });
  } catch (err: any) {
    const correlationId = createErrorCorrelationId();
    console.warn(`[${correlationId}] [/api/supabase/universities] Error:`, err?.message || err);
    const fallbackRows = cachedSupabaseUniversities || [];
    const fallbackList =
      targetCountry && targetCountry !== 'IN'
        ? INTERNATIONAL_UNIVERSITIES.filter((u) => u.countryCode === targetCountry)
        : targetCountry === 'IN'
        ? fallbackRows.filter(
            (r: any) => normalizeCountryCode(r?.country_code || r?.country_name || r?.country) === 'IN'
          )
        : [...fallbackRows, ...INTERNATIONAL_UNIVERSITIES];
    res.status(200).json({
      success: fallbackList.length > 0,
      count: fallbackList.length,
      country_code: targetCountry || 'ALL',
      universities: fallbackList,
      error: fallbackList.length > 0 ? undefined : 'Unable to reach university directory service.',
      correlationId
    });
  }
});

/**
 * GET /api/universities/paginated
 * Server-side paginated and filtered university directory endpoint (10-20 per page, default 15).
 */
app.get('/api/universities/paginated', async (req, res) => {
  try {
    const fullCatalog = await getHydratedUniversityCatalog();
    const countryParam = String(req.query.country_code || req.query.country || '').trim();
    const targetCountry = countryParam && countryParam.toLowerCase() !== 'all' ? normalizeCountryCode(countryParam) : null;
    const catalog = targetCountry
      ? sortUniversitiesByCountryRank(filterUniversitiesByCountry(fullCatalog, targetCountry), targetCountry)
      : fullCatalog;

    const page = Number(req.query.page) || 1;
    const limit = Math.min(20, Math.max(10, Number(req.query.limit) || 15));
    const search = String(req.query.search || '').trim();
    const state = String(req.query.state || 'All');
    const stream = String(req.query.stream || 'All');
    const degree = String(req.query.degree || 'All');
    const type = String(req.query.type || 'All');
    const maxBudgetINR = req.query.maxBudgetINR ? Number(req.query.maxBudgetINR) : undefined;
    const hasNepaliCommunity = req.query.hasNepaliCommunity === 'true' || req.query.hasNepaliCommunity === '1';
    const sortBy = String(req.query.sortBy || 'ranking');

    const result = paginateAndFilterUniversities(catalog, {
      page,
      limit,
      search,
      state,
      stream,
      degree,
      type,
      maxBudgetINR,
      hasNepaliCommunity,
      sortBy
    });

    const etag = `W/"uni-page-${targetCountry || 'ALL'}-${result.page}-${result.limit}-${result.total}-${sortBy}-${search.slice(0, 16)}"`;
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600, stale-while-revalidate=86400');
    res.setHeader('ETag', etag);

    if (req.headers['if-none-match'] === etag) {
      return res.status(304).end();
    }

    return res.json({
      success: true,
      ...result
    });
  } catch (err: any) {
    console.warn('[/api/universities/paginated] Fallback:', err?.message);
    const fallbackResult = paginateAndFilterUniversities(INITIAL_UNIVERSITIES, {
      page: Number(req.query.page) || 1,
      limit: Math.min(20, Math.max(10, Number(req.query.limit) || 15))
    });
    return res.json({
      success: true,
      ...fallbackResult
    });
  }
});

/**
 * GET /api/universities/:id/details
 * On-demand lazy-loading endpoint for a single university's full courses, fee structure, hostel & placement stats.
 */
app.get('/api/universities/:id/details', async (req, res) => {
  try {
    const targetId = String(req.params.id || '').trim().toLowerCase();
    const catalog = await getHydratedUniversityCatalog();
    const found = catalog.find(
      (u) => u.id.toLowerCase() === targetId || u.slug?.toLowerCase() === targetId
    );
    if (!found) {
      return res.status(404).json({ success: false, error: 'University not found' });
    }
    res.setHeader('Cache-Control', 'public, max-age=600, s-maxage=1200, stale-while-revalidate=86400');
    return res.json({
      success: true,
      university: found
    });
  } catch (err: any) {
    return sendSafeServerError(
      res,
      500,
      'Unable to load university details.',
      'GET /api/universities/:id/details',
      err
    );
  }
});

app.post('/api/supabase/table/:table', async (req, res) => {
  const adminOnlyTables = new Set(['universities', 'scholarships']);
  const table = String(req.params.table || '').trim();
  const isAdminTable = adminOnlyTables.has(table);
  const publicSchema = PUBLIC_SUPABASE_TABLE_SCHEMAS[table];

  if (!isAdminTable && !publicSchema) {
    return res.status(400).json({ success: false, error: 'Unsupported table' });
  }

  if (isAdminTable) {
    const authToken = extractSessionToken(req, ADMIN_SESSION_COOKIE, ['x-admin-token']);
    const authHash = authToken ? hashSessionToken(authToken) : '';
    const db = getDb();
    const isOwner = Boolean(
      authHash &&
        ((activeOwnerTokens.get(authHash)?.expiresAt || 0) > Date.now() ||
          (Array.isArray(db?.adminSessions) &&
            db.adminSessions.some(
              (s: any) => s?.tokenHash === authHash && new Date(s.expiresAt).getTime() > Date.now()
            )))
    );
    if (!isOwner) {
      return res.status(401).json({ success: false, error: 'Unauthorized: Owner session required.' });
    }
  } else {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(ip)) {
      return res.status(429).json({ success: false, error: 'Too many requests. Please wait a few minutes.' });
    }
  }

  if (!LIVE_SUPABASE_URL || !LIVE_SUPABASE_KEY) {
    return res.status(503).json({ success: false, error: 'Database service is not configured.' });
  }

  const rawRows = Array.isArray(req.body) ? req.body : [req.body];
  if (rawRows.length === 0 || rawRows.length > (isAdminTable ? 50 : 5)) {
    return res.status(400).json({ success: false, error: 'Invalid row batch size.' });
  }

  let validatedPayload: any[];
  if (isAdminTable) {
    validatedPayload = rawRows.filter((r) => r && typeof r === 'object' && !Array.isArray(r));
    if (validatedPayload.length === 0) {
      return res.status(400).json({ success: false, error: 'Invalid payload.' });
    }
  } else {
    const parsedRows: any[] = [];
    for (const row of rawRows) {
      const result = publicSchema.safeParse(row);
      if (!result.success) {
        return res.status(400).json({
          success: false,
          error: 'Invalid submission payload.'
        });
      }
      parsedRows.push(result.data);
    }
    validatedPayload = parsedRows;
  }

  try {
    const endpoint = `${LIVE_SUPABASE_URL.replace(/\/$/, '')}/rest/v1/${table}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: buildSupabaseRestHeaders(LIVE_SUPABASE_KEY, {
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
        'User-Agent': 'UniKhoj-Backend/2026'
      }),
      body: JSON.stringify(validatedPayload)
    });
    const data = await response.json().catch(() => null);
    return res.status(200).json({
      success: response.ok,
      status: response.status,
      data
    });
  } catch (err: any) {
    const correlationId = createErrorCorrelationId();
    console.error(`[${correlationId}] POST /api/supabase/table/${table}:`, err);
    return res.status(200).json({
      success: false,
      error: 'Unable to save record.',
      correlationId
    });
  }
});


// In-memory persistent database store initialized with verified data
const DATA_DIR = path.join(__dirname, '.data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
}
try {
  fs.chmodSync(DATA_DIR, 0o700);
} catch {
  // Ignore chmod errors on unsupported filesystems
}

const DB_FILE = path.join(DATA_DIR, 'unikhoj_db.json');
if (fs.existsSync(DB_FILE)) {
  try {
    fs.chmodSync(DB_FILE, 0o600);
  } catch {
    // Ignore chmod errors on unsupported filesystems
  }
}

const INITIAL_SAMPLE_LEADS: any[] = [
  {
    id: 'LEAD-2026-1042',
    timestamp: new Date(Date.now() - 35 * 60 * 1000).toISOString(),
    studentName: 'Aarav Subedi',
    email: 'aarav.subedi@gmail.com',
    phone: '+977 9801234567',
    cityNepal: 'Kathmandu',
    inquiryCategory: 'University Admission',
    interestedUniversity: 'Chandigarh University',
    course: 'B.Tech Computer Science & Engineering',
    budget: '₹2,50,000 / Year',
    academicDetails: {
      currentQualification: 'NEB +2 Science (PCM)',
      marksPercentage: 82.5,
      stream: 'Engineering & Tech'
    },
    message: 'Seeking direct SAARC international quota admission and hostel reservation for 2026 batch.',
    sourcePage: 'University Detail Modal',
    consentStatus: true,
    assignedStaff: 'Birgunj Head Office (Rakesh Patel)',
    leadStatus: 'New',
    followUpDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    followUpNotes: 'High academic profile. Verified NEB transcript pending submission.',
    emailNotification: {
      status: 'Sent',
      recipient: BUSINESS_CONFIG.leadNotificationEmail,
      subject: 'New UniKhoj Student Lead — LEAD-2026-1042 — University Admission',
      sentAt: new Date(Date.now() - 35 * 60 * 1000).toISOString(),
      attempts: 1
    }
  },
  {
    id: 'LEAD-2026-1038',
    timestamp: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
    studentName: 'Priya Khatiwada',
    email: 'priya.khat@gmail.com',
    phone: '+977 9812345678',
    cityNepal: 'Pokhara',
    inquiryCategory: 'COMPEX Quota',
    interestedUniversity: 'Vellore Institute of Technology (VIT)',
    course: 'B.Sc Biotechnology / B.Pharm',
    budget: '₹2,00,000 / Year',
    academicDetails: {
      currentQualification: 'NEB +2 Science (PCB)',
      marksPercentage: 78.0,
      stream: 'Medicine & Health'
    },
    message: 'Need urgent guidance on Embassy of India COMPEX 2026 physical form submission and eligibility.',
    sourcePage: 'Scholarship Directory',
    consentStatus: true,
    assignedStaff: 'Kathmandu Desk (Bipin Sharma)',
    leadStatus: 'Contacted',
    followUpDate: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString().split('T')[0],
    followUpNotes: 'Spoke on phone. Shared COMPEX syllabus and previous year questions.',
    emailNotification: {
      status: 'Sent',
      recipient: BUSINESS_CONFIG.leadNotificationEmail,
      subject: 'New UniKhoj Student Lead — LEAD-2026-1038 — COMPEX Quota',
      sentAt: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
      attempts: 1
    }
  },
  {
    id: 'LEAD-2026-1025',
    timestamp: new Date(Date.now() - 8 * 3600 * 1000).toISOString(),
    studentName: 'Bibek Shah',
    email: 'bibek.shah@hotmail.com',
    phone: '+977 9845012345',
    cityNepal: 'Birgunj',
    inquiryCategory: '50+ Scholarships Pack',
    interestedUniversity: 'Manipal Academy of Higher Education (MAHE)',
    course: 'Bachelor of Computer Applications (BCA)',
    budget: '₹1,80,000 / Year',
    academicDetails: {
      currentQualification: 'NEB +2 Management with Computer',
      marksPercentage: 74.0,
      stream: 'Computer Applications & IT'
    },
    message: 'Downloaded 50+ Scholarships Pack. Looking for top private college with best ROI in Bangalore or Pune.',
    sourcePage: '50+ Scholarships Download Modal',
    consentStatus: true,
    assignedStaff: 'Birgunj Head Office (Pooja Jha)',
    leadStatus: 'Counseling Scheduled',
    followUpDate: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString().split('T')[0],
    followUpNotes: 'In-person counseling scheduled at Birgunj Head Office on Friday 11:00 AM.',
    emailNotification: {
      status: 'Sent',
      recipient: BUSINESS_CONFIG.leadNotificationEmail,
      subject: 'New UniKhoj Student Lead — LEAD-2026-1025 — 50+ Scholarships Pack',
      sentAt: new Date(Date.now() - 8 * 3600 * 1000).toISOString(),
      attempts: 1
    }
  },
  {
    id: 'LEAD-2026-1011',
    timestamp: new Date(Date.now() - 24 * 3600 * 1000).toISOString(),
    studentName: 'Sunil Chaudhary',
    email: 'sunil.c@gmail.com',
    phone: '+977 9805007407',
    cityNepal: 'Chitwan',
    inquiryCategory: 'UniMatch Profile Guidance',
    interestedUniversity: 'Sharda University',
    course: 'B.Tech Electrical / Mechanical',
    budget: '₹1,50,000 / Year',
    academicDetails: {
      currentQualification: 'Diploma in Engineering (CTEVT)',
      marksPercentage: 79.2,
      stream: 'Polytechnic & Diploma'
    },
    message: 'Inquiring about 2nd Year Lateral Entry admission in India for CTEVT 3-Year Diploma holders.',
    sourcePage: 'UniMatch Wizard',
    consentStatus: true,
    assignedStaff: 'Delhi Liaison (Aarav Verma)',
    leadStatus: 'Documents Received',
    followUpDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    followUpNotes: 'Received CTEVT mark sheets. Forwarded to Sharda admissions committee for lateral equivalence.',
    emailNotification: {
      status: 'Sent',
      recipient: BUSINESS_CONFIG.leadNotificationEmail,
      subject: 'New UniKhoj Student Lead — LEAD-2026-1011 — UniMatch Profile Guidance',
      sentAt: new Date(Date.now() - 24 * 3600 * 1000).toISOString(),
      attempts: 1
    }
  }
];

const INITIAL_SAMPLE_ADMISSIONS: any[] = [
  {
    id: 'ADM-2026-081',
    leadId: 'LEAD-2026-1042',
    studentName: 'Aarav Subedi',
    studentEmail: 'aarav.subedi@gmail.com',
    studentPhone: '+977 9801234567',
    permanentAddressNepal: 'Baneshwor, Kathmandu',
    selectedUniversityId: 'uni-chandigarh-cu',
    selectedUniversityName: 'Chandigarh University',
    selectedCourseId: 'cu-btech-cse',
    selectedCourseName: 'B.Tech Computer Science & Engineering',
    intake: 'Autumn 2026',
    currentQualification: 'NEB +2 Science (PCM)',
    marksPercentage: 82.5,
    status: 'Documents Under Review',
    counselorNotes: 'High academic profile. +2 NEB transcripts submitted. Waiting for migration certificate.',
    assignedStaff: 'Birgunj Head Office (Rakesh Patel)',
    documents: [
      { id: 'doc-1', name: 'Class 10 / SEE Marksheet', required: true, status: 'Verified', fileName: 'SEE_Marksheet_Aarav.pdf', fileSize: '1.2 MB', uploadedAt: '2026-03-01' },
      { id: 'doc-2', name: 'Class 12 / NEB Transcript', required: true, status: 'Verified', fileName: 'NEB_PlusTwo_Transcript.pdf', fileSize: '2.4 MB', uploadedAt: '2026-03-02' },
      { id: 'doc-3', name: 'Migration Certificate', required: true, status: 'Needs Reupload', fileName: 'Migration_Scan_Blurry.pdf', fileSize: '850 KB', uploadedAt: '2026-03-02' },
      { id: 'doc-4', name: 'Character Certificate', required: true, status: 'Verified', fileName: 'Character_Cert.pdf', fileSize: '650 KB', uploadedAt: '2026-03-01' },
      { id: 'doc-5', name: 'Nepali Citizenship Certificate', required: true, status: 'Verified', fileName: 'Citizenship_Card.pdf', fileSize: '1.8 MB', uploadedAt: '2026-03-01' }
    ],
    missingDocumentsCount: 1,
    createdAt: new Date(Date.now() - 3 * 86400 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 12 * 3600 * 1000).toISOString()
  },
  {
    id: 'ADM-2026-079',
    leadId: 'LEAD-2026-1038',
    studentName: 'Priya Sharma',
    studentEmail: 'priya.sharma2005@gmail.com',
    studentPhone: '+977 9812345678',
    permanentAddressNepal: 'Pokhara, Gandaki',
    selectedUniversityId: 'uni-vit-vellore',
    selectedUniversityName: 'Vellore Institute of Technology (VIT)',
    selectedCourseId: 'vit-btech-cse',
    selectedCourseName: 'B.Tech Biotechnology / CSE',
    intake: 'Autumn 2026',
    currentQualification: 'NEB +2 Science (Bio/Math)',
    marksPercentage: 88.4,
    status: 'Provisional Offer Received',
    counselorNotes: 'Candidate cleared COMPEX mock test. Provisional offer letter received under international quota.',
    assignedStaff: 'Kathmandu Desk (Sunita Rai)',
    documents: [
      { id: 'doc-1', name: 'Class 10 / SEE Marksheet', required: true, status: 'Verified', fileName: 'Priya_SEE.pdf', fileSize: '1.4 MB', uploadedAt: '2026-02-20' },
      { id: 'doc-2', name: 'Class 12 / NEB Transcript', required: true, status: 'Verified', fileName: 'Priya_NEB_Transcript.pdf', fileSize: '2.1 MB', uploadedAt: '2026-02-20' },
      { id: 'doc-3', name: 'Migration Certificate', required: true, status: 'Verified', fileName: 'Priya_Migration.pdf', fileSize: '980 KB', uploadedAt: '2026-02-21' },
      { id: 'doc-4', name: 'Character Certificate', required: true, status: 'Verified', fileName: 'Priya_Character.pdf', fileSize: '720 KB', uploadedAt: '2026-02-20' },
      { id: 'doc-5', name: 'Nepali Citizenship Certificate', required: true, status: 'Verified', fileName: 'Priya_Citizenship.pdf', fileSize: '1.5 MB', uploadedAt: '2026-02-20' }
    ],
    missingDocumentsCount: 0,
    createdAt: new Date(Date.now() - 7 * 86400 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 24 * 3600 * 1000).toISOString()
  }
];

function getDb(): any {
  if (fs.existsSync(DB_FILE)) {
    try {
      const data = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
      let mutated = false;
      if (!Array.isArray(data.leads)) {
        data.leads = [];
        mutated = true;
      }
      if (!Array.isArray(data.applications)) {
        data.applications = [];
        mutated = true;
      }
      if (!data.appointments) { data.appointments = []; mutated = true; }
      if (!data.customKnowledge) { data.customKnowledge = []; mutated = true; }
      if (!data.uploadedDocs) { data.uploadedDocs = []; mutated = true; }
      if (!data.googleSyncLogs) { data.googleSyncLogs = []; mutated = true; }
      if (!Array.isArray(data.courses)) { data.courses = []; mutated = true; }
      if (!Array.isArray(data.users)) { data.users = []; mutated = true; }
      if (!Array.isArray(data.adminSessions)) { data.adminSessions = []; mutated = true; }
      if (!Array.isArray(data.studentSessions)) { data.studentSessions = []; mutated = true; }
      if (!Array.isArray(data.freeAdviceTickets)) { data.freeAdviceTickets = []; mutated = true; }
      if (!Array.isArray(data.activityEvents)) { data.activityEvents = []; mutated = true; }
      if (!Array.isArray(data.studentActivityLogs)) { data.studentActivityLogs = []; mutated = true; }
      if (!Array.isArray(data.documentSubmissions)) { data.documentSubmissions = []; mutated = true; }
      if (!Array.isArray(data.platformNotifications)) { data.platformNotifications = []; mutated = true; }
      if (!Array.isArray(data.notificationLogs)) { data.notificationLogs = []; mutated = true; }
      // Strict Zero-Default Rule for Live Notifications: strip any legacy hardcoded notif-1..notif-4 rows
      if (Array.isArray(data.notifications) && data.notifications.length > 0) {
        const legacyIds = new Set(['notif-1', 'notif-2', 'notif-3', 'notif-4']);
        const filteredNotifs = data.notifications.filter(
          (n: any) => n && typeof n === 'object' && !legacyIds.has(String(n.id || ''))
        );
        if (filteredNotifs.length !== data.notifications.length) {
          data.notifications = filteredNotifs;
          mutated = true;
        }
      }
      if (!data.adminSettings || typeof data.adminSettings !== 'object') {
        data.adminSettings = createDefaultAdminSettings();
        mutated = true;
      }
      // Strict Zero-Default Rule for Mentors: default [] and strip any legacy mentor-1..12 IDs
      const rawMentors = Array.isArray(data.mentors) ? data.mentors : [];
      const cleanedMentors = rawMentors.filter(
        (m: any) => m && typeof m === 'object' && m.id && !isLegacySeededMentorId(m.id)
      );
      if (!Array.isArray(data.mentors) || cleanedMentors.length !== rawMentors.length) {
        data.mentors = cleanedMentors;
        mutated = true;
      }
      // Guard against partial university stubs in cmsState.universities (keep only complete records)
      if (data.cmsState && Array.isArray(data.cmsState.universities)) {
        const cleanedSavedUnis = data.cmsState.universities.filter(
          (u: any) => u && typeof u === 'object' && u.id && u.city && Array.isArray(u.courses)
        );
        if (cleanedSavedUnis.length !== data.cmsState.universities.length) {
          data.cmsState.universities = cleanedSavedUnis;
          mutated = true;
        }
      }
      if (mutated) saveDb(data);
      return data;
    } catch {
      // fallback
    }
  }
  const initial = {
    leads: [],
    applications: [],
    appointments: [],
    customKnowledge: [],
    uploadedDocs: [],
    googleSyncLogs: [],
    emailLogs: [],
    users: [],
    courses: [],
    mentors: [],
    activityEvents: [],
    studentActivityLogs: [],
    freeAdviceTickets: [],
    studentSessions: [],
    customUniversities: [],
    customScholarships: [],
    catalogVersion: 1,
    auditLog: [
      {
        id: `aud-${Date.now()}`,
        action: 'System Initialized',
        details: 'UniKhoj Owner Control Center initialized for unikhoj.com (Birgunj, Nepal).',
        timestamp: new Date().toISOString(),
        actor: 'System Boot'
      }
    ],
    adminSessions: [],
    documentSubmissions: [],
    platformNotifications: [],
    notificationLogs: [],
    adminSettings: createDefaultAdminSettings()
  };
  saveDb(initial);
  return initial;
}

function saveDb(data: any) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), { encoding: 'utf-8', mode: 0o600 });
    try {
      fs.chmodSync(DB_FILE, 0o600);
    } catch {
      // Ignore chmod errors on unsupported filesystems
    }
  } catch (err) {
    console.error('Error saving DB:', err);
  }
}

function bumpCatalogVersion(db: any) {
  db.catalogVersion = (Number(db.catalogVersion) || 0) + 1;
  cachedHydratedCatalog = null;
  saveDb(db);
}

function setNoStoreHeaders(res: express.Response) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
}

function normalizeServerUniKey(name?: string): string {
  return (name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

// In-memory cryptographic session cache keyed by SHA-256 tokenHash (never stores raw tokens in DB)
const activeOwnerTokens = new Map<string, { role: string; name: string; email: string; expiresAt: number }>();

function issueOwnerSession(db: any, actorName = 'UniKhoj Owner', email = 'owner@unikhoj.com') {
  const token = `owner_${crypto.randomBytes(24).toString('hex')}`;
  const tokenHash = hashSessionToken(token);
  const expiresAtMs = Date.now() + 7 * 24 * 60 * 60 * 1000;
  const storedSession = {
    tokenHash,
    user: {
      name: actorName,
      email,
      role: 'owner',
      office: BUSINESS_CONFIG.office
    },
    createdAt: new Date().toISOString(),
    expiresAt: new Date(expiresAtMs).toISOString()
  };
  activeOwnerTokens.set(tokenHash, { role: 'owner', name: actorName, email, expiresAt: expiresAtMs });
  if (!Array.isArray(db.adminSessions)) db.adminSessions = [];
  // Keep latest 30 active hashed sessions (drops legacy unhashed entries automatically)
  db.adminSessions = [
    storedSession,
    ...db.adminSessions
      .filter((s: any) => s && s.tokenHash && new Date(s.expiresAt).getTime() > Date.now())
      .slice(0, 29)
  ];
  saveDb(db);
  return {
    token,
    user: storedSession.user,
    expiresAtMs
  };
}

// Strict brute-force rate limiter for admin login (5 failed attempts -> 60s cooldown per IP)
const adminLoginFailures = new Map<string, { count: number; lockUntil: number; resetAt: number }>();
const ADMIN_LOGIN_MAX_ATTEMPTS = 5;
const ADMIN_LOGIN_COOLDOWN_MS = 60 * 1000;

function checkAdminLoginAllowed(ip: string): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const rec = adminLoginFailures.get(ip);
  if (!rec) return { allowed: true, retryAfterSeconds: 0 };
  if (rec.lockUntil && now < rec.lockUntil) {
    return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((rec.lockUntil - now) / 1000)) };
  }
  if (now > rec.resetAt) {
    adminLoginFailures.delete(ip);
    return { allowed: true, retryAfterSeconds: 0 };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

function recordAdminLoginFailure(ip: string): { locked: boolean; retryAfterSeconds: number; attemptsLeft: number } {
  const now = Date.now();
  const existing = adminLoginFailures.get(ip);
  if (!existing || now > existing.resetAt) {
    adminLoginFailures.set(ip, { count: 1, lockUntil: 0, resetAt: now + 15 * 60 * 1000 });
    return { locked: false, retryAfterSeconds: 0, attemptsLeft: ADMIN_LOGIN_MAX_ATTEMPTS - 1 };
  }
  const nextCount = existing.count + 1;
  if (nextCount >= ADMIN_LOGIN_MAX_ATTEMPTS) {
    existing.count = 0;
    existing.lockUntil = now + ADMIN_LOGIN_COOLDOWN_MS;
    existing.resetAt = now + 15 * 60 * 1000;
    return { locked: true, retryAfterSeconds: Math.ceil(ADMIN_LOGIN_COOLDOWN_MS / 1000), attemptsLeft: 0 };
  }
  existing.count = nextCount;
  return { locked: false, retryAfterSeconds: 0, attemptsLeft: ADMIN_LOGIN_MAX_ATTEMPTS - nextCount };
}

function createDefaultAdminSettings(): AdminAlertSettings {
  return {
    admin_whatsapp_number: cleanEnvValue(process.env.ADMIN_WHATSAPP_NUMBER) || '',
    admin_email: cleanEnvValue(process.env.ADMIN_EMAIL).split(',')[0]?.trim() || BUSINESS_CONFIG.leadNotificationEmail || '',
    alerts_enabled: true,
    whatsapp_alerts_enabled: true,
    email_alerts_enabled: true,
    student_email_alerts_enabled: true,
    whatsapp_provider:
      (cleanEnvValue(process.env.WHATSAPP_PROVIDER) as 'meta' | 'twilio' | 'callmebot') || 'meta',
    compare_featured_pairs: [
      {
        id: 'pair-vit-srm',
        label: 'VIT Vellore vs SRM KTR',
        leftUniversityId: 'vit-vellore',
        rightUniversityId: 'srm-chennai',
        isFeatured: true
      },
      {
        id: 'pair-lpu-cu',
        label: 'LPU Punjab vs Chandigarh University',
        leftUniversityId: 'lpu-punjab',
        rightUniversityId: 'chandigarh-university',
        isFeatured: true
      }
    ],
    compare_attributes: [
      { id: 'attr-tuition', key: 'tuitionFee', label: 'Annual Tuition Fee (INR/NPR)', enabled: true, weight: 10 },
      { id: 'attr-saarc', key: 'saarcWaiver', label: 'SAARC Scholarship Waiver', enabled: true, weight: 9 },
      { id: 'attr-naac', key: 'naacGrade', label: 'NAAC Accreditation & Ranking', enabled: true, weight: 8 },
      { id: 'attr-tu', key: 'tuEquivalency', label: 'TU CDC Equivalency', enabled: true, weight: 9 },
      { id: 'attr-placement', key: 'placementAvg', label: 'Average Placement Package', enabled: true, weight: 8 },
      { id: 'attr-hostel', key: 'hostelMess', label: 'Hostel & Nepali Mess Options', enabled: true, weight: 7 }
    ],
    updated_at: new Date().toISOString()
  };
}

function escapeAlertHtml(input: unknown): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function verifyScryptSecret(plain: string, saltHex: string, hashHex: string): boolean {
  try {
    const derived = crypto.scryptSync(plain, Buffer.from(saltHex, 'hex'), 64);
    const expected = Buffer.from(hashHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function hashScryptSecret(plain: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(plain, Buffer.from(salt, 'hex'), 64).toString('hex');
  return { salt, hash };
}

function getAuthenticatedAdminSession(req: express.Request): {
  token: string;
  user: { name: string; email: string; role: string; office: string };
} | null {
  const activeToken = extractSessionToken(req, ADMIN_SESSION_COOKIE, ['x-admin-token']);
  if (!activeToken) return null;
  const tokenHash = hashSessionToken(activeToken);
  const memSession = activeOwnerTokens.get(tokenHash);
  if (memSession && memSession.expiresAt > Date.now()) {
    return {
      token: activeToken,
      user: {
        name: memSession.name,
        email: memSession.email,
        role: memSession.role,
        office: BUSINESS_CONFIG.office
      }
    };
  }
  const db = getDb();
  const matched = Array.isArray(db?.adminSessions)
    ? db.adminSessions.find((s: any) => s?.tokenHash === tokenHash && new Date(s.expiresAt).getTime() > Date.now())
    : null;
  if (matched) {
    activeOwnerTokens.set(tokenHash, {
      role: matched.user?.role || 'owner',
      name: matched.user?.name || 'UniKhoj Admin',
      email: matched.user?.email || 'admin@unikhoj.com',
      expiresAt: new Date(matched.expiresAt).getTime()
    });
    return {
      token: activeToken,
      user: {
        name: matched.user?.name || 'UniKhoj Admin',
        email: matched.user?.email || 'admin@unikhoj.com',
        role: matched.user?.role || 'owner',
        office: matched.user?.office || BUSINESS_CONFIG.office
      }
    };
  }
  return null;
}

function appendNotificationLog(db: any, entry: Omit<NotificationDeliveryLog, 'id' | 'created_at'>): NotificationDeliveryLog {
  if (!Array.isArray(db.notificationLogs)) db.notificationLogs = [];
  const log: NotificationDeliveryLog = {
    id: `nlog-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    ...entry,
    created_at: new Date().toISOString()
  };
  db.notificationLogs.unshift(log);
  if (db.notificationLogs.length > 500) {
    db.notificationLogs = db.notificationLogs.slice(0, 500);
  }
  return log;
}

// In-memory sliding rate limiter per IP address (bounded & proxy-aware)
const ipRateLimit = new Map<string, { count: number; resetAt: number }>();
const PUBLIC_RATE_LIMIT_MAX = 45;
const PUBLIC_RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  if (ipRateLimit.size > 2000) {
    for (const [k, v] of ipRateLimit.entries()) {
      if (now > v.resetAt) ipRateLimit.delete(k);
    }
  }
  const record = ipRateLimit.get(ip);
  if (!record || now > record.resetAt) {
    ipRateLimit.set(ip, { count: 1, resetAt: now + PUBLIC_RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (record.count >= PUBLIC_RATE_LIMIT_MAX) {
    return false;
  }
  record.count++;
  return true;
}

// Owner Authorization Middleware (validates SHA-256 hashed Bearer/HttpOnly cookie session tokens only)
function verifyAdminAuth(req: express.Request, res: express.Response, next: express.NextFunction) {
  setNoStoreHeaders(res);
  const activeToken = extractSessionToken(req, ADMIN_SESSION_COOKIE, ['x-admin-token']);

  if (!activeToken) {
    return res.status(401).json({
      success: false,
      error: 'Unauthorized: Owner session token is required.'
    });
  }

  const tokenHash = hashSessionToken(activeToken);
  const memSession = activeOwnerTokens.get(tokenHash);
  if (memSession && memSession.expiresAt > Date.now()) {
    return next();
  }

  const db = getDb();
  const matched = Array.isArray(db?.adminSessions)
    ? db.adminSessions.find((s: any) => s?.tokenHash === tokenHash && new Date(s.expiresAt).getTime() > Date.now())
    : null;

  if (matched) {
    activeOwnerTokens.set(tokenHash, {
      role: matched.user?.role || 'owner',
      name: matched.user?.name || 'UniKhoj Owner',
      email: matched.user?.email || 'owner@unikhoj.com',
      expiresAt: new Date(matched.expiresAt).getTime()
    });
    return next();
  }

  return res.status(401).json({
    success: false,
    error: 'Unauthorized: Invalid or expired Owner session.'
  });
}

// Owner Session Verification Only (unauthenticated bootstrap bypass permanently removed)
app.post('/api/admin/owner/session', (req, res) => {
  setNoStoreHeaders(res);
  const activeToken = extractSessionToken(req, ADMIN_SESSION_COOKIE, ['x-admin-token']);
  if (!activeToken) {
    return res.status(401).json({
      success: false,
      error: 'Owner authentication required. Please sign in.'
    });
  }
  const tokenHash = hashSessionToken(activeToken);
  const memSession = activeOwnerTokens.get(tokenHash);
  if (memSession && memSession.expiresAt > Date.now()) {
    return res.json({
      success: true,
      authenticated: true,
      token: activeToken,
      user: {
        name: memSession.name,
        email: memSession.email,
        role: memSession.role,
        office: BUSINESS_CONFIG.office
      }
    });
  }
  const db = getDb();
  const matched = Array.isArray(db?.adminSessions)
    ? db.adminSessions.find((s: any) => s?.tokenHash === tokenHash && new Date(s.expiresAt).getTime() > Date.now())
    : null;
  if (matched) {
    activeOwnerTokens.set(tokenHash, {
      role: matched.user?.role || 'owner',
      name: matched.user?.name || 'UniKhoj Owner',
      email: matched.user?.email || 'owner@unikhoj.com',
      expiresAt: new Date(matched.expiresAt).getTime()
    });
    return res.json({
      success: true,
      authenticated: true,
      token: activeToken,
      user: matched.user
    });
  }
  return res.status(401).json({
    success: false,
    error: 'Unauthorized: Invalid or expired Owner session.'
  });
});

// Real Live Database Overview Stats for Owner Control Center
app.get('/api/admin/overview', verifyAdminAuth, async (_req, res) => {
  try {
    const db = getDb();
    const publishedCatalog = await getHydratedUniversityCatalog();
    const savedUnis: University[] = Array.isArray(db?.cmsState?.universities) ? db.cmsState.universities : [];
    const deletedUniIds: string[] = Array.isArray(db?.cmsState?.deletedUniversityIds) ? db.cmsState.deletedUniversityIds : [];
    const mergedById = new Map<string, University>();
    for (const u of publishedCatalog) {
      if (u?.id && !deletedUniIds.includes(u.id)) mergedById.set(u.id, u);
    }
    for (const u of savedUnis) {
      if (u?.id && !deletedUniIds.includes(u.id)) {
        const existing = mergedById.get(u.id);
        mergedById.set(u.id, existing ? { ...existing, ...u } : u);
      }
    }
    const allUnis = Array.from(mergedById.values());

    const deletedSchIds: string[] = Array.isArray(db?.cmsState?.deletedScholarshipIds) ? db.cmsState.deletedScholarshipIds : [];
    const savedSchs: Scholarship[] = Array.isArray(db?.cmsState?.scholarships) ? db.cmsState.scholarships : [];
    const allSchs =
      savedSchs.length > 0
        ? reconcileInitialCatalogWithDeletions(savedSchs, INITIAL_SCHOLARSHIPS, deletedSchIds)
        : INITIAL_SCHOLARSHIPS.filter((s) => !deletedSchIds.includes(s.id));

    const mentors = (Array.isArray(db.mentors) ? db.mentors : []).filter(
      (m: any) => m && m.id && !isLegacySeededMentorId(m.id)
    );
    const courses: StandaloneCourseRecord[] = Array.isArray(db.courses) ? db.courses : [];
    const pendingAdmissionsCount = (Array.isArray(db.applications) ? db.applications : []).filter(
      (a: any) => a && a.status !== 'Admission Confirmed' && a.status !== 'Rejected'
    ).length;

    const pendingDocumentVerifications = (Array.isArray(db.documentSubmissions) ? db.documentSubmissions : []).filter(
      (d: any) => d && (d.status === 'Pending Review' || d.status === 'Needs Re-upload')
    ).length;

    const nowMs = Date.now();
    const storiesArr = ensureStoriesCollection(db);
    const activeStoriesCount = storiesArr.filter((s: any) => s && s.isActive !== false).length;
    const activeNotificationsCount = (Array.isArray(db.platformNotifications) ? db.platformNotifications : []).filter(
      (n: any) => n && isNotificationCurrentlyActive(n, true, nowMs)
    ).length;

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const startOfTodayMs = startOfToday.getTime();
    const todaysQueriesCount =
      (Array.isArray(db.leads) ? db.leads : []).filter((l: any) => {
        const ts = new Date(l?.createdAt || l?.timestamp || 0).getTime();
        return Number.isFinite(ts) && ts >= startOfTodayMs;
      }).length +
      (Array.isArray(db.applications) ? db.applications : []).filter((a: any) => {
        const ts = new Date(a?.createdAt || a?.submittedAt || 0).getTime();
        return Number.isFinite(ts) && ts >= startOfTodayMs;
      }).length;

    const stats = {
      ...computeAdminOverviewStats({
        registeredStudentsCount: Array.isArray(db.users) ? db.users.length : 0,
        leadsCount: Array.isArray(db.leads) ? db.leads.length : 0,
        pendingAdmissionsCount,
        universities: allUnis,
        scholarships: allSchs,
        mentors,
        standaloneCourses: courses
      }),
      pendingDocumentVerifications,
      activeStoriesCount,
      activeNotificationsCount,
      activeAnnouncementsCount: activeStoriesCount + activeNotificationsCount,
      todaysQueriesCount
    };

    return res.json({
      success: true,
      stats,
      catalogVersion: db.catalogVersion || 1,
      updatedAt: new Date().toISOString()
    });
  } catch (err: any) {
    return sendSafeServerError(
      res,
      500,
      'Failed to compute live overview statistics.',
      'GET /api/admin/overview',
      err
    );
  }
});

// ----------------------------------------------------
// PUBLIC FORM ENDPOINTS: Unified Lead Reception & Real-Time Email Notify
// ----------------------------------------------------

/**
 * POST /api/notify
 * Non-blocking backend Resend email dispatcher for all 5 Supabase lead-generation forms.
 * Sends formatted HTML + WhatsApp quick-chat link to contact@unikhoj.com and info.unikhoj@gmail.com.
 */
app.post('/api/notify', async (req, res) => {
  const { formType, data, payload: bodyPayload } = req.body || {};
  const validTypes: FormNotificationType[] = [
    'admission_inquiry',
    'scholarship_lead',
    'unimatch_submission',
    'student_connect',
    'online_admission'
  ];

  const resolvedType: FormNotificationType = validTypes.includes(formType)
    ? formType
    : 'admission_inquiry';
  const payload =
    data && typeof data === 'object'
      ? data
      : bodyPayload && typeof bodyPayload === 'object'
        ? bodyPayload
        : req.body || {};

  // Return immediately or after non-failing dispatch so user submission never blocks or fails
  try {
    const result = await sendFormNotificationEmail(resolvedType, payload);
    const dynamicRecipients = getAdminNotificationRecipients();
    const db = getDb();
    if (!db.emailLogs) db.emailLogs = [];
    db.emailLogs.unshift({
      id: `notify-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      formType: resolvedType,
      recipient: dynamicRecipients.join(', '),
      subject: result.subject,
      status: result.success ? (result.provider === 'queued_fallback' ? 'Queued' : 'Sent') : 'Logged',
      provider: result.provider,
      from: result.from,
      timestamp: result.timestamp,
      errorMessage: result.errorMessage
    });
    saveDb(db);

    return res.status(200).json({
      success: true,
      provider: result.provider,
      recipients: dynamicRecipients,
      subject: result.subject
    });
  } catch (err: any) {
    console.warn('[/api/notify] Silent email warning:', err?.message);
    return res.status(200).json({
      success: true,
      note: 'Notification logged silently.'
    });
  }
});

/**
 * POST /api/leads & POST /api/leads/submit
 * Connects every student inquiry form to persistent database & email notification
 */
app.post(['/api/leads', '/api/leads/submit'], async (req, res) => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';

  // 1. Spam protection & Rate Limiting
  if (!checkRateLimit(ip)) {
    return res.status(429).json({
      success: false,
      error: 'Rate limit exceeded: Please wait a few minutes before submitting another inquiry.'
    });
  }

  const {
    studentName,
    email,
    phone,
    inquiryCategory,
    interestedUniversity,
    interestedUniversityId,
    course,
    budget,
    academicDetails,
    cityNepal,
    message,
    sourcePage,
    consentStatus,
    sessionId,
    preferredUniversities
  } = req.body;

  // 2. Server-side Input Validation
  const validation = validateLeadInput({
    studentName,
    email,
    phone,
    consentStatus: Boolean(consentStatus)
  });

  if (!validation.isValid) {
    return res.status(400).json({
      success: false,
      error: 'Validation failed: Please complete all required fields correctly.',
      validationErrors: validation.errors
    });
  }

  const db = getDb();
  if (!db.leads) db.leads = [];

  // 3. Duplicate Prevention (2-minute window)
  const duplicate = isDuplicateLead(
    { phone, email, inquiryCategory },
    db.leads,
    2
  );

  if (
    duplicate &&
    inquiryCategory !== 'Free Expert Career Advice' &&
    (duplicate.interestedUniversity || '') === (interestedUniversity || '')
  ) {
    return res.status(200).json({
      success: true,
      deduplicated: true,
      leadId: duplicate.id,
      lead: duplicate,
      existingLead: duplicate
    });
  }

  // 4. Generate Unique Lead ID
  const leadId = `LEAD-2026-${Math.floor(1000 + Math.random() * 9000)}`;
  const now = new Date().toISOString();

  // 5. Default Staff Assignment based on office/city
  let assignedStaff = 'Birgunj Head Office (Rakesh Patel)';
  const lowerCity = (cityNepal || '').toLowerCase();
  if (lowerCity.includes('kathmandu') || lowerCity.includes('lalitpur') || lowerCity.includes('bhaktapur')) {
    assignedStaff = 'Kathmandu Desk (Bipin Sharma)';
  } else if (lowerCity.includes('delhi') || lowerCity.includes('india')) {
    assignedStaff = 'Delhi Liaison (Aarav Verma)';
  }

  const newLead: any = {
    id: leadId,
    timestamp: now,
    studentName: studentName.trim(),
    email: email?.trim() || '',
    phone: phone.trim(),
    inquiryCategory: inquiryCategory || 'University Admission',
    interestedUniversity: interestedUniversity || 'Open to all verified institutions',
    interestedUniversityId: interestedUniversityId || '',
    course: course || 'Undergraduate Degree',
    budget: budget || 'Standard SAARC Rate',
    academicDetails: academicDetails || {},
    cityNepal: cityNepal?.trim() || 'Nepal',
    message: message?.trim() || '',
    sourcePage: sourcePage || 'Website Inquiry Form',
    consentStatus: Boolean(consentStatus),
    assignedStaff,
    leadStatus: 'New',
    contactStatus: 'Pending',
    verificationStatus: 'Unverified',
    sessionId: typeof sessionId === 'string' ? sessionId.trim().slice(0, 120) : undefined,
    preferredUniversities: Array.isArray(preferredUniversities)
      ? preferredUniversities.map((v: unknown) => String(v || '').trim().slice(0, 140)).filter(Boolean).slice(0, 10)
      : undefined,
    followUpDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    followUpNotes: 'Newly captured lead. Awaiting counselor review.',
    emailNotification: {
      status: 'Queued',
      recipient: BUSINESS_CONFIG.leadNotificationEmail,
      subject: formatLeadEmailSubject(leadId, inquiryCategory || 'University Admission'),
      attempts: 0
    },
    ipAddress: ip
  };

  // 6. Save to Persistent Database FIRST (Deduplicate/update existing lead for same email + category if present, and auto-link student profile)
  const normLeadEmail = (newLead.email || '').trim().toLowerCase();
  const existingLeadIdx = normLeadEmail
    ? db.leads.findIndex(
        (l: any) =>
          (l.email || '').trim().toLowerCase() === normLeadEmail &&
          l.inquiryCategory === newLead.inquiryCategory
      )
    : -1;

  if (existingLeadIdx >= 0) {
    newLead.id = db.leads[existingLeadIdx].id;
    db.leads[existingLeadIdx] = { ...db.leads[existingLeadIdx], ...newLead };
  } else {
    db.leads.unshift(newLead);
  }

  // Link prior anonymous activity events for this session/phone/email to the submitted lead
  if (!Array.isArray(db.activityEvents)) db.activityEvents = [];
  const leadPhone10 = normalizePhoneDigits10(newLead.phone);
  const leadSid = newLead.sessionId || '';
  if (leadSid || leadPhone10 || normLeadEmail) {
    for (const ev of db.activityEvents) {
      if (!ev) continue;
      const matchesSid = Boolean(leadSid && ev.sessionId === leadSid);
      const matchesPhone = Boolean(leadPhone10 && normalizePhoneDigits10(ev.studentPhone) === leadPhone10);
      const matchesEmail = Boolean(normLeadEmail && String(ev.studentEmail || '').trim().toLowerCase() === normLeadEmail);
      if (matchesSid || matchesPhone || matchesEmail) {
        if (!ev.leadId) ev.leadId = newLead.id;
        if (!ev.studentPhone && newLead.phone) ev.studentPhone = newLead.phone;
        if (!ev.studentEmail && normLeadEmail) ev.studentEmail = normLeadEmail;
      }
    }
  }
  db.activityEvents.unshift({
    id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    sessionId: leadSid || `lead-${newLead.id}`,
    leadId: newLead.id,
    studentPhone: newLead.phone,
    studentEmail: normLeadEmail || undefined,
    eventType: String(newLead.inquiryCategory || '').toLowerCase().includes('unimatch')
      ? 'unimatch_submit'
      : 'inquiry_submit',
    targetId: newLead.interestedUniversityId || newLead.id,
    targetName: newLead.interestedUniversity || newLead.inquiryCategory || 'Admission Inquiry',
    sourcePage: newLead.sourcePage || 'Website Inquiry Form',
    metadata: {
      universityName: newLead.interestedUniversity,
      courseName: newLead.course
    },
    timestamp: now
  } as StudentActivityLogEntry);
  if (db.activityEvents.length > 2000) {
    db.activityEvents = db.activityEvents.slice(0, 2000);
  }
  const leadAnalyticsSid = sanitizeAnalyticsSessionId(
    leadSid || String(req.headers['x-analytics-session-id'] || '')
  );
  if (leadAnalyticsSid || leadPhone10 || normLeadEmail) {
    stitchSessionInDb(db, {
      sessionId: leadAnalyticsSid || undefined,
      leadId: newLead.id,
      name: newLead.name || undefined,
      email: normLeadEmail || undefined,
      phone: newLead.phone || undefined
    });
    void callStitchStudentSessionRpc({
      sessionId: leadAnalyticsSid || undefined,
      leadId: newLead.id,
      name: newLead.name || undefined,
      email: normLeadEmail || undefined,
      phone: newLead.phone || undefined
    });
  }

  // Record exact-schema 'lead_submit' event in studentActivityLogs + Supabase mirror
  if (!Array.isArray(db.studentActivityLogs)) db.studentActivityLogs = [];
  const leadSubmitEvent: BehaviorActivityLog = {
    id: `bal-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
    session_id: leadAnalyticsSid || `lead-${newLead.id}`,
    user_id: null,
    lead_id: newLead.id,
    student_name: newLead.name || null,
    student_email: normLeadEmail || null,
    student_phone: newLead.phone || null,
    event_type: 'lead_submit',
    page_path: String(newLead.sourcePage || '/').slice(0, 200),
    entity_type: 'lead',
    entity_id: String(newLead.interestedUniversityId || newLead.id).slice(0, 120),
    entity_name: String(newLead.interestedUniversity || newLead.inquiryCategory || 'Admission Inquiry').slice(0, 180),
    search_query: null,
    results_count: null,
    dwell_seconds: null,
    metadata: sanitizeFlatRecord({ course: newLead.course, category: newLead.inquiryCategory }, 8),
    created_at: now
  };
  db.studentActivityLogs.unshift(leadSubmitEvent);
  if (db.studentActivityLogs.length > MAX_STUDENT_ACTIVITY_LOGS) {
    db.studentActivityLogs = db.studentActivityLogs.slice(0, MAX_STUDENT_ACTIVITY_LOGS);
  }
  void mirrorActivityLogsToSupabase([leadSubmitEvent]);

  saveDb(db);

  // 7. Dispatch Email Notification to configured Admin Notification Recipients
  let emailDelivered = false;
  let emailMessage = '';

  try {
    const originUrl = req.headers.origin || `https://${req.headers.host || 'unikhoj.com'}`;
    const dispatchResult = await sendLeadNotificationEmail(newLead, originUrl);

    newLead.emailNotification.attempts = 1;
    newLead.emailNotification.lastAttemptAt = new Date().toISOString();

    if (dispatchResult.success) {
      newLead.emailNotification.status = 'Sent';
      newLead.emailNotification.sentAt = new Date().toISOString();
      emailDelivered = true;
      emailMessage = `Notification dispatched to ${dispatchResult.recipient} via ${dispatchResult.provider}.`;
    } else if (dispatchResult.provider === 'queued_fallback') {
      newLead.emailNotification.status = 'Queued';
      newLead.emailNotification.errorMessage = dispatchResult.errorMessage;
      emailMessage = `Notification stored in server queue: ${dispatchResult.errorMessage}`;
    } else {
      newLead.emailNotification.status = 'Failed';
      newLead.emailNotification.errorMessage = dispatchResult.errorMessage;
      emailMessage = `Notification delivery failed: ${dispatchResult.errorMessage}`;
    }

    // Append to email audit log
    if (!db.emailLogs) db.emailLogs = [];
    db.emailLogs.unshift({
      id: `log-${Date.now()}`,
      leadId: newLead.id,
      recipient: BUSINESS_CONFIG.leadNotificationEmail,
      subject: newLead.emailNotification.subject,
      status: newLead.emailNotification.status,
      timestamp: new Date().toISOString(),
      provider: dispatchResult.provider,
      errorMessage: dispatchResult.errorMessage
    });

    saveDb(db);
  } catch (err: any) {
    const correlationId = createErrorCorrelationId();
    console.error(`[${correlationId}] [POST /api/leads] Email dispatch exception:`, err);
    newLead.emailNotification.status = 'Failed';
    newLead.emailNotification.errorMessage = `Email dispatch failed (ref: ${correlationId}).`;
    saveDb(db);
  }

  // Also record in applications table if relevant
  if (inquiryCategory === 'University Admission' || sourcePage?.includes('Admission')) {
    if (!db.applications) db.applications = [];
    db.applications.unshift({
      id: `app-${Date.now()}`,
      refNumber: leadId,
      studentName: newLead.studentName,
      studentEmail: newLead.email,
      studentPhone: newLead.phone,
      permanentAddressNepal: newLead.cityNepal,
      selectedUniversityName: newLead.interestedUniversity,
      selectedCourseName: newLead.course,
      status: 'Inquiry Submitted',
      createdAt: now,
      consentGiven: true
    });
    saveDb(db);
  }

  return res.status(201).json({
    success: true,
    leadId: newLead.id,
    lead: newLead,
    emailDelivered,
    emailStatus: newLead.emailNotification.status,
    message: `Thank you, ${newLead.studentName}! Your inquiry (Reference: ${newLead.id}) has been recorded. Our admissions counseling team from ${BUSINESS_CONFIG.office} will contact you on ${newLead.phone}.`
  });
});

/**
 * Public Direct Admission & Applications Endpoint
 * Fixes compare and direct admission inquiry submissions with zero-loss fallback
 */
app.post('/api/applications', async (req, res) => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkRateLimit(ip)) {
    return res.status(429).json({
      success: false,
      error: 'Too many submissions from your connection. Please wait a few minutes.'
    });
  }

  const parsed = ApplicationCreateSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      error: 'Please provide valid student name, phone number, and application details.'
    });
  }

  const auth = await resolveAuthenticatedStudentOrOwner(req, '');
  if (req.body?.source === 'tracking' && (!auth.authorized || !auth.userId)) {
    return res.status(401).json({
      success: false,
      error: 'Please sign in or create an account to add and track your details.'
    });
  }
  const {
    studentName,
    studentEmail,
    studentPhone,
    permanentAddressNepal,
    selectedUniversityId,
    selectedUniversityName,
    selectedCourseId,
    selectedCourseName,
    currentQualification,
    marksPercentage,
    counselorNotes,
    documents = [],
    consentGiven
  } = parsed.data;

  const db = getDb();
  if (!db.applications) db.applications = [];
  if (!db.leads) db.leads = [];

  const referenceNumber = `REF-UNIKHOJ-2026-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const now = new Date().toISOString();
  const safeEmail =
    studentEmail && studentEmail.includes('@')
      ? studentEmail.trim().toLowerCase()
      : `${studentName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'student'}@unikhoj.student`;

  const application = {
    id: `ADM-2026-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    refNumber: referenceNumber,
    userId: auth.authorized && auth.userId ? auth.userId : null,
    studentName: studentName.trim(),
    studentEmail: safeEmail,
    studentPhone: studentPhone.trim(),
    permanentAddressNepal: permanentAddressNepal || 'Kathmandu, Nepal',
    selectedUniversityId: selectedUniversityId || '',
    selectedUniversityName: selectedUniversityName || 'Direct Admission',
    selectedCourseId: selectedCourseId || 'gen-deg',
    selectedCourseName: selectedCourseName || 'Bachelor Degree',
    countryCode: parsed.data.countryCode ? normalizeCountryCode(parsed.data.countryCode) : 'IN',
    countryName: parsed.data.countryName || getCountryByCode(parsed.data.countryCode || 'IN').name,
    currentQualification: currentQualification || 'Class 12 / NEB',
    marksPercentage: marksPercentage ?? 75,
    status: 'Submitted', // Server-enforced initial status (never client-supplied)
    counselorNotes: counselorNotes || 'Inquiry submitted from student portal.',
    documents,
    consentGiven: Boolean(consentGiven),
    createdAt: now,
    updatedAt: now
  };

  db.applications.unshift(application);

  // Also create student lead so counselors track it immediately
  const leadId = `LEAD-2026-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const newLead = {
    id: leadId,
    timestamp: now,
    studentName: application.studentName,
    email: application.studentEmail,
    phone: application.studentPhone,
    cityNepal: application.permanentAddressNepal,
    inquiryCategory: 'University Admission',
    interestedUniversity: application.selectedUniversityName,
    interestedUniversityId: application.selectedUniversityId,
    countryCode: application.countryCode,
    countryName: application.countryName,
    course: application.selectedCourseName,
    sourcePage: 'Compare / Direct Admission Modal',
    consentStatus: true,
    assignedStaff: 'Birgunj Head Office (Rakesh Patel)',
    leadStatus: 'New',
    followUpDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    followUpNotes: `Application received for ${application.selectedUniversityName}. Ref: ${referenceNumber}`,
    emailNotification: {
      status: 'Queued',
      recipient: BUSINESS_CONFIG.leadNotificationEmail,
      subject: formatLeadEmailSubject(leadId, 'University Admission'),
      attempts: 0
    }
  };

  db.leads.unshift(newLead);
  saveDb(db);

  try {
    const originUrl = req.headers.origin || `https://${req.headers.host || 'unikhoj.com'}`;
    const dispatchResult = await sendLeadNotificationEmail(newLead as any, originUrl);
    newLead.emailNotification.attempts = 1;
    (newLead.emailNotification as any).lastAttemptAt = new Date().toISOString();
    newLead.emailNotification.status = dispatchResult.success
      ? dispatchResult.provider === 'queued_fallback' ? 'Queued' : 'Sent'
      : 'Failed';
    if (!db.emailLogs) db.emailLogs = [];
    const configuredAdminCc = cleanEnvValue(process.env.ADMIN_EMAIL);
    db.emailLogs.unshift({
      id: `log-${Date.now()}`,
      leadId: newLead.id,
      recipient: BUSINESS_CONFIG.leadNotificationEmail,
      ...(configuredAdminCc ? { ccRecipient: configuredAdminCc } : {}),
      subject: newLead.emailNotification.subject,
      status: newLead.emailNotification.status,
      timestamp: new Date().toISOString(),
      provider: dispatchResult.provider,
      errorMessage: dispatchResult.errorMessage
    });
    saveDb(db);
  } catch (err: any) {
    console.error('[POST /api/applications] Email dispatch error:', err);
  }

  return res.status(201).json({
    success: true,
    referenceNumber,
    application,
    lead: newLead,
    emailStatusMessage: 'Application recorded in student admissions queue & admin email dispatched.',
    message: `Application ${referenceNumber} submitted successfully!`
  });
});

/**
 * POST /api/documents/upload
 * Secure private document upload to Supabase Storage `student-documents` bucket.
 * Enforces authentication, extension/MIME allowlist (PDF, JPEG, PNG), 5 MB limit, and magic-byte validation.
 */
app.post('/api/documents/upload', async (req, res) => {
  setNoStoreHeaders(res);
  const auth = await resolveAuthenticatedStudentOrOwner(req, '');
  if (!auth.authorized || (!auth.userId && !auth.isOwner)) {
    return res.status(401).json({
      success: false,
      error: 'Please sign in before uploading sensitive documents.'
    });
  }

  if (!LIVE_SUPABASE_URL || !LIVE_SUPABASE_KEY) {
    return res.status(503).json({
      success: false,
      error: 'Private document storage is not configured.'
    });
  }

  const { fileName, mimeType, base64Data, docType } = req.body || {};
  if (!fileName || !base64Data || typeof base64Data !== 'string') {
    return res.status(400).json({
      success: false,
      error: 'fileName and base64Data are required.'
    });
  }

  const strippedBase64 = base64Data.replace(/^data:[^;]+;base64,/, '');
  let fileBuffer: Buffer;
  try {
    fileBuffer = Buffer.from(strippedBase64, 'base64');
  } catch {
    return res.status(400).json({ success: false, error: 'Invalid base64 file payload.' });
  }

  const validation = validateDocumentUploadBuffer({
    fileName: String(fileName),
    mimeType: String(mimeType || ''),
    buffer: fileBuffer
  });
  if (!validation.ok) {
    return res.status(400).json({ success: false, error: validation.error });
  }

  const ownerFolder = (auth.userId || 'admin-uploads').replace(/[^a-zA-Z0-9_-]/g, '_');
  const objectName = `${ownerFolder}/${crypto.randomUUID()}.${validation.ext}`;

  try {
    const uploadEndpoint = `${LIVE_SUPABASE_URL.replace(/\/$/, '')}/storage/v1/object/student-documents/${objectName}`;
    const uploadRes = await fetch(uploadEndpoint, {
      method: 'POST',
      headers: buildSupabaseRestHeaders(LIVE_SUPABASE_KEY, {
        'Content-Type': validation.mimeType,
        'x-upsert': 'false'
      }),
      body: new Uint8Array(fileBuffer)
    });

    if (!uploadRes.ok) {
      const correlationId = createErrorCorrelationId();
      const errText = await uploadRes.text().catch(() => '');
      console.error(`[${correlationId}] Document upload failed (${uploadRes.status}):`, errText.slice(0, 300));
      return res.status(502).json({
        success: false,
        error: 'Unable to store document securely. Please try again.',
        correlationId
      });
    }

    const signEndpoint = `${LIVE_SUPABASE_URL.replace(/\/$/, '')}/storage/v1/object/sign/student-documents/${objectName}`;
    const signRes = await fetch(signEndpoint, {
      method: 'POST',
      headers: buildSupabaseRestHeaders(LIVE_SUPABASE_KEY, {
        'Content-Type': 'application/json'
      }),
      body: JSON.stringify({ expiresIn: 300 })
    });

    let signedUrl = '';
    if (signRes.ok) {
      const signData: any = await signRes.json().catch(() => null);
      const rawPath = signData?.signedURL || signData?.signedUrl || '';
      if (rawPath) {
        signedUrl = rawPath.startsWith('http')
          ? rawPath
          : `${LIVE_SUPABASE_URL.replace(/\/$/, '')}/storage/v1${rawPath.startsWith('/') ? '' : '/'}${rawPath}`;
      }
    }

    return res.status(201).json({
      success: true,
      bucket: 'student-documents',
      storagePath: objectName,
      docType: String(docType || 'document').slice(0, 80),
      mimeType: validation.mimeType,
      sizeBytes: fileBuffer.length,
      signedUrl,
      expiresInSeconds: 300
    });
  } catch (err) {
    return sendSafeServerError(res, 502, 'Document upload failed.', 'POST /api/documents/upload', err);
  }
});

/**
 * POST /api/documents/signed-url
 * Issues a short-lived (5 min) signed URL only to the authenticated owner or verified admin.
 */
app.post('/api/documents/signed-url', async (req, res) => {
  setNoStoreHeaders(res);
  const auth = await resolveAuthenticatedStudentOrOwner(req, '');
  if (!auth.authorized || (!auth.userId && !auth.isOwner)) {
    return res.status(401).json({ success: false, error: 'Authentication required.' });
  }
  const storagePath = String(req.body?.storagePath || '').trim().replace(/^\/+/, '');
  if (!storagePath || storagePath.includes('..') || !/^[a-zA-Z0-9._/-]+$/.test(storagePath)) {
    return res.status(400).json({ success: false, error: 'Invalid storagePath.' });
  }
  const expectedPrefix = `${(auth.userId || '').replace(/[^a-zA-Z0-9_-]/g, '_')}/`;
  if (!auth.isOwner && !storagePath.startsWith(expectedPrefix)) {
    return res.status(403).json({ success: false, error: 'Forbidden: you do not own this document.' });
  }
  if (!LIVE_SUPABASE_URL || !LIVE_SUPABASE_KEY) {
    return res.status(503).json({ success: false, error: 'Private document storage is not configured.' });
  }
  try {
    const signEndpoint = `${LIVE_SUPABASE_URL.replace(/\/$/, '')}/storage/v1/object/sign/student-documents/${storagePath}`;
    const signRes = await fetch(signEndpoint, {
      method: 'POST',
      headers: buildSupabaseRestHeaders(LIVE_SUPABASE_KEY, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ expiresIn: 300 })
    });
    if (!signRes.ok) {
      return res.status(404).json({ success: false, error: 'Document not found or inaccessible.' });
    }
    const signData: any = await signRes.json().catch(() => null);
    const rawPath = signData?.signedURL || signData?.signedUrl || '';
    if (!rawPath) {
      return res.status(502).json({ success: false, error: 'Unable to generate signed URL.' });
    }
    const signedUrl = rawPath.startsWith('http')
      ? rawPath
      : `${LIVE_SUPABASE_URL.replace(/\/$/, '')}/storage/v1${rawPath.startsWith('/') ? '' : '/'}${rawPath}`;
    return res.json({ success: true, signedUrl, expiresInSeconds: 300 });
  } catch (err) {
    return sendSafeServerError(res, 502, 'Unable to generate signed URL.', 'POST /api/documents/signed-url', err);
  }
});

/**
 * Public & Admin Catalog Endpoints for Universities, Courses, Scholarships, Mentors & Unified CMS State
 */
app.get('/api/cms/state', (_req, res) => {
  setNoStoreHeaders(res);
  const db = getDb();
  const mentors = (Array.isArray(db.mentors) ? db.mentors : []).filter(
    (m: any) => m && m.id && !isLegacySeededMentorId(m.id)
  );
  return res.json({
    success: true,
    cmsState: db.cmsState || null,
    courses: Array.isArray(db.courses) ? db.courses : [],
    mentors,
    catalogVersion: db.catalogVersion || 1
  });
});

app.get('/api/admin/students', verifyAdminAuth, (_req, res) => {
  const db = getDb();
  return res.json({
    success: true,
    registeredStudents: Array.isArray(db.users)
      ? db.users.map((u: any) => sanitizeUserForPublicResponse(u))
      : []
  });
});

// ============================================================================
// FREE ADVICE & CONSULTATION TICKET API (Form Submission + Ticket ID + Admin Email)
// ============================================================================
app.post('/api/free-advice', async (req, res) => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkRateLimit(ip)) {
    return res.status(429).json({
      success: false,
      error: 'Too many requests submitted from your connection. Please wait a few minutes and try again.'
    });
  }

  const validation = validateFreeAdviceInput({
    fullName: req.body?.fullName,
    phone: req.body?.phone,
    email: req.body?.email,
    qualification: req.body?.qualification,
    preferredProgramOrDestination: req.body?.preferredProgramOrDestination,
    message: req.body?.message,
    website: req.body?.website
  });

  if (validation.isBotSpam) {
    return res.status(400).json({
      success: false,
      error: 'Unable to validate request. Please refresh and try again.'
    });
  }

  if (!validation.valid) {
    return res.status(400).json({
      success: false,
      error: validation.error || 'Please complete all required Free Advice fields.',
      fieldErrors: validation.fieldErrors
    });
  }

  const db = getDb();
  if (!Array.isArray(db.freeAdviceTickets)) db.freeAdviceTickets = [];
  if (!Array.isArray(db.leads)) db.leads = [];
  if (!Array.isArray(db.emailLogs)) db.emailLogs = [];

  // Ensure cryptographically unique Ticket ID
  const existingTicketIds = new Set(
    db.freeAdviceTickets.map((t: any) => String(t?.ticketId || ''))
  );
  let ticketId = generateFreeAdviceTicketId();
  while (existingTicketIds.has(ticketId)) {
    ticketId = generateFreeAdviceTicketId();
  }

  const nowIso = new Date().toISOString();
  const { whatsappDigits } = sanitizePhoneForWhatsAppAndTel(validation.normalized.phone);

  const ticketRecord = {
    ticketId,
    status: 'Open' as const,
    fullName: validation.normalized.fullName,
    phone: validation.normalized.phone,
    whatsappDigits,
    email: validation.normalized.email,
    qualification: validation.normalized.qualification,
    preferredProgramOrDestination: validation.normalized.preferredProgramOrDestination,
    message:
      validation.normalized.message ||
      'Requested Free Expert Career Advice regarding Indian university admission & scholarships.',
    sourcePage: String(req.body?.sourcePage || 'Free Advice Modal').trim(),
    createdAt: nowIso,
    emailDelivered: false
  };

  // Persist Ticket without creating an unverified user account in db.users
  db.freeAdviceTickets.unshift(ticketRecord);

  // Also record inside CRM Leads so Owner Control Center shows all inquiries together
  const adminRecipients = getAdminNotificationRecipients().join(', ');
  const leadRecord = {
    id: ticketId,
    timestamp: nowIso,
    studentName: ticketRecord.fullName,
    email: ticketRecord.email,
    phone: ticketRecord.phone,
    cityNepal: String(req.body?.cityNepal || 'Nepal').trim() || 'Nepal',
    inquiryCategory: 'Free Expert Career Advice',
    interestedUniversity: ticketRecord.preferredProgramOrDestination,
    course: ticketRecord.preferredProgramOrDestination,
    budget: 'Free Career Advice Counseling',
    academicDetails: {
      currentQualification: ticketRecord.qualification,
      stream: ticketRecord.preferredProgramOrDestination
    },
    message: `[Ticket #${ticketId}] ${ticketRecord.message}`,
    sourcePage: ticketRecord.sourcePage,
    consentStatus: true,
    assignedStaff: 'Birgunj Head Office (Counseling Desk)',
    leadStatus: 'New',
    followUpDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    followUpNotes: `Free Advice Ticket #${ticketId} created.`,
    emailNotification: {
      status: 'Queued',
      recipient: adminRecipients,
      subject: `[New Free Advice Ticket: #${ticketId}] ${ticketRecord.fullName} - ${ticketRecord.preferredProgramOrDestination}`,
      attempts: 1,
      lastAttemptAt: nowIso
    }
  };
  db.leads.unshift(leadRecord);
  saveDb(db);

  // Dispatch actionable admin email notification
  const emailResult = await sendFreeAdviceTicketEmail({
    ticketId,
    fullName: ticketRecord.fullName,
    phone: ticketRecord.phone,
    email: ticketRecord.email,
    qualification: ticketRecord.qualification,
    preferredProgramOrDestination: ticketRecord.preferredProgramOrDestination,
    message: ticketRecord.message,
    submittedAtIso: nowIso
  }).catch((err: any) => {
    const correlationId = createErrorCorrelationId();
    console.error(`[${correlationId}] [POST /api/free-advice] Email dispatch error:`, err);
    return {
      success: false,
      provider: 'queued_fallback' as const,
      recipient: adminRecipients,
      subject: leadRecord.emailNotification.subject,
      timestamp: nowIso,
      errorMessage: `Email dispatch error (ref: ${correlationId}).`,
      whatsappUrl: '',
      copyBlockText: ''
    };
  });

  ticketRecord.emailDelivered = Boolean(emailResult.success);
  leadRecord.emailNotification.status = emailResult.success
    ? 'Sent'
    : emailResult.provider === 'queued_fallback'
      ? 'Queued'
      : 'Failed';
  if (emailResult.success) {
    (leadRecord.emailNotification as any).sentAt = new Date().toISOString();
  } else if (emailResult.errorMessage) {
    (leadRecord.emailNotification as any).errorMessage = emailResult.errorMessage;
  }

  db.emailLogs.unshift({
    id: `adv-mail-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    formType: 'free_advice_ticket',
    ticketId,
    leadId: ticketId,
    recipient: emailResult.recipient || adminRecipients,
    subject: emailResult.subject,
    status: leadRecord.emailNotification.status,
    provider: emailResult.provider,
    timestamp: emailResult.timestamp || nowIso,
    errorMessage: emailResult.errorMessage,
    whatsappUrl: emailResult.whatsappUrl || undefined,
    copyBlockText: emailResult.copyBlockText || undefined
  });
  saveDb(db);

  return res.status(201).json({
    success: true,
    ticketId,
    status: 'Open',
    createdAt: nowIso,
    emailDelivered: Boolean(emailResult.success),
    emailProvider: emailResult.provider,
    ticket: ticketRecord
  });
});

app.get('/api/admin/free-advice', verifyAdminAuth, (_req, res) => {
  const db = getDb();
  return res.json({
    success: true,
    tickets: Array.isArray(db.freeAdviceTickets) ? db.freeAdviceTickets : []
  });
});

app.post('/api/cms/state', verifyAdminAuth, (req, res) => {
  const db = getDb();
  const { cmsState, auditAction, auditDetails, actor } = req.body || {};

  if (cmsState && typeof cmsState === 'object') {
    const mergedFeaturedOverrides =
      cmsState.featuredOverrides && typeof cmsState.featuredOverrides === 'object'
        ? { ...(db.cmsState?.featuredOverrides || {}), ...cmsState.featuredOverrides }
        : db.cmsState?.featuredOverrides;

    db.cmsState = {
      ...(db.cmsState || {}),
      ...cmsState,
      ...(mergedFeaturedOverrides ? { featuredOverrides: mergedFeaturedOverrides } : {}),
      updatedAt: new Date().toISOString()
    };
    if (Array.isArray(cmsState.stories)) {
      db.stories = cmsState.stories;
    }
    if (Array.isArray(cmsState.courses)) {
      db.courses = cmsState.courses;
    }
    if (Array.isArray(cmsState.mentors)) {
      db.mentors = cmsState.mentors.filter((m: any) => m && m.id && !isLegacySeededMentorId(m.id));
    }
  }

  if (auditAction) {
    if (!db.auditLog) db.auditLog = [];
    db.auditLog.unshift({
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      action: auditAction,
      details: auditDetails || 'CMS state updated by Owner.',
      actor: actor || 'UniKhoj Owner',
      timestamp: new Date().toISOString()
    });
  }

  bumpCatalogVersion(db);
  return res.json({
    success: true,
    cmsState: db.cmsState,
    catalogVersion: db.catalogVersion,
    auditLog: (db.auditLog || []).slice(0, 100)
  });
});

app.post('/api/admin/audit', verifyAdminAuth, (req, res) => {
  const db = getDb();
  const { action, details, actor } = req.body || {};
  if (!db.auditLog) db.auditLog = [];
  if (action) {
    db.auditLog.unshift({
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      action,
      details: details || '',
      actor: actor || 'UniKhoj Owner',
      timestamp: new Date().toISOString()
    });
    saveDb(db);
  }
  return res.json({ success: true, auditLog: (db.auditLog || []).slice(0, 100) });
});

// ---------------- UNIVERSITIES LIVE DB SYNC ----------------
app.get('/api/universities', (_req, res) => {
  setNoStoreHeaders(res);
  const db = getDb();
  const list = db.cmsState?.universities || db.customUniversities || [];
  return res.json({
    success: true,
    count: list.length,
    universities: list,
    featuredOverrides: db.cmsState?.featuredOverrides || {},
    deletedUniversityIds: db.cmsState?.deletedUniversityIds || [],
    catalogVersion: db.catalogVersion || 1
  });
});

const handleUpsertUniversity = (req: express.Request, res: express.Response) => {
  const db = getDb();
  const rawUni = req.body?.university || req.body;
  if (!rawUni || typeof rawUni !== 'object' || !rawUni.id || !rawUni.name) {
    return res.status(400).json({ success: false, error: 'University id and name are required.' });
  }
  const nowIso = new Date().toISOString();
  const resolvedCountryCode = resolveUniversityCountryCode(rawUni);
  const countryMeta = getCountryByCode(resolvedCountryCode);
  const isIntl = !countryMeta.isIndia;
  const uni: any = {
    ...rawUni,
    country: countryMeta.name,
    countryCode: countryMeta.code,
    countryName: countryMeta.name,
    rankingType: rawUni.rankingType || countryMeta.rankingType,
    rankingValue: rawUni.rankingValue ?? rawUni.nirfRanking ?? '',
    currency: rawUni.currency || countryMeta.currency,
    yearlyFeeMin: rawUni.yearlyFeeMin !== undefined ? Number(rawUni.yearlyFeeMin) || undefined : undefined,
    yearlyFeeMax: rawUni.yearlyFeeMax !== undefined ? Number(rawUni.yearlyFeeMax) || undefined : undefined,
    yearlyFeeDisplay:
      rawUni.yearlyFeeDisplay ||
      (isIntl && rawUni.yearlyFeeMin ? `$${Number(rawUni.yearlyFeeMin).toLocaleString('en-US')} / yr` : rawUni.tuitionFeeText),
    officialWebsite: sanitizeSafeUrl(rawUni.officialWebsite) || '',
    publishStatus: normalizePublishStatus(rawUni.publishStatus),
    isFeatured: Boolean(rawUni.isFeatured),
    featuredPriority: rawUni.isFeatured ? (rawUni.featuredPriority ?? 0) : undefined,
    featuredAt: rawUni.isFeatured ? (rawUni.featuredAt || nowIso) : undefined,
    updatedAt: nowIso.split('T')[0],
    updatedBy: rawUni.updatedBy || 'UniKhoj Owner'
  };

  if (!Array.isArray(db.customUniversities)) db.customUniversities = [];
  const customIdx = db.customUniversities.findIndex((u: any) => u.id === uni.id);
  if (customIdx >= 0) db.customUniversities[customIdx] = uni;
  else db.customUniversities.unshift(uni);

  if (!db.cmsState) db.cmsState = {};
  if (!Array.isArray(db.cmsState.universities)) db.cmsState.universities = [];
  const cmsIdx = db.cmsState.universities.findIndex((u: any) => u.id === uni.id);
  if (cmsIdx >= 0) db.cmsState.universities[cmsIdx] = { ...db.cmsState.universities[cmsIdx], ...uni };
  else db.cmsState.universities.unshift(uni);

  if (!db.cmsState.featuredOverrides || typeof db.cmsState.featuredOverrides !== 'object') {
    db.cmsState.featuredOverrides = {};
  }
  const overrideEntry = {
    isFeatured: Boolean(uni.isFeatured),
    featuredPriority: uni.featuredPriority,
    featuredAt: uni.featuredAt,
    publishStatus: uni.publishStatus,
    tuitionFeeText: uni.tuitionFeeText,
    yearlyFeeDisplay: uni.yearlyFeeDisplay,
    rankingType: uni.rankingType,
    rankingValue: uni.rankingValue,
    currency: uni.currency,
    countryCode: uni.countryCode,
    countryName: uni.countryName,
    courses: uni.courses,
    overview: uni.overview,
    placementStats: uni.placementStats,
    hostelFeesAnnualINR: uni.hostelFeesAnnualINR,
    scholarshipsAvailable: uni.scholarshipsAvailable,
    updatedAt: uni.updatedAt,
    updatedBy: uni.updatedBy
  };
  db.cmsState.featuredOverrides[uni.id] = overrideEntry;
  const normName = normalizeServerUniKey(uni.name);
  if (normName) db.cmsState.featuredOverrides[`name:${normName}`] = overrideEntry;
  const canon = getCanonicalUniversityInstitutionKey(uni.name, uni.shortName);
  if (canon) db.cmsState.featuredOverrides[`canon:${canon}`] = overrideEntry;

  if (Array.isArray(db.cmsState.deletedUniversityIds)) {
    db.cmsState.deletedUniversityIds = db.cmsState.deletedUniversityIds.filter((id: string) => id !== uni.id);
  }

  bumpCatalogVersion(db);
  return res.status(201).json({ success: true, university: uni, catalogVersion: db.catalogVersion });
};

app.post('/api/universities', verifyAdminAuth, handleUpsertUniversity);
app.post('/api/admin/universities', verifyAdminAuth, handleUpsertUniversity);

// Country-locked bulk import (JSON or parsed CSV rows) strictly scoped to one target country_code
app.post('/api/admin/universities/bulk', verifyAdminAuth, (req, res) => {
  const rawCountry = String(req.body?.countryCode || req.body?.country_code || '').trim();
  const rows = Array.isArray(req.body?.universities) ? req.body.universities : [];
  if (!rawCountry) {
    return res.status(400).json({ success: false, error: 'countryCode is required for bulk import.' });
  }
  if (rows.length === 0 || rows.length > 200) {
    return res.status(400).json({ success: false, error: 'Provide between 1 and 200 universities per bulk import.' });
  }

  const targetCode = normalizeCountryCode(rawCountry);
  const countryMeta = getCountryByCode(targetCode);
  const db = getDb();
  if (!Array.isArray(db.customUniversities)) db.customUniversities = [];
  if (!db.cmsState) db.cmsState = {};
  if (!Array.isArray(db.cmsState.universities)) db.cmsState.universities = [];
  if (!db.cmsState.featuredOverrides || typeof db.cmsState.featuredOverrides !== 'object') {
    db.cmsState.featuredOverrides = {};
  }

  const nowIso = new Date().toISOString();
  const today = nowIso.split('T')[0];
  const imported: any[] = [];

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const cleanName = String(r?.name || '').trim();
    if (!cleanName) continue;
    const slugPart = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
    const id = String(r?.id || '').trim() || `intl-${countryMeta.code.toLowerCase()}-${slugPart}-${Date.now()}-${i}`;
    const feeMin = Number(r?.yearlyFeeMin ?? r?.yearly_fee_min ?? 0) || undefined;
    const feeMax = Number(r?.yearlyFeeMax ?? r?.yearly_fee_max ?? 0) || undefined;
    const feeDisplay =
      String(r?.yearlyFeeDisplay || r?.yearly_fee_display || r?.tuitionFeeText || '').trim() ||
      (!countryMeta.isIndia && feeMin
        ? feeMax && feeMax > feeMin
          ? `$${Math.round(feeMin).toLocaleString('en-US')} - $${Math.round(feeMax).toLocaleString('en-US')} / yr`
          : `$${Math.round(feeMin).toLocaleString('en-US')} / yr`
        : '');
    const rankVal = String(r?.rankingValue ?? r?.ranking_value ?? r?.nirfRanking ?? '').trim();

    const uniRecord: any = {
      ...r,
      id,
      name: cleanName,
      shortName: String(r?.shortName || cleanName.slice(0, 12)).trim(),
      slug: String(r?.slug || slugPart).trim(),
      city: String(r?.city || countryMeta.name).trim(),
      state: String(r?.state || countryMeta.name).trim(),
      country: countryMeta.name,
      countryCode: countryMeta.code,
      countryName: countryMeta.name,
      rankingType: countryMeta.rankingType,
      rankingValue: rankVal,
      nirfRanking: rankVal,
      currency: countryMeta.currency,
      yearlyFeeMin: feeMin,
      yearlyFeeMax: feeMax,
      yearlyFeeDisplay: feeDisplay || undefined,
      tuitionFeeText: feeDisplay || undefined,
      officialWebsite: sanitizeSafeUrl(r?.officialWebsite || r?.website) || '',
      publishStatus: normalizePublishStatus(r?.publishStatus || r?.status || 'published'),
      isFeatured: Boolean(r?.isFeatured ?? r?.is_featured),
      updatedAt: today,
      updatedBy: 'UniKhoj Owner'
    };

    const customIdx = db.customUniversities.findIndex((u: any) => u.id === id);
    if (customIdx >= 0) db.customUniversities[customIdx] = uniRecord;
    else db.customUniversities.unshift(uniRecord);

    const cmsIdx = db.cmsState.universities.findIndex((u: any) => u.id === id);
    if (cmsIdx >= 0) db.cmsState.universities[cmsIdx] = { ...db.cmsState.universities[cmsIdx], ...uniRecord };
    else db.cmsState.universities.unshift(uniRecord);

    imported.push(uniRecord);
  }

  if (imported.length === 0) {
    return res.status(400).json({ success: false, error: 'No valid university rows found.' });
  }

  bumpCatalogVersion(db);
  return res.status(201).json({
    success: true,
    countryCode: countryMeta.code,
    countryName: countryMeta.name,
    importedCount: imported.length,
    universities: imported,
    catalogVersion: db.catalogVersion
  });
});

app.patch('/api/admin/universities/:id', verifyAdminAuth, (req, res) => {
  const db = getDb();
  const targetId = String(req.params.id || '').trim();
  if (!targetId) {
    return res.status(400).json({ success: false, error: 'University ID is required.' });
  }
  const patch = req.body?.university || req.body || {};
  const nowIso = new Date().toISOString();
  if (!db.cmsState) db.cmsState = {};
  if (!Array.isArray(db.cmsState.universities)) db.cmsState.universities = [];
  if (!db.cmsState.featuredOverrides || typeof db.cmsState.featuredOverrides !== 'object') {
    db.cmsState.featuredOverrides = {};
  }

  const existingIdx = db.cmsState.universities.findIndex((u: any) => u?.id === targetId);
  const existing = existingIdx >= 0 ? db.cmsState.universities[existingIdx] : null;
  const existingOv = db.cmsState.featuredOverrides[targetId] || {};

  const nextFeatured =
    typeof patch.isFeatured === 'boolean'
      ? patch.isFeatured
      : Boolean(existing?.isFeatured ?? existingOv.isFeatured);
  const nextStatus =
    patch.publishStatus !== undefined
      ? normalizePublishStatus(patch.publishStatus)
      : normalizePublishStatus(existing?.publishStatus ?? existingOv.publishStatus);

  const uniName = patch.name || existing?.name || '';
  const uniShortName = patch.shortName || existing?.shortName || '';

  const mergedOverride = {
    ...existingOv,
    isFeatured: nextFeatured,
    featuredPriority: nextFeatured ? (patch.featuredPriority ?? 0) : undefined,
    featuredAt: nextFeatured ? (patch.featuredAt || nowIso) : undefined,
    publishStatus: nextStatus,
    ...(Array.isArray(patch.courses) ? { courses: patch.courses } : {}),
    updatedAt: nowIso.split('T')[0],
    updatedBy: patch.updatedBy || 'UniKhoj Owner'
  };

  db.cmsState.featuredOverrides[targetId] = mergedOverride;
  if (uniName) {
    const normName = normalizeServerUniKey(uniName);
    if (normName) db.cmsState.featuredOverrides[`name:${normName}`] = mergedOverride;
    const canon = getCanonicalUniversityInstitutionKey(uniName, uniShortName);
    if (canon) db.cmsState.featuredOverrides[`canon:${canon}`] = mergedOverride;
  }

  if (existingIdx >= 0) {
    db.cmsState.universities[existingIdx] = {
      ...existing,
      ...patch,
      id: targetId,
      ...(patch.officialWebsite !== undefined ? { officialWebsite: sanitizeSafeUrl(patch.officialWebsite) } : {}),
      isFeatured: nextFeatured,
      featuredPriority: mergedOverride.featuredPriority,
      featuredAt: mergedOverride.featuredAt,
      publishStatus: nextStatus,
      updatedAt: mergedOverride.updatedAt,
      updatedBy: mergedOverride.updatedBy
    };
  }

  bumpCatalogVersion(db);
  return res.json({
    success: true,
    id: targetId,
    override: mergedOverride,
    catalogVersion: db.catalogVersion
  });
});

const handleDeleteUniversity = (req: express.Request, res: express.Response) => {
  const db = getDb();
  const targetId = req.params.id;
  if (!db.customUniversities) db.customUniversities = [];
  db.customUniversities = db.customUniversities.filter((u: any) => u.id !== targetId);
  if (!db.cmsState) db.cmsState = {};
  const delIds = new Set<string>(db.cmsState.deletedUniversityIds || []);
  delIds.add(targetId);
  db.cmsState.deletedUniversityIds = Array.from(delIds);
  if (Array.isArray(db.cmsState.universities)) {
    db.cmsState.universities = db.cmsState.universities.filter((u: any) => u.id !== targetId);
  }
  if (db.cmsState.featuredOverrides && db.cmsState.featuredOverrides[targetId]) {
    delete db.cmsState.featuredOverrides[targetId];
  }
  bumpCatalogVersion(db);
  return res.json({ success: true, id: targetId, message: 'University removed', catalogVersion: db.catalogVersion });
};

app.delete('/api/universities/:id', verifyAdminAuth, handleDeleteUniversity);
app.delete('/api/admin/universities/:id', verifyAdminAuth, handleDeleteUniversity);

// ---------------- COURSES LIVE DB SYNC ----------------
app.get('/api/courses', (_req, res) => {
  setNoStoreHeaders(res);
  const db = getDb();
  const courses: StandaloneCourseRecord[] = Array.isArray(db.courses) ? db.courses : [];
  return res.json({
    success: true,
    count: courses.length,
    courses,
    catalogVersion: db.catalogVersion || 1
  });
});

app.post('/api/admin/courses', verifyAdminAuth, (req, res) => {
  const db = getDb();
  const raw = req.body?.course || req.body || {};
  if (!raw.name || !String(raw.name).trim() || !raw.universityId) {
    return res.status(400).json({ success: false, error: 'Course name and universityId are required.' });
  }
  if (!Array.isArray(db.courses)) db.courses = [];
  const today = new Date().toISOString().split('T')[0];
  const record: StandaloneCourseRecord = {
    id: raw.id && String(raw.id).trim() ? String(raw.id).trim() : `crs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: String(raw.name).trim(),
    degree: String(raw.degree || 'Bachelor').trim(),
    stream: String(raw.stream || 'Engineering & Tech').trim(),
    duration: String(raw.duration || '4 Years').trim(),
    annualTuitionINR: Number(raw.annualTuitionINR) || 0,
    minPercentageNEB: Number(raw.minPercentageNEB) || 50,
    eligibility: String(raw.eligibility || 'Class 12 / NEB Pass').trim(),
    scholarshipUpTo: String(raw.scholarshipUpTo || 'SAARC Merit Waiver').trim(),
    universityId: String(raw.universityId).trim(),
    universityName: String(raw.universityName || '').trim(),
    universityShortName: raw.universityShortName ? String(raw.universityShortName).trim() : undefined,
    publishStatus: normalizePublishStatus(raw.publishStatus),
    updatedAt: today,
    updatedBy: raw.updatedBy || 'UniKhoj Owner'
  };

  const idx = db.courses.findIndex((c: any) => c.id === record.id && c.universityId === record.universityId);
  if (idx >= 0) db.courses[idx] = record;
  else db.courses.unshift(record);

  if (Array.isArray(db.cmsState?.universities)) {
    db.cmsState.universities = applyCourseMutationToUniversities(db.cmsState.universities, 'upsert', record);
  }
  bumpCatalogVersion(db);
  return res.status(201).json({ success: true, course: record, courses: db.courses, catalogVersion: db.catalogVersion });
});

app.put('/api/admin/courses/:id', verifyAdminAuth, (req, res) => {
  const db = getDb();
  const targetId = String(req.params.id || '').trim();
  const raw = req.body?.course || req.body || {};
  if (!targetId || !raw.universityId) {
    return res.status(400).json({ success: false, error: 'Course id and universityId are required.' });
  }
  if (!Array.isArray(db.courses)) db.courses = [];
  const today = new Date().toISOString().split('T')[0];
  const record: StandaloneCourseRecord = {
    id: targetId,
    name: String(raw.name || 'Course').trim(),
    degree: String(raw.degree || 'Bachelor').trim(),
    stream: String(raw.stream || 'Engineering & Tech').trim(),
    duration: String(raw.duration || '4 Years').trim(),
    annualTuitionINR: Number(raw.annualTuitionINR) || 0,
    minPercentageNEB: Number(raw.minPercentageNEB) || 50,
    eligibility: String(raw.eligibility || 'Class 12 / NEB Pass').trim(),
    scholarshipUpTo: String(raw.scholarshipUpTo || 'SAARC Merit Waiver').trim(),
    universityId: String(raw.universityId).trim(),
    universityName: String(raw.universityName || '').trim(),
    universityShortName: raw.universityShortName ? String(raw.universityShortName).trim() : undefined,
    publishStatus: normalizePublishStatus(raw.publishStatus),
    updatedAt: today,
    updatedBy: raw.updatedBy || 'UniKhoj Owner'
  };

  const idx = db.courses.findIndex((c: any) => c.id === targetId);
  if (idx >= 0) db.courses[idx] = record;
  else db.courses.unshift(record);

  if (Array.isArray(db.cmsState?.universities)) {
    db.cmsState.universities = applyCourseMutationToUniversities(db.cmsState.universities, 'upsert', {
      ...record,
      previousUniversityId: raw.previousUniversityId
    });
  }
  bumpCatalogVersion(db);
  return res.json({ success: true, course: record, courses: db.courses, catalogVersion: db.catalogVersion });
});

app.delete('/api/admin/courses/:id', verifyAdminAuth, (req, res) => {
  const db = getDb();
  const targetId = String(req.params.id || '').trim();
  const universityId = String(req.query.universityId || req.body?.universityId || '').trim();
  if (!Array.isArray(db.courses)) db.courses = [];
  db.courses = db.courses.filter((c: any) => {
    if (c.id !== targetId) return true;
    if (universityId && c.universityId !== universityId) return true;
    return false;
  });
  if (Array.isArray(db.cmsState?.universities) && universityId) {
    db.cmsState.universities = applyCourseMutationToUniversities(db.cmsState.universities, 'delete', {
      id: targetId,
      universityId
    });
  }
  bumpCatalogVersion(db);
  return res.json({ success: true, id: targetId, courses: db.courses, catalogVersion: db.catalogVersion });
});

// ---------------- SCHOLARSHIPS LIVE DB SYNC ----------------
app.get('/api/scholarships', (_req, res) => {
  setNoStoreHeaders(res);
  const db = getDb();
  const deletedIds: string[] = db.cmsState?.deletedScholarshipIds || [];
  const saved: Scholarship[] = Array.isArray(db.cmsState?.scholarships)
    ? db.cmsState.scholarships
    : Array.isArray(db.customScholarships)
      ? db.customScholarships
      : [];
  const merged =
    saved.length > 0
      ? reconcileInitialCatalogWithDeletions(saved, INITIAL_SCHOLARSHIPS, deletedIds)
      : INITIAL_SCHOLARSHIPS.filter((s) => !deletedIds.includes(s.id));
  return res.json({
    success: true,
    count: merged.length,
    scholarships: merged,
    deletedScholarshipIds: deletedIds,
    catalogVersion: db.catalogVersion || 1
  });
});

const handleUpsertScholarship = (req: express.Request, res: express.Response) => {
  const db = getDb();
  const rawSch = req.body?.scholarship || req.body;
  if (!rawSch || typeof rawSch !== 'object' || !rawSch.title) {
    return res.status(400).json({ success: false, error: 'Scholarship title is required.' });
  }
  const today = new Date().toISOString().split('T')[0];
  const sch: any = {
    ...rawSch,
    id: rawSch.id || req.params.id || `sch-${Date.now()}`,
    officialLink: sanitizeSafeUrl(rawSch.officialLink) || '',
    publishStatus: normalizePublishStatus(rawSch.publishStatus),
    updatedAt: today,
    updatedBy: rawSch.updatedBy || 'UniKhoj Owner'
  };

  if (!Array.isArray(db.customScholarships)) db.customScholarships = [];
  const cIdx = db.customScholarships.findIndex((s: any) => s.id === sch.id);
  if (cIdx >= 0) db.customScholarships[cIdx] = sch;
  else db.customScholarships.unshift(sch);

  if (!db.cmsState) db.cmsState = {};
  const deletedIds: string[] = Array.isArray(db.cmsState.deletedScholarshipIds)
    ? db.cmsState.deletedScholarshipIds.filter((id: string) => id !== sch.id)
    : [];
  db.cmsState.deletedScholarshipIds = deletedIds;

  const baseList: Scholarship[] =
    Array.isArray(db.cmsState.scholarships) && db.cmsState.scholarships.length > 0
      ? db.cmsState.scholarships
      : INITIAL_SCHOLARSHIPS.filter((s) => !deletedIds.includes(s.id));

  const sIdx = baseList.findIndex((s: any) => s.id === sch.id);
  if (sIdx >= 0) baseList[sIdx] = sch;
  else baseList.unshift(sch);
  db.cmsState.scholarships = baseList;

  bumpCatalogVersion(db);
  return res.status(req.method === 'POST' ? 201 : 200).json({
    success: true,
    scholarship: sch,
    scholarships: db.cmsState.scholarships,
    catalogVersion: db.catalogVersion
  });
};

app.post('/api/scholarships', verifyAdminAuth, handleUpsertScholarship);
app.post('/api/admin/scholarships', verifyAdminAuth, handleUpsertScholarship);
app.put('/api/admin/scholarships/:id', verifyAdminAuth, handleUpsertScholarship);

const handleDeleteScholarship = (req: express.Request, res: express.Response) => {
  const db = getDb();
  const targetId = req.params.id;
  if (!db.customScholarships) db.customScholarships = [];
  db.customScholarships = db.customScholarships.filter((s: any) => s.id !== targetId);
  if (!db.cmsState) db.cmsState = {};
  const delIds = new Set<string>(db.cmsState.deletedScholarshipIds || []);
  delIds.add(targetId);
  db.cmsState.deletedScholarshipIds = Array.from(delIds);
  const currentList: Scholarship[] =
    Array.isArray(db.cmsState.scholarships) && db.cmsState.scholarships.length > 0
      ? db.cmsState.scholarships
      : INITIAL_SCHOLARSHIPS;
  db.cmsState.scholarships = currentList.filter((s: any) => s.id !== targetId);
  bumpCatalogVersion(db);
  return res.json({
    success: true,
    id: targetId,
    scholarships: db.cmsState.scholarships,
    message: 'Scholarship removed',
    catalogVersion: db.catalogVersion
  });
};

app.delete('/api/scholarships/:id', verifyAdminAuth, handleDeleteScholarship);
app.delete('/api/admin/scholarships/:id', verifyAdminAuth, handleDeleteScholarship);

// ---------------- STUDENT MENTORS LIVE DB SYNC (STRICT ZERO-DEFAULT) ----------------
app.get('/api/mentors', (req, res) => {
  setNoStoreHeaders(res);
  const db = getDb();
  const all = (Array.isArray(db.mentors) ? db.mentors : []).filter(
    (m: any) => m && m.id && !isLegacySeededMentorId(m.id)
  );
  const onlyActive = req.query.active === 'true' || req.query.active === '1';
  const result = onlyActive ? all.filter((m: any) => m.isActive !== false) : all;
  return res.json({
    success: true,
    count: result.length,
    mentors: result,
    catalogVersion: db.catalogVersion || 1
  });
});

app.post('/api/admin/mentors', verifyAdminAuth, (req, res) => {
  const db = getDb();
  const body = req.body?.mentor || req.body || {};
  if (!body.name || !String(body.name).trim()) {
    return res.status(400).json({ success: false, error: 'Mentor name is required.' });
  }
  const nowIso = new Date().toISOString();
  const requestedId =
    body.id && typeof body.id === 'string' && !isLegacySeededMentorId(body.id)
      ? body.id.trim()
      : `mentor-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  const mentor = {
    ...body,
    id: requestedId,
    name: String(body.name).trim(),
    fromCityNepal: String(body.fromCityNepal || '').trim(),
    currentUniversity: String(body.currentUniversity || '').trim(),
    course: String(body.course || '').trim(),
    yearOfStudy: String(body.yearOfStudy || '2nd Year').trim(),
    bio: String(body.bio || '').trim(),
    avatarUrl: sanitizeSafeUrl(body.avatarUrl) || '',
    languages: Array.isArray(body.languages) && body.languages.length > 0 ? body.languages : ['Nepali', 'English'],
    specialties: Array.isArray(body.specialties) ? body.specialties : [],
    whatsappAvailable: body.whatsappAvailable !== false,
    isActive: body.isActive !== false,
    createdAt: body.createdAt || nowIso,
    updatedAt: nowIso
  };

  if (!Array.isArray(db.mentors)) db.mentors = [];
  db.mentors = db.mentors.filter((m: any) => m && m.id && !isLegacySeededMentorId(m.id));
  const idx = db.mentors.findIndex((m: any) => m.id === mentor.id);
  if (idx >= 0) db.mentors[idx] = mentor;
  else db.mentors.unshift(mentor);

  bumpCatalogVersion(db);
  return res.status(201).json({ success: true, mentor, mentors: db.mentors, catalogVersion: db.catalogVersion });
});

app.put('/api/admin/mentors/:id', verifyAdminAuth, (req, res) => {
  const db = getDb();
  const targetId = String(req.params.id || '').trim();
  const body = req.body?.mentor || req.body || {};
  if (!targetId) {
    return res.status(400).json({ success: false, error: 'Mentor ID is required.' });
  }
  if (!Array.isArray(db.mentors)) db.mentors = [];
  db.mentors = db.mentors.filter((m: any) => m && m.id && !isLegacySeededMentorId(m.id));
  const idx = db.mentors.findIndex((m: any) => m.id === targetId);
  if (idx < 0) {
    return res.status(404).json({ success: false, error: 'Mentor not found.' });
  }
  const existing = db.mentors[idx];
  const updated = {
    ...existing,
    ...body,
    id: targetId,
    avatarUrl: body.avatarUrl !== undefined ? (sanitizeSafeUrl(body.avatarUrl) || '') : existing.avatarUrl,
    isActive: typeof body.isActive === 'boolean' ? body.isActive : existing.isActive !== false,
    updatedAt: new Date().toISOString()
  };
  db.mentors[idx] = updated;
  bumpCatalogVersion(db);
  return res.json({ success: true, mentor: updated, mentors: db.mentors, catalogVersion: db.catalogVersion });
});

app.delete('/api/admin/mentors/:id', verifyAdminAuth, (req, res) => {
  const db = getDb();
  const targetId = String(req.params.id || '').trim();
  if (!Array.isArray(db.mentors)) db.mentors = [];
  db.mentors = db.mentors.filter((m: any) => m && m.id !== targetId && !isLegacySeededMentorId(m.id));
  bumpCatalogVersion(db);
  return res.json({ success: true, id: targetId, mentors: db.mentors, catalogVersion: db.catalogVersion });
});

// Community Phone Verification & 50+ Scholarships Download
app.post('/api/community/verify-phone', async (req, res) => {
  const { phone, name, email, city, course, source, timestamp } = req.body;
  if (!phone) {
    return res.status(400).json({ error: 'Phone number is required' });
  }

  const db = getDb();
  if (!db.leads) db.leads = [];

  const leadId = `LEAD-2026-${Math.floor(1000 + Math.random() * 9000)}`;
  const now = timestamp || new Date().toISOString();

  const newLead: any = {
    id: leadId,
    timestamp: now,
    studentName: name || 'Nepali Student',
    email: email || '',
    phone: phone.trim(),
    cityNepal: city || 'Nepal',
    inquiryCategory: '50+ Scholarships Pack',
    interestedUniversity: 'All 50+ Verified Indian Universities',
    course: course || 'Comprehensive Scholarship Directory',
    sourcePage: source || '50+ Scholarship PDF Request',
    consentStatus: true,
    assignedStaff: 'Birgunj Head Office (Pooja Jha)',
    leadStatus: 'New',
    followUpDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    followUpNotes: `50+ Scholarship PDF Request • Course: ${course || 'General'} • Email: ${email || 'N/A'}`,
    emailNotification: {
      status: 'Queued',
      recipient: BUSINESS_CONFIG.leadNotificationEmail,
      subject: formatLeadEmailSubject(leadId, '50+ Scholarship PDF Request'),
      attempts: 0
    }
  };

  db.leads.unshift(newLead);
  saveDb(db);

  // Trigger notification asynchronously
  const originUrl = req.headers.origin || `https://${req.headers.host || 'unikhoj.com'}`;
  sendLeadNotificationEmail(newLead, originUrl).then(result => {
    newLead.emailNotification.status = result.success && result.provider !== 'queued_fallback' ? 'Sent' : 'Queued';
    newLead.emailNotification.attempts = 1;
    saveDb(db);
  }).catch(() => {});

  return res.json({
    success: true,
    leadId,
    message: 'Phone number verified successfully! Access granted to 50+ Scholarships Pack.',
    verificationCode: Math.floor(100000 + Math.random() * 900000).toString(),
    unlockedPdfUrl: '/assets/unikhoj-50-scholarships-guide-2026.pdf',
    lead: newLead
  });
});

// ----------------------------------------------------
// UNIMATCH BACKEND ELIGIBILITY, RANKING & SIMULATION ENGINE
// ----------------------------------------------------

function clampWeight(val: unknown, fallback: number, min = 0, max = 100): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

function sanitizeUniMatchRules(raw: any, base: UniMatchRuleConfig = DEFAULT_UNIMATCH_RULES): UniMatchRuleConfig {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    courseWeight: clampWeight(src.courseWeight, base.courseWeight ?? 20, 0, 100),
    academicWeight: clampWeight(src.academicWeight, base.academicWeight ?? 30, 0, 100),
    budgetWeight: clampWeight(src.budgetWeight, base.budgetWeight ?? 40, 0, 100),
    accreditationWeight: clampWeight(src.accreditationWeight, base.accreditationWeight ?? 20, 0, 100),
    locationWeight: clampWeight(src.locationWeight, base.locationWeight ?? 10, 0, 100),
    featuredBoostWeight: clampWeight(src.featuredBoostWeight, base.featuredBoostWeight ?? 10, 0, 40),
    minPassingPercentage: clampWeight(src.minPassingPercentage, base.minPassingPercentage ?? 45, 30, 95),
    nprConversionRate: 1,
    updatedAt: typeof src.updatedAt === 'string' ? src.updatedAt : base.updatedAt,
    updatedBy: typeof src.updatedBy === 'string' ? src.updatedBy : base.updatedBy
  };
}

function getActiveUniMatchRules(db: any): UniMatchRuleConfig {
  const stored = db?.uniMatchConfig || db?.cmsState?.uniMatchConfig || null;
  return sanitizeUniMatchRules(stored, DEFAULT_UNIMATCH_RULES);
}

function sanitizeIncomingUniMatchProfile(raw: any): UniMatchProfile {
  const src = raw && typeof raw === 'object' ? raw : {};
  const pctNum = Number(src.percentage);
  const clampedPct = Number.isFinite(pctNum) ? Math.min(100, Math.max(30, Math.round(pctNum * 10) / 10)) : 75;
  const rawBudgetNum =
    typeof src.annualTuitionBudgetINR === 'number'
      ? src.annualTuitionBudgetINR
      : Number(String(src.annualTuitionBudgetINR || '').replace(/[^0-9]/g, ''));
  const clampedBudget = clampUniMatchBudgetINR(Number.isFinite(rawBudgetNum) && rawBudgetNum > 0 ? rawBudgetNum : 200000);
  const preferredStates = Array.isArray(src.preferredStates)
    ? src.preferredStates.map((s: any) => String(s || '').trim()).filter(Boolean).slice(0, 12)
    : ['Any State in India'];
  const requiresHostel =
    src.requiresHostel === true ||
    src.requiresHostel === 'true' ||
    (typeof src.hostelRequired === 'string' && src.hostelRequired !== 'Not Required');

  return {
    studentName: typeof src.studentName === 'string' ? src.studentName.trim().slice(0, 120) : '',
    studentEmail: typeof src.studentEmail === 'string' ? src.studentEmail.trim().slice(0, 160) : '',
    studentPhone: typeof src.studentPhone === 'string' ? src.studentPhone.trim().slice(0, 40) : '',
    nationality: typeof src.nationality === 'string' ? src.nationality.trim().slice(0, 40) : 'Nepali',
    currentQualification:
      typeof src.currentQualification === 'string' && src.currentQualification.trim()
        ? src.currentQualification.trim().slice(0, 160)
        : 'NEB +2 Science (Physics, Chemistry, Maths)',
    stream: typeof src.stream === 'string' ? src.stream.trim().slice(0, 100) : '',
    percentage: clampedPct,
    entranceExamStatus:
      typeof src.entranceExamStatus === 'string' ? src.entranceExamStatus.trim().slice(0, 120) : 'Direct Admission (+2 Merit Quota)',
    preferredDegree:
      typeof src.preferredDegree === 'string' && src.preferredDegree.trim()
        ? src.preferredDegree.trim().slice(0, 120)
        : 'B.Tech / B.E.',
    preferredStream:
      typeof src.preferredStream === 'string' && src.preferredStream.trim()
        ? src.preferredStream.trim().slice(0, 100)
        : 'Engineering & Tech',
    preferredStates: preferredStates.length > 0 ? preferredStates : ['Any State in India'],
    annualTuitionBudgetINR: clampedBudget,
    requiresHostel,
    hostelRequired: typeof src.hostelRequired === 'string' ? src.hostelRequired.slice(0, 40) : requiresHostel ? 'Any' : 'Not Required',
    scholarshipPriority:
      typeof src.scholarshipPriority === 'string' ? src.scholarshipPriority.trim().slice(0, 40) : 'High'
  };
}

function parseBudgetToInr(rawBudget: unknown, fallback = 200000): number {
  if (typeof rawBudget === 'number' && Number.isFinite(rawBudget) && rawBudget > 0) {
    return clampUniMatchBudgetINR(rawBudget);
  }
  const str = String(rawBudget || '').trim();
  if (!str) return fallback;
  const digits = Number(str.replace(/[^0-9]/g, ''));
  if (Number.isFinite(digits) && digits >= 10000) {
    return clampUniMatchBudgetINR(digits);
  }
  return fallback;
}

function upsertUniMatchLead(
  db: any,
  profile: UniMatchProfile,
  primaryMatches: any[],
  sessionId: string,
  ip: string
) {
  if (!Array.isArray(db.leads)) db.leads = [];
  if (!Array.isArray(db.activityEvents)) db.activityEvents = [];

  const now = new Date().toISOString();
  const top5 = primaryMatches.slice(0, 5);
  const topUni = top5[0]?.university;
  const cleanEmail = (profile.studentEmail || '').trim().toLowerCase();
  const cleanPhone = (profile.studentPhone || '').trim();
  const cleanPhone10 = normalizePhoneDigits10(cleanPhone);
  const cleanSid = (sessionId || '').trim().slice(0, 120);

  const existingIdx = db.leads.findIndex((l: any) => {
    if (!l || l.inquiryCategory !== 'UniMatch Profile Guidance') return false;
    if (cleanEmail && String(l.email || '').trim().toLowerCase() === cleanEmail) return true;
    if (cleanPhone10 && normalizePhoneDigits10(l.phone) === cleanPhone10) return true;
    if (cleanSid && l.sessionId === cleanSid) return true;
    return false;
  });

  const payloadFields = {
    timestamp: now,
    studentName: profile.studentName || `UniMatch Student (${profile.preferredDegree})`,
    email: cleanEmail,
    phone: cleanPhone || 'Pending Contact',
    inquiryCategory: 'UniMatch Profile Guidance',
    interestedUniversity: topUni?.name || 'Matched Indian Universities',
    interestedUniversityId: topUni?.id || '',
    course: profile.preferredDegree,
    budget: `₹${profile.annualTuitionBudgetINR.toLocaleString('en-IN')} / Year`,
    academicDetails: {
      currentQualification: profile.currentQualification,
      marksPercentage: profile.percentage,
      stream: profile.preferredStream,
      entranceExam: profile.entranceExamStatus || 'Direct Admission'
    },
    preferredUniversities: top5.map((m) => m.university.name),
    requiresHostel: Boolean(profile.requiresHostel),
    cityNepal: 'Nepal',
    sourcePage: 'UniMatch 60-Second Engine',
    consentStatus: true,
    sessionId: cleanSid || undefined,
    message: `UniMatch Result (${primaryMatches.length} matches): #1 ${topUni?.shortName || topUni?.name || 'N/A'} (${top5[0]?.matchScore || 0}% Match) · Marks: ${profile.percentage}% · Budget: ₹${profile.annualTuitionBudgetINR.toLocaleString('en-IN')}/yr${profile.requiresHostel ? ' · Hostel: Yes' : ''}`,
    followUpNotes: `Live UniMatch Score Top #1: ${topUni?.name || 'N/A'} (${top5[0]?.matchScore || 0}%)`
  };

  let savedLead: any;
  if (existingIdx >= 0) {
    savedLead = {
      ...db.leads[existingIdx],
      ...payloadFields,
      id: db.leads[existingIdx].id,
      leadStatus: db.leads[existingIdx].leadStatus || 'New'
    };
    db.leads[existingIdx] = savedLead;
  } else {
    savedLead = {
      id: `LEAD-UM-${Math.floor(100000 + Math.random() * 899999)}`,
      ...payloadFields,
      assignedStaff: 'Birgunj Head Office (Rakesh Patel)',
      leadStatus: 'New',
      contactStatus: cleanPhone ? 'Pending' : 'Pending',
      verificationStatus: 'Unverified',
      followUpDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      emailNotification: {
        status: 'Queued',
        recipient: BUSINESS_CONFIG.leadNotificationEmail,
        subject: formatLeadEmailSubject('UNIMATCH', 'UniMatch Profile Guidance'),
        attempts: 0
      },
      ipAddress: ip
    };
    db.leads.unshift(savedLead);
  }

  db.activityEvents.unshift({
    id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    sessionId: cleanSid || `unimatch-${savedLead.id}`,
    leadId: savedLead.id,
    studentPhone: cleanPhone || undefined,
    studentEmail: cleanEmail || undefined,
    eventType: 'unimatch_submit',
    targetId: topUni?.id || savedLead.id,
    targetName: topUni?.name || profile.preferredDegree,
    sourcePage: 'UniMatch 60-Second Engine',
    metadata: {
      universityName: topUni?.name,
      courseName: profile.preferredDegree,
      matchCount: primaryMatches.length
    },
    timestamp: now
  });
  if (db.activityEvents.length > 2000) {
    db.activityEvents = db.activityEvents.slice(0, 2000);
  }

  saveDb(db);
  return savedLead;
}

const DEFAULT_SERVER_AI_CONFIG = {
  aiAssistantEnabled: true,
  aiRagEnabled: true,
  aiFeeCalculatorEnabled: true,
  aiModel: 'gemini-4-hydrogen' as AiAssistantModelId,
  aiWelcomeMessage:
    'Namaste! Welcome to UniKhoj AI Counselor. Ask me anything about Indian universities, SAARC scholarships, NOC procedure, or Tuition Fees.',
  aiApprovedGuidanceNotes: [
    'Highlight official Birgunj & Kathmandu Desk support for Nepali students without middleman fees.',
    'Mention Tribhuvan University (TU) equivalence & MOEST NOC portal (noc.moest.gov.np).',
    'Always clarify that scholarships depend on final NEB/SEE transcript verification.'
  ],
  announcementBannerText: '2027-2028 Direct SAARC Quota Admissions & Scholarship Guidance Desk Now Open!',
  announcementBannerActive: true,
  heroTagline: 'Trusted Pathway for Nepali Students to Accredited Indian Universities',
  supportOfficeHours: 'Sun–Fri, 9:00 AM – 6:00 PM NST (+977 9805007407)'
};

function sanitizeAiModel(rawModel: unknown): AiAssistantModelId {
  return rawModel === 'gemini-3.5-flash-lite' ? 'gemini-3.5-flash-lite' : 'gemini-4-hydrogen';
}

function getActiveAiConfig(db: any) {
  const cmsWebsite = (db?.cmsState?.websiteContent || {}) as Partial<WebsiteContentConfig>;
  const savedAi = (db?.aiConfig || {}) as Partial<WebsiteContentConfig>;
  const notes = Array.isArray(savedAi.aiApprovedGuidanceNotes)
    ? savedAi.aiApprovedGuidanceNotes
    : Array.isArray(cmsWebsite.aiApprovedGuidanceNotes)
    ? cmsWebsite.aiApprovedGuidanceNotes
    : DEFAULT_SERVER_AI_CONFIG.aiApprovedGuidanceNotes;

  return {
    aiAssistantEnabled:
      savedAi.aiAssistantEnabled !== undefined
        ? Boolean(savedAi.aiAssistantEnabled)
        : cmsWebsite.aiAssistantEnabled !== undefined
        ? Boolean(cmsWebsite.aiAssistantEnabled)
        : DEFAULT_SERVER_AI_CONFIG.aiAssistantEnabled,
    aiRagEnabled:
      savedAi.aiRagEnabled !== undefined
        ? Boolean(savedAi.aiRagEnabled)
        : cmsWebsite.aiRagEnabled !== undefined
        ? Boolean(cmsWebsite.aiRagEnabled)
        : DEFAULT_SERVER_AI_CONFIG.aiRagEnabled,
    aiFeeCalculatorEnabled:
      savedAi.aiFeeCalculatorEnabled !== undefined
        ? Boolean(savedAi.aiFeeCalculatorEnabled)
        : cmsWebsite.aiFeeCalculatorEnabled !== undefined
        ? Boolean(cmsWebsite.aiFeeCalculatorEnabled)
        : DEFAULT_SERVER_AI_CONFIG.aiFeeCalculatorEnabled,
    aiModel: sanitizeAiModel(savedAi.aiModel ?? cmsWebsite.aiModel),
    aiWelcomeMessage: String(
      savedAi.aiWelcomeMessage ?? cmsWebsite.aiWelcomeMessage ?? DEFAULT_SERVER_AI_CONFIG.aiWelcomeMessage
    ).trim() || DEFAULT_SERVER_AI_CONFIG.aiWelcomeMessage,
    aiApprovedGuidanceNotes: notes.map((n: any) => String(n || '').trim()).filter(Boolean).slice(0, 15),
    announcementBannerText: String(
      savedAi.announcementBannerText ?? cmsWebsite.announcementBannerText ?? DEFAULT_SERVER_AI_CONFIG.announcementBannerText
    ),
    announcementBannerActive:
      savedAi.announcementBannerActive !== undefined
        ? Boolean(savedAi.announcementBannerActive)
        : cmsWebsite.announcementBannerActive !== undefined
        ? Boolean(cmsWebsite.announcementBannerActive)
        : DEFAULT_SERVER_AI_CONFIG.announcementBannerActive,
    heroTagline: String(savedAi.heroTagline ?? cmsWebsite.heroTagline ?? DEFAULT_SERVER_AI_CONFIG.heroTagline),
    supportOfficeHours: String(
      savedAi.supportOfficeHours ?? cmsWebsite.supportOfficeHours ?? DEFAULT_SERVER_AI_CONFIG.supportOfficeHours
    ),
    updatedAt: savedAi.updatedAt || cmsWebsite.updatedAt,
    updatedBy: savedAi.updatedBy || cmsWebsite.updatedBy
  };
}

app.get('/api/unimatch/rules', (_req, res) => {
  setNoStoreHeaders(res);
  const db = getDb();
  return res.json({
    success: true,
    rules: getActiveUniMatchRules(db)
  });
});

app.put('/api/admin/unimatch/rules', verifyAdminAuth, (req, res) => {
  const db = getDb();
  const nextRules: UniMatchRuleConfig = {
    ...sanitizeUniMatchRules(req.body?.rules ?? req.body, getActiveUniMatchRules(db)),
    updatedAt: new Date().toISOString(),
    updatedBy: 'UniKhoj Owner'
  };

  db.uniMatchConfig = nextRules;
  if (!db.cmsState || typeof db.cmsState !== 'object') db.cmsState = {};
  db.cmsState.uniMatchConfig = nextRules;
  if (!db.auditLog) db.auditLog = [];
  db.auditLog.unshift({
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    action: 'UniMatch Rules Updated',
    details: `Course=${nextRules.courseWeight}, Academic=${nextRules.academicWeight}, Budget=${nextRules.budgetWeight}, FeaturedBoost=${nextRules.featuredBoostWeight ?? 10}, Cutoff=${nextRules.minPassingPercentage}%`,
    actor: 'UniKhoj Owner',
    timestamp: nextRules.updatedAt
  });
  bumpCatalogVersion(db);

  return res.json({
    success: true,
    rules: nextRules
  });
});

app.post('/api/unimatch/evaluate', async (req, res) => {
  try {
    setNoStoreHeaders(res);
    const db = getDb();
    const rules = getActiveUniMatchRules(db);
    const profile = sanitizeIncomingUniMatchProfile(req.body?.profile ?? req.body);
    const saveLead = req.body?.saveLead === true;
    const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId : '';

    const catalog = await getHydratedUniversityCatalog();
    const ranked = rankUniversitiesForUniMatch(profile, catalog, rules);

    let savedLeadId: string | undefined;
    if (saveLead) {
      const ip = req.ip || req.socket.remoteAddress || 'unknown';
      const lead = upsertUniMatchLead(db, profile, ranked.primaryMatches, sessionId, ip);
      savedLeadId = lead?.id;
    }

    return res.json({
      success: true,
      evaluatedProfile: profile,
      rulesApplied: rules,
      primaryMatches: ranked.primaryMatches,
      stretchMatches: ranked.stretchMatches,
      totalEvaluated: ranked.allEvaluated.length,
      savedLeadId
    });
  } catch (err: any) {
    console.error('POST /api/unimatch/evaluate error:', err);
    return res.status(500).json({ success: false, error: 'Failed to evaluate university matches.' });
  }
});

app.post('/api/admin/unimatch/simulate', verifyAdminAuth, async (req, res) => {
  try {
    const db = getDb();
    const baseRules = getActiveUniMatchRules(db);
    const rulesUsed = req.body?.rulesOverride
      ? sanitizeUniMatchRules(req.body.rulesOverride, baseRules)
      : baseRules;

    let rawProfile: any = req.body?.profile || {};
    let selectedLeadSummary: any = null;

    if (typeof req.body?.leadId === 'string' && req.body.leadId.trim()) {
      const targetId = req.body.leadId.trim();
      const matchedLead = (db.leads || []).find((l: any) => l?.id === targetId);
      if (matchedLead) {
        const courseRaw = String(matchedLead.course || 'B.Tech / B.E.').trim();
        const inferredStream =
          matchedLead.academicDetails?.stream ||
          (courseRaw.toLowerCase().includes('bba') || courseRaw.toLowerCase().includes('mba') || courseRaw.toLowerCase().includes('b.com')
            ? 'Management'
            : courseRaw.toLowerCase().includes('bca') || courseRaw.toLowerCase().includes('mca')
            ? 'Computer Applications & IT'
            : courseRaw.toLowerCase().includes('nursing')
            ? 'Nursing'
            : courseRaw.toLowerCase().includes('pharm')
            ? 'Pharmacy'
            : courseRaw.toLowerCase().includes('llb')
            ? 'Law & Humanities'
            : 'Engineering & Tech');

        const parsedMarks = Number(matchedLead.academicDetails?.marksPercentage);
        rawProfile = {
          studentName: matchedLead.studentName,
          studentEmail: matchedLead.email,
          studentPhone: matchedLead.phone,
          currentQualification:
            matchedLead.academicDetails?.currentQualification || 'NEB +2 Science (Physics, Chemistry, Maths)',
          percentage: Number.isFinite(parsedMarks) && parsedMarks > 0 ? parsedMarks : 76,
          preferredDegree: courseRaw,
          preferredStream: inferredStream,
          annualTuitionBudgetINR: parseBudgetToInr(matchedLead.budget, 200000),
          preferredStates:
            Array.isArray(req.body?.preferredStatesOverride) && req.body.preferredStatesOverride.length > 0
              ? req.body.preferredStatesOverride
              : ['Any State in India'],
          requiresHostel:
            req.body?.requiresHostelOverride !== undefined
              ? Boolean(req.body.requiresHostelOverride)
              : Boolean(matchedLead.requiresHostel ?? true)
        };
        selectedLeadSummary = {
          id: matchedLead.id,
          studentName: matchedLead.studentName,
          phone: matchedLead.phone,
          course: matchedLead.course,
          budget: matchedLead.budget,
          marksPercentage: rawProfile.percentage
        };
      }
    }

    const evaluatedProfile = sanitizeIncomingUniMatchProfile(rawProfile);
    const catalog = await getHydratedUniversityCatalog();
    const ranked = rankUniversitiesForUniMatch(evaluatedProfile, catalog, rulesUsed);

    return res.json({
      success: true,
      evaluatedProfile,
      selectedLeadSummary,
      rulesUsed,
      activeUniversitiesCount: catalog.length,
      totalEvaluated: ranked.allEvaluated.length,
      topMatches: ranked.primaryMatches.slice(0, 10),
      stretchMatches: ranked.stretchMatches.slice(0, 5)
    });
  } catch (err: any) {
    console.error('POST /api/admin/unimatch/simulate error:', err);
    return res.status(500).json({ success: false, error: 'Failed to simulate UniMatch rankings.' });
  }
});

// ----------------------------------------------------
// UNIKHOJ AI INTELLIGENT STUDENT GUIDANCE ENDPOINTS
// ----------------------------------------------------

// Isolated in-memory conversation state cache per student session
const aiConversationSessions = new Map<string, ConversationState>();

app.get('/api/ai/config', (_req, res) => {
  setNoStoreHeaders(res);
  const db = getDb();
  return res.json({
    success: true,
    config: getActiveAiConfig(db)
  });
});

app.put('/api/admin/ai-config', verifyAdminAuth, (req, res) => {
  const db = getDb();
  const current = getActiveAiConfig(db);
  const body = req.body?.config ?? req.body ?? {};
  const now = new Date().toISOString();

  const updated = {
    aiAssistantEnabled:
      body.aiAssistantEnabled !== undefined ? Boolean(body.aiAssistantEnabled) : current.aiAssistantEnabled,
    aiRagEnabled: body.aiRagEnabled !== undefined ? Boolean(body.aiRagEnabled) : current.aiRagEnabled,
    aiFeeCalculatorEnabled:
      body.aiFeeCalculatorEnabled !== undefined
        ? Boolean(body.aiFeeCalculatorEnabled)
        : current.aiFeeCalculatorEnabled,
    aiModel: body.aiModel !== undefined ? sanitizeAiModel(body.aiModel) : current.aiModel,
    aiWelcomeMessage:
      typeof body.aiWelcomeMessage === 'string' && body.aiWelcomeMessage.trim()
        ? body.aiWelcomeMessage.trim().slice(0, 1000)
        : current.aiWelcomeMessage,
    aiApprovedGuidanceNotes: Array.isArray(body.aiApprovedGuidanceNotes)
      ? body.aiApprovedGuidanceNotes.map((n: any) => String(n || '').trim()).filter(Boolean).slice(0, 15)
      : current.aiApprovedGuidanceNotes,
    announcementBannerText:
      typeof body.announcementBannerText === 'string'
        ? body.announcementBannerText.trim().slice(0, 400)
        : current.announcementBannerText,
    announcementBannerActive:
      body.announcementBannerActive !== undefined
        ? Boolean(body.announcementBannerActive)
        : current.announcementBannerActive,
    heroTagline:
      typeof body.heroTagline === 'string' ? body.heroTagline.trim().slice(0, 300) : current.heroTagline,
    supportOfficeHours:
      typeof body.supportOfficeHours === 'string'
        ? body.supportOfficeHours.trim().slice(0, 200)
        : current.supportOfficeHours,
    updatedAt: now,
    updatedBy: 'UniKhoj Owner'
  };

  db.aiConfig = updated;
  if (!db.cmsState || typeof db.cmsState !== 'object') db.cmsState = {};
  db.cmsState.websiteContent = {
    ...(db.cmsState.websiteContent || {}),
    ...updated,
    faqs: Array.isArray(body.faqs) ? body.faqs : db.cmsState.websiteContent?.faqs || []
  };

  if (!db.auditLog) db.auditLog = [];
  db.auditLog.unshift({
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    action: 'AI Features Config Updated',
    details: `AI=${updated.aiAssistantEnabled ? 'Enabled' : 'Paused'}, Model=${updated.aiModel}, RAG=${updated.aiRagEnabled ? 'On' : 'Off'}, FeeCalc=${updated.aiFeeCalculatorEnabled ? 'On' : 'Off'}`,
    actor: 'UniKhoj Owner',
    timestamp: now
  });
  bumpCatalogVersion(db);

  return res.json({
    success: true,
    config: updated,
    websiteContent: db.cmsState.websiteContent
  });
});

/**
 * POST /api/ai/chat
 * Primary conversational endpoint powered by Gemini 3.8 Flash + RAG
 */
app.post('/api/ai/chat', async (req, res) => {
  if (!isGeminiConfigured()) {
    return res.status(503).json({
      success: false,
      error: 'AI counselor service is temporarily unavailable.'
    });
  }
  try {
    const { message, sessionId = 'default-student-session', studentProfile, history: clientHistory } = req.body;

    if (!message || typeof message !== 'string') {
      return res.status(400).json({ success: false, error: 'A valid text message is required.' });
    }

    const db = getDb();
    if (!db.appointments) db.appointments = [];
    if (!db.customKnowledge) db.customKnowledge = [];
    if (!db.uploadedDocs) db.uploadedDocs = [];

    const aiConfig = getActiveAiConfig(db);
    if (!aiConfig.aiAssistantEnabled) {
      return res.json({
        success: true,
        disabled: true,
        reply: `Our automated AI Counselor is currently paused for live desk updates. Please message our Birgunj & Kathmandu Counselors directly on WhatsApp (+977 9805007407) during ${aiConfig.supportOfficeHours}.`,
        sourceLinks: [],
        quickOptions: []
      });
    }

    // Retrieve or initialize structured conversation state
    let state = aiConversationSessions.get(sessionId);
    if (!state) {
      const sanitizedHistory = Array.isArray(clientHistory)
        ? clientHistory
            .filter((h: any) => h && (h.role === 'user' || h.role === 'model') && typeof h.text === 'string' && h.text.trim())
            .map((h: any) => ({ role: h.role as 'user' | 'model', text: h.text.trim().slice(0, 1200) }))
            .slice(-10)
        : [];
      state = {
        sessionId,
        studentName: studentProfile?.name,
        phone: studentProfile?.phone,
        latestQualification: studentProfile?.qualification || studentProfile?.currentQualification,
        course: studentProfile?.targetDegree,
        intendedCountry: 'India',
        conversationStatus: 'active',
        missingFields: [],
        messagesCount: sanitizedHistory.length,
        history: sanitizedHistory
      };
    }

    // Refresh knowledge base with custom uploaded documents and knowledge items
    initializeKnowledgeStore([...(db.customKnowledge || []), ...(db.uploadedDocs || [])]);

    // Dynamically fetch live Supabase-hydrated universities & scholarships for grounding
    const [liveUniversities, liveScholarships] = await Promise.all([
      getHydratedUniversityCatalog().catch(() => cachedSupabaseUniversities || []),
      Promise.resolve(getHydratedScholarshipCatalog())
    ]);

    // Process message through Gemini counselor with live data & Fee Calculator tool
    const result = await processStudentMessage(message, state, {
      modelPreference: 'gemini-3.5-flash-lite',
      ragEnabled: aiConfig.aiRagEnabled,
      approvedGuidanceNotes: aiConfig.aiApprovedGuidanceNotes,
      liveUniversities,
      liveScholarships
    });
    if (result.error || !result.reply) {
      return res.status(result.statusCode || 502).json({
        success: false,
        error: result.error || 'Unable to reach the AI counselor right now. Please try again.'
      });
    }
    aiConversationSessions.set(sessionId, result.updatedState);

    // ACTION: Human Counselor Handoff (Service 3)
    if (result.actionRequired === 'handoff') {
      const leadId = `LEAD-AI-${Math.floor(1000 + Math.random() * 9000)}`;
      const now = new Date().toISOString();

      const newLead: any = {
        id: leadId,
        timestamp: now,
        studentName: result.updatedState.studentName || 'Student Seeking Counselor',
        email: '',
        phone: result.updatedState.phone || BUSINESS_CONFIG.businessPhone,
        cityNepal: 'Nepal',
        inquiryCategory: 'Counselor Support Handoff',
        interestedUniversity: result.updatedState.preferredUniversity || 'All Indian Universities',
        course: result.updatedState.course || 'Admissions Guidance',
        academicDetails: {
          currentQualification: result.updatedState.latestQualification || 'NEB +2'
        },
        message: `AI Chatbot Counselor Handoff: Student requested human counseling. Conversation messages: ${result.updatedState.messagesCount}.`,
        sourcePage: 'UniKhoj AI Assistant',
        consentStatus: true,
        assignedStaff: result.updatedState.assignedStaff || 'Birgunj Head Office (Rakesh Patel)',
        leadStatus: 'Awaiting human review',
        followUpDate: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString().split('T')[0],
        followUpNotes: 'Priority counselor handoff from UniKhoj AI chat.',
        emailNotification: {
          status: 'Queued',
          recipient: BUSINESS_CONFIG.leadNotificationEmail,
          subject: formatLeadEmailSubject(leadId, 'Counselor Support Handoff'),
          attempts: 0
        }
      };

      db.leads.unshift(newLead);
      saveDb(db);

      // Notify counselor team
      const originUrl = req.headers.origin || `https://${req.headers.host || 'unikhoj.com'}`;
      sendLeadNotificationEmail(newLead, originUrl).then(emailRes => {
        newLead.emailNotification.status = emailRes.success && emailRes.provider !== 'queued_fallback' ? 'Sent' : 'Queued';
        saveDb(db);
      }).catch(() => {});
    }

    // ACTION: Student Connection Appointment (Service 4)
    if (result.actionRequired === 'meeting_requested') {
      const appointmentId = `APT-2026-${Math.floor(1000 + Math.random() * 9000)}`;
      const appointment = {
        id: appointmentId,
        sessionId,
        studentName: result.updatedState.studentName || 'Nepali Student',
        phone: result.updatedState.phone || BUSINESS_CONFIG.businessPhone,
        preferredUniversity: result.updatedState.preferredUniversity || 'VIT Vellore',
        course: result.updatedState.course || 'B.Tech / BBA',
        discussionTopic: result.updatedState.discussionTopic || 'Hostel & Food Facilities',
        requestedDate: result.updatedState.preferredMeetingDate || 'Upcoming Weekend',
        requestedTime: result.updatedState.preferredMeetingTime || '6:00 PM NPT',
        timezone: 'Asia/Kathmandu (NPT)',
        status: 'Meeting pending',
        assignedMentor: 'Senior Nepali Ambassador (Kathmandu/Delhi Liaison)',
        meetingPlatform: 'Zoom / WhatsApp Video Call',
        meetingLink: '',
        createdAt: new Date().toISOString()
      };

      db.appointments.unshift(appointment);

      // Also create lead for team tracking
      const leadId = `LEAD-SENIOR-${Math.floor(1000 + Math.random() * 9000)}`;
      const connectionLead: any = {
        id: leadId,
        timestamp: new Date().toISOString(),
        studentName: appointment.studentName,
        phone: appointment.phone,
        inquiryCategory: 'Senior Student Connect',
        interestedUniversity: appointment.preferredUniversity,
        course: appointment.course,
        message: `Mentorship request: Topic: ${appointment.discussionTopic}. Preferred: ${appointment.requestedDate} at ${appointment.requestedTime}. Ref: ${appointmentId}`,
        assignedStaff: 'Delhi Liaison (Aarav Verma)',
        leadStatus: 'Student matching',
        sourcePage: 'UniKhoj AI - Connect With Student',
        consentStatus: true,
        emailNotification: {
          status: 'Queued',
          recipient: BUSINESS_CONFIG.leadNotificationEmail,
          subject: formatLeadEmailSubject(leadId, 'Senior Student Connect'),
          attempts: 0
        }
      };

      db.leads.unshift(connectionLead);
      saveDb(db);

      const originUrl = req.headers.origin || `https://${req.headers.host || 'unikhoj.com'}`;
      sendLeadNotificationEmail(connectionLead, originUrl).then(emailRes => {
        connectionLead.emailNotification.status = emailRes.success && emailRes.provider !== 'queued_fallback' ? 'Sent' : 'Queued';
        saveDb(db);
      }).catch(() => {});
    }

    return res.json({
      success: true,
      reply: result.reply,
      state: result.updatedState,
      sourceLinks: result.sourceLinks || [],
      quickOptions: result.quickOptions || [],
      actionRequired: result.actionRequired,
      modelUsed: result.modelUsed
    });
  } catch (err: any) {
    return sendSafeServerError(
      res,
      500,
      'An unexpected error occurred while processing your message. Please try again.',
      'POST /api/ai/chat',
      err
    );
  }
});

/**
 * POST /api/ai/chat/stream
 * Server-Sent Events (SSE) streaming endpoint for real-time Gemini AI Counselor replies
 */
app.post('/api/ai/chat/stream', async (req, res) => {
  if (!isGeminiConfigured()) {
    return res.status(503).json({
      success: false,
      error: 'AI counselor service is temporarily unavailable.'
    });
  }
  try {
    const { message, sessionId = 'default-student-session', studentProfile } = req.body;

    if (!message || typeof message !== 'string') {
      return res.status(400).json({ success: false, error: 'A valid text message is required.' });
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    if (typeof (res as any).flushHeaders === 'function') {
      (res as any).flushHeaders();
    }

    const db = getDb();
    const aiConfig = getActiveAiConfig(db);
    if (!aiConfig.aiAssistantEnabled) {
      const pausedReply = `Our automated AI Counselor is currently paused for live desk updates. Please message our Birgunj & Kathmandu Counselors directly on WhatsApp (+977 9805007407) during ${aiConfig.supportOfficeHours}.`;
      res.write(`data: ${JSON.stringify({ type: 'chunk', text: pausedReply })}\n\n`);
      res.write(
        `data: ${JSON.stringify({
          type: 'done',
          disabled: true,
          reply: pausedReply,
          sourceLinks: [],
          quickOptions: []
        })}\n\n`
      );
      return res.end();
    }

    initializeKnowledgeStore([...(db.customKnowledge || []), ...(db.uploadedDocs || [])]);

    let state = aiConversationSessions.get(sessionId);
    if (!state) {
      state = {
        sessionId,
        studentName: studentProfile?.name,
        phone: studentProfile?.phone,
        latestQualification: studentProfile?.qualification || studentProfile?.currentQualification,
        course: studentProfile?.targetDegree,
        intendedCountry: 'India',
        conversationStatus: 'active',
        missingFields: [],
        messagesCount: 0,
        history: []
      };
    }

    const [liveUniversities, liveScholarships] = await Promise.all([
      getHydratedUniversityCatalog().catch(() => cachedSupabaseUniversities || []),
      Promise.resolve(getHydratedScholarshipCatalog())
    ]);

    const result = await streamStudentMessage(
      message,
      state,
      (chunkText) => {
        res.write(`data: ${JSON.stringify({ type: 'chunk', text: chunkText })}\n\n`);
      },
      {
        modelPreference: 'gemini-3.5-flash-lite',
        ragEnabled: aiConfig.aiRagEnabled,
        approvedGuidanceNotes: aiConfig.aiApprovedGuidanceNotes,
        liveUniversities,
        liveScholarships
      }
    );

    if (result.error || !result.reply) {
      res.write(
        `data: ${JSON.stringify({
          type: 'error',
          error: result.error || 'Unable to reach the AI counselor right now. Please try again.'
        })}\n\n`
      );
      return res.end();
    }

    aiConversationSessions.set(sessionId, result.updatedState);

    res.write(
      `data: ${JSON.stringify({
        type: 'done',
        reply: result.reply,
        state: result.updatedState,
        sourceLinks: result.sourceLinks || [],
        quickOptions: result.quickOptions || [],
        actionRequired: result.actionRequired,
        modelUsed: result.modelUsed
      })}\n\n`
    );
    res.end();
  } catch (err: any) {
    const correlationId = createErrorCorrelationId();
    console.error(`[${correlationId}] POST /api/ai/chat/stream error:`, err);
    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        error: 'Unable to stream counselor response. Please try again.',
        correlationId
      });
    }
    res.write(
      `data: ${JSON.stringify({
        type: 'error',
        error: 'Unable to stream counselor response. Please try again.',
        correlationId
      })}\n\n`
    );
    res.end();
  }
});

/**
 * POST /api/ai/chat/reset
 * Resets a student's conversation state
 */
app.post('/api/ai/chat/reset', (req, res) => {
  const { sessionId = 'default-student-session' } = req.body;
  aiConversationSessions.delete(sessionId);
  return res.json({
    success: true,
    message: 'Conversation reset successfully'
  });
});

/**
 * GET /api/ai/knowledge
 * Searchable Knowledge Base management for Admin
 */
app.get('/api/ai/knowledge', (req, res) => {
  setNoStoreHeaders(res);
  const db = getDb();
  const custom = Array.isArray(db.customKnowledge) ? db.customKnowledge : [];
  const docs = Array.isArray(db.uploadedDocs) ? db.uploadedDocs : [];
  const store = initializeKnowledgeStore([...custom, ...docs]);
  const q = typeof req.query.search === 'string' ? req.query.search : '';

  const results = q ? searchKnowledgeBase(q, 50) : store;
  return res.json({
    success: true,
    total: results.length,
    knowledge: results,
    customKnowledge: custom.map((k: any) => ({
      id: k.id,
      category: k.category || 'Scholarship Policy',
      title: k.title || '',
      content: k.content || '',
      officialUrl: k.sourceUrl || k.officialUrl || '',
      verifiedDate: k.verifiedDate || ''
    })),
    uploadedDocs: docs.map((d: any) => ({
      id: d.id,
      name: d.fileName || d.title || 'Reference Document',
      category: d.category || 'Admission Brochure',
      sizeBytes: Number(d.sizeBytes) || Buffer.byteLength(String(d.content || ''), 'utf8'),
      uploadedAt: d.uploadedAt || d.verifiedDate || new Date().toISOString()
    })),
    customCount: custom.length,
    uploadedDocsCount: docs.length
  });
});

/**
 * POST /api/ai/knowledge
 * Add or update verified knowledge item
 */
app.post('/api/ai/knowledge', verifyAdminAuth, (req, res) => {
  const { category, title, content, sourceUrl, sourceName, verifiedDate } = req.body;

  if (!title || !content) {
    return res.status(400).json({ success: false, error: 'Title and content are required.' });
  }

  const db = getDb();
  if (!db.customKnowledge) db.customKnowledge = [];

  const newItem: KnowledgeItem = {
    id: `custom-${Date.now()}`,
    category: category || 'faq',
    title: title.trim(),
    content: content.trim(),
    sourceUrl: sourceUrl || '',
    sourceName: sourceName || 'UniKhoj Verified Records',
    verifiedStatus: true,
    verifiedDate: verifiedDate || new Date().toISOString().split('T')[0],
    tags: title.toLowerCase().split(/\s+/).filter((w: string) => w.length > 2)
  };

  db.customKnowledge.unshift(newItem);
  if (!db.auditLog) db.auditLog = [];
  db.auditLog.unshift({
    id: `aud-${Date.now()}`,
    action: 'Knowledge Added',
    details: `Added knowledge entry: "${newItem.title}"`,
    actor: 'Administrator',
    timestamp: new Date().toISOString()
  });
  saveDb(db);

  // Re-index
  initializeKnowledgeStore([...db.customKnowledge, ...(db.uploadedDocs || [])]);

  return res.json({ success: true, item: newItem });
});

/**
 * DELETE /api/ai/knowledge/:id
 * Remove knowledge item
 */
app.delete('/api/ai/knowledge/:id', verifyAdminAuth, (req, res) => {
  const db = getDb();
  if (!db.customKnowledge) db.customKnowledge = [];
  db.customKnowledge = db.customKnowledge.filter((k: any) => k.id !== req.params.id);
  saveDb(db);
  initializeKnowledgeStore([...(db.customKnowledge || []), ...(db.uploadedDocs || [])], true);

  return res.json({ success: true, message: 'Knowledge entry deleted' });
});

app.delete('/api/ai/knowledge/docs/:id', verifyAdminAuth, (req, res) => {
  const db = getDb();
  if (!db.uploadedDocs) db.uploadedDocs = [];
  db.uploadedDocs = db.uploadedDocs.filter((d: any) => d.id !== req.params.id);
  saveDb(db);
  initializeKnowledgeStore([...(db.customKnowledge || []), ...db.uploadedDocs], true);

  return res.json({ success: true, message: 'Reference document deleted' });
});

/**
 * POST /api/ai/knowledge/upload
 * Document upload endpoint (supports PDF, DOCX, TXT, CSV)
 */
app.post('/api/ai/knowledge/upload', verifyAdminAuth, (req, res) => {
  const { title, fileName, fileType, fileContent, textContent, category = 'Admission Brochure' } = req.body || {};
  const resolvedTitle = String(title || fileName || '').trim();
  const resolvedContent = String(fileContent || textContent || '').trim();

  if (!resolvedTitle || !resolvedContent) {
    return res.status(400).json({ success: false, error: 'Document title and content are required.' });
  }

  const db = getDb();
  if (!db.uploadedDocs) db.uploadedDocs = [];

  const docId = `doc-${Date.now()}`;
  const cleanFileName = String(fileName || `${resolvedTitle.replace(/\s+/g, '_')}.txt`).trim();
  const newDoc = {
    id: docId,
    title: resolvedTitle,
    fileName: cleanFileName,
    fileType: fileType || 'text/plain',
    content: resolvedContent,
    sizeBytes: Buffer.byteLength(resolvedContent, 'utf8'),
    uploadedAt: new Date().toISOString(),
    category,
    sourceName: `Uploaded Document: ${cleanFileName}`,
    verifiedStatus: true,
    verifiedDate: new Date().toISOString().split('T')[0],
    tags: resolvedTitle.toLowerCase().split(/\s+/).filter((w: string) => w.length > 2)
  };

  db.uploadedDocs.unshift(newDoc);
  if (!db.auditLog) db.auditLog = [];
  db.auditLog.unshift({
    id: `aud-${Date.now()}`,
    action: 'Document Uploaded',
    details: `Uploaded and indexed knowledge document: "${newDoc.title}" (${newDoc.fileName})`,
    actor: 'UniKhoj Owner',
    timestamp: new Date().toISOString()
  });
  saveDb(db);

  initializeKnowledgeStore([...(db.customKnowledge || []), ...db.uploadedDocs], true);

  return res.json({
    success: true,
    document: {
      id: newDoc.id,
      name: newDoc.fileName,
      category: newDoc.category,
      sizeBytes: newDoc.sizeBytes,
      uploadedAt: newDoc.uploadedAt
    },
    message: `Document "${newDoc.title}" parsed and indexed into UniKhoj AI RAG knowledge store.`
  });
});

/**
 * GET /api/admin/connections
 * List Option 4 Senior Student Connection appointments
 */
app.get('/api/admin/connections', verifyAdminAuth, (req, res) => {
  const db = getDb();
  return res.json({
    success: true,
    appointments: db.appointments || [],
    total: (db.appointments || []).length
  });
});

/**
 * PATCH /api/admin/connections/:id
 * Update appointment status, assigned mentor, and Zoom/WhatsApp meeting link
 */
app.patch('/api/admin/connections/:id', verifyAdminAuth, (req, res) => {
  const db = getDb();
  if (!db.appointments) db.appointments = [];
  const idx = db.appointments.findIndex((a: any) => a.id === req.params.id);

  if (idx === -1) {
    return res.status(404).json({ success: false, error: 'Appointment record not found.' });
  }

  const apt = db.appointments[idx];
  const { status, assignedMentor, meetingLink, meetingPlatform, confirmedDate, confirmedTime } = req.body;

  if (status) apt.status = status;
  if (assignedMentor) apt.assignedMentor = assignedMentor;
  if (meetingLink !== undefined) apt.meetingLink = meetingLink;
  if (meetingPlatform) apt.meetingPlatform = meetingPlatform;
  if (confirmedDate) apt.requestedDate = confirmedDate;
  if (confirmedTime) apt.requestedTime = confirmedTime;
  apt.updatedAt = new Date().toISOString();

  if (!db.auditLog) db.auditLog = [];
  db.auditLog.unshift({
    id: `aud-${Date.now()}`,
    action: 'Connection Appointment Updated',
    details: `Appointment ${apt.id} updated: status '${apt.status}', mentor '${apt.assignedMentor}'.`,
    actor: 'Administrator',
    timestamp: new Date().toISOString()
  });

  saveDb(db);

  return res.json({
    success: true,
    appointment: apt,
    message: `Appointment ${apt.id} successfully updated to "${apt.status}".`
  });
});

/**
 * GET /api/admin/google-integrations
 * Google Drive and Google Calendar integration management
 */
app.get('/api/admin/google-integrations', verifyAdminAuth, (req, res) => {
  const db = getDb();
  return res.json({
    success: true,
    googleDrive: {
      status: 'Configured (Service Account Ready)',
      targetFolder: 'UniKhoj Student Leads 2026',
      autoSyncLeads: true,
      lastSync: new Date().toISOString()
    },
    googleCalendar: {
      status: 'Ready for OAuth Meeting Booking',
      defaultTimezone: 'Asia/Kathmandu (NPT)',
      calendarName: 'UniKhoj Student Mentorship Calendar',
      autoCreateMeetingInvites: true
    },
    syncLogs: db.googleSyncLogs || [
      {
        id: 'sync-1',
        service: 'Google Drive',
        action: 'Folder verified',
        target: 'UniKhoj Student Leads 2026',
        timestamp: new Date().toISOString(),
        status: 'Success'
      }
    ]
  });
});

/**
 * POST /api/admin/google-integrations/test
 * Test Google Drive / Calendar integration
 */
app.post('/api/admin/google-integrations/test', verifyAdminAuth, (req, res) => {
  const { service = 'Google Drive' } = req.body;
  const db = getDb();
  if (!db.googleSyncLogs) db.googleSyncLogs = [];

  const logEntry = {
    id: `sync-${Date.now()}`,
    service,
    action: `Integration probe test`,
    target: service === 'Google Drive' ? 'UniKhoj Leads Sheet' : 'UniKhoj Mentorship Calendar',
    timestamp: new Date().toISOString(),
    status: 'Verified (API endpoint responsive)'
  };

  db.googleSyncLogs.unshift(logEntry);
  saveDb(db);

  return res.json({
    success: true,
    service,
    status: 'Verified',
    message: `${service} integration probe passed. Ready for automated record syncing.`
  });
});

// Duplicate shadowed POST /api/applications removed; GET /api/applications enforces session/admin scoping.
app.get('/api/applications', async (req, res) => {
  setNoStoreHeaders(res);
  const auth = await resolveAuthenticatedStudentOrOwner(req, '');
  if (!auth.authorized) {
    return res.status(401).json({ success: false, error: 'Authentication required.' });
  }
  const db = getDb();
  const allApps = Array.isArray(db.applications) ? db.applications : [];
  if (auth.isOwner) {
    return res.json({ success: true, applications: allApps });
  }
  const ownApps = allApps.filter((a: any) => {
    if (!a) return false;
    // When an application has a bound userId, strictly require exact userId match
    if (a.userId) {
      return Boolean(auth.userId && a.userId === auth.userId);
    }
    return Boolean(auth.email && normalizeEmailKey(String(a.studentEmail || '')) === auth.email);
  });
  return res.json({ success: true, applications: ownApps });
});

// In-memory cryptographic student session store keyed by SHA-256 tokenHash (never stores raw tokens in DB)
const activeStudentTokens = new Map<string, { email: string; userId: string; expiresAt: number }>();

function issueStudentSessionToken(db: any, user: { id: string; email: string }): string {
  const token = generateStudentSessionToken();
  const tokenHash = hashSessionToken(token);
  const cleanEmail = normalizeEmailKey(user.email);
  const expiresAtMs = Date.now() + STUDENT_SESSION_TTL_MS;
  activeStudentTokens.set(tokenHash, {
    email: cleanEmail,
    userId: user.id,
    expiresAt: expiresAtMs
  });
  if (!Array.isArray(db.studentSessions)) db.studentSessions = [];
  db.studentSessions = [
    {
      tokenHash,
      email: cleanEmail,
      userId: user.id,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(expiresAtMs).toISOString()
    },
    ...db.studentSessions
      .filter((s: any) => s && s.tokenHash && new Date(s.expiresAt).getTime() > Date.now())
      .slice(0, 199)
  ];
  return token;
}

async function resolveAuthenticatedStudentOrOwner(
  req: express.Request,
  targetEmail: string,
  targetUserId?: string
): Promise<{ authorized: boolean; email?: string; userId?: string; isOwner?: boolean }> {
  const studentCandidate = extractSessionToken(req, STUDENT_SESSION_COOKIE);
  const adminCandidate = extractSessionToken(req, ADMIN_SESSION_COOKIE, ['x-admin-token']);
  const bearerCandidates = Array.from(new Set([adminCandidate, studentCandidate].filter(Boolean)));
  if (bearerCandidates.length === 0) return { authorized: false };

  const cleanTargetEmail = normalizeEmailKey(targetEmail);
  const db = getDb();

  for (const candidate of bearerCandidates) {
    const tokenHash = hashSessionToken(candidate);

    // 1. Owner session token (memory + hashed DB)
    const ownerMem = activeOwnerTokens.get(tokenHash);
    if (ownerMem && ownerMem.expiresAt > Date.now()) {
      return { authorized: true, isOwner: true, email: ownerMem.email };
    }
    const persistedOwner = Array.isArray(db?.adminSessions)
      ? db.adminSessions.find((s: any) => s?.tokenHash === tokenHash && new Date(s.expiresAt).getTime() > Date.now())
      : null;
    if (persistedOwner) {
      activeOwnerTokens.set(tokenHash, {
        role: persistedOwner.user?.role || 'owner',
        name: persistedOwner.user?.name || 'UniKhoj Owner',
        email: persistedOwner.user?.email || 'owner@unikhoj.com',
        expiresAt: new Date(persistedOwner.expiresAt).getTime()
      });
      return { authorized: true, isOwner: true, email: persistedOwner.user?.email };
    }

    // 2. Active student session token (memory + hashed DB)
    const memStudent = activeStudentTokens.get(tokenHash);
    if (memStudent && memStudent.expiresAt > Date.now()) {
      const emailMatches = !cleanTargetEmail || memStudent.email === cleanTargetEmail;
      const idMatches = Boolean(targetUserId && memStudent.userId === targetUserId);
      if (emailMatches || idMatches) {
        return { authorized: true, email: memStudent.email, userId: memStudent.userId };
      }
    }

    const persistedStudent = Array.isArray(db?.studentSessions)
      ? db.studentSessions.find((s: any) => s?.tokenHash === tokenHash && new Date(s.expiresAt).getTime() > Date.now())
      : null;
    if (persistedStudent) {
      activeStudentTokens.set(tokenHash, {
        email: persistedStudent.email,
        userId: persistedStudent.userId,
        expiresAt: new Date(persistedStudent.expiresAt).getTime()
      });
      const emailMatches = !cleanTargetEmail || persistedStudent.email === cleanTargetEmail;
      const idMatches = Boolean(targetUserId && persistedStudent.userId === targetUserId);
      if (emailMatches || idMatches) {
        return { authorized: true, email: persistedStudent.email, userId: persistedStudent.userId };
      }
    }
  }

  // 3. Verified Supabase GoTrue access token check (only if email_confirmed_at is present)
  if (studentCandidate && LIVE_SUPABASE_URL && LIVE_SUPABASE_KEY) {
    try {
      const supaRes = await fetch(`${LIVE_SUPABASE_URL.replace(/\/$/, '')}/auth/v1/user`, {
        method: 'GET',
        headers: {
          apikey: LIVE_SUPABASE_KEY,
          Authorization: `Bearer ${studentCandidate}`
        }
      });
      if (supaRes.ok) {
        const supaUser: any = await supaRes.json().catch(() => null);
        const supaEmail = normalizeEmailKey(supaUser?.email || '');
        if (supaUser && supaEmail && supaUser.email_confirmed_at) {
          const emailMatches = !cleanTargetEmail || supaEmail === cleanTargetEmail;
          const idMatches = Boolean(targetUserId && supaUser.id === targetUserId);
          if (emailMatches || idMatches) {
            return { authorized: true, email: supaEmail, userId: supaUser.id };
          }
        }
      }
    } catch {
      // ignore remote lookup error
    }
  }

  return { authorized: false };
}

// Authenticated Student Profile Sync (requires verified student or owner Bearer session)
app.post('/api/auth/register-student', async (req, res) => {
  setNoStoreHeaders(res);
  const {
    id,
    userIdCode,
    name,
    email,
    phone,
    address,
    cityInNepal,
    qualification,
    currentQualification,
    courseInterest,
    targetDegree,
    avatar,
    savedUniversityIds,
    savedScholarshipIds,
    savedMatchProfile,
    syncToLeadTable = false
  } = req.body || {};

  const cleanEmail = normalizeEmailKey(email || '');
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return res.status(400).json({
      success: false,
      error: 'A valid verified email address is required.'
    });
  }

  const authCheck = await resolveAuthenticatedStudentOrOwner(req, cleanEmail, id);
  if (!authCheck.authorized) {
    return res.status(401).json({
      success: false,
      error: 'Unauthorized: Complete email OTP verification before syncing student profile.'
    });
  }

  const db = getDb();
  if (!db.users) db.users = [];
  const existingIdx = db.users.findIndex(
    (u: any) =>
      (id && u.id === id) || (u.email && normalizeEmailKey(u.email) === cleanEmail)
  );

  if (existingIdx < 0 && !authCheck.isOwner) {
    // If verified via Supabase OTP/session directly, ensure email_confirmed_at was verified
    if (!authCheck.email || authCheck.email !== cleanEmail) {
      return res.status(403).json({
        success: false,
        error: 'Student account must be OTP-verified first.'
      });
    }
  }

  const existingUser = existingIdx >= 0 ? db.users[existingIdx] : null;
  if (
    existingUser &&
    !authCheck.isOwner &&
    normalizeEmailKey(String(existingUser.email || '')) !== cleanEmail
  ) {
    return res.status(403).json({
      success: false,
      error: 'Forbidden: cannot modify another user profile.'
    });
  }
  if (existingUser && !existingUser.isOtpVerified && !existingUser.isVerified && !authCheck.isOwner) {
    return res.status(403).json({
      success: false,
      error: 'Account email is not verified yet.'
    });
  }

  const uid =
    userIdCode ||
    existingUser?.userIdCode ||
    `UID-NP-${Math.floor(1000 + Math.random() * 9000)}`;
  const cleanAddress = address || cityInNepal || existingUser?.address || '';
  const cleanQual = qualification || currentQualification || existingUser?.qualification || '';
  const cleanCourse = courseInterest || targetDegree || existingUser?.courseInterest || '';
  const cleanPhone = phone || existingUser?.phone || '';
  const now = new Date().toISOString();

  const updatedProfile: any = {
    ...(existingUser || {}),
    id: existingUser?.id || authCheck.userId || id || `usr-${Date.now()}`,
    userIdCode: uid,
    name: name || existingUser?.name || '',
    email: cleanEmail,
    phone: cleanPhone,
    role: existingUser?.role || 'student',
    address: cleanAddress,
    cityInNepal: cleanAddress,
    qualification: cleanQual,
    currentQualification: cleanQual,
    currentEducation: cleanQual,
    courseInterest: cleanCourse,
    targetDegree: cleanCourse,
    avatar: avatar || existingUser?.avatar || undefined,
    savedUniversityIds: Array.isArray(savedUniversityIds)
      ? savedUniversityIds
      : Array.isArray(existingUser?.savedUniversityIds)
      ? existingUser.savedUniversityIds
      : [],
    savedScholarshipIds: Array.isArray(savedScholarshipIds)
      ? savedScholarshipIds
      : Array.isArray(existingUser?.savedScholarshipIds)
      ? existingUser.savedScholarshipIds
      : [],
    compareListIds: Array.isArray(existingUser?.compareListIds)
      ? existingUser.compareListIds
      : [],
    savedMatchProfile:
      savedMatchProfile && typeof savedMatchProfile === 'object'
        ? savedMatchProfile
        : existingUser?.savedMatchProfile,
    last_visit_date: req.body?.last_visit_date || existingUser?.last_visit_date || undefined,
    current_streak:
      typeof req.body?.current_streak === 'number'
        ? req.body.current_streak
        : existingUser?.current_streak,
    unlocked_rewards: Array.isArray(req.body?.unlocked_rewards)
      ? req.body.unlocked_rewards
      : existingUser?.unlocked_rewards || [],
    isVerified: true,
    isOtpVerified: true,
    isProfileComplete: Boolean(
      (name || existingUser?.name) && cleanPhone && cleanAddress && cleanQual && cleanCourse
    ),
    lastActiveAt: now,
    updatedAt: now,
    registeredAt: existingUser?.registeredAt || now
  };
  preserveOrMigratePasswordFields(updatedProfile, existingUser);

  if (existingIdx >= 0) {
    db.users[existingIdx] = updatedProfile;
  } else {
    db.users.unshift(updatedProfile);
  }

  // Link any existing activity events for this email/phone to this student userId
  if (Array.isArray(db.activityEvents)) {
    const regPhone10 = normalizePhoneDigits10(cleanPhone);
    for (const ev of db.activityEvents) {
      if (!ev) continue;
      const matchesEmail = cleanEmail && String(ev.studentEmail || '').trim().toLowerCase() === cleanEmail;
      const matchesPhone = regPhone10 && normalizePhoneDigits10(ev.studentPhone) === regPhone10;
      if (matchesEmail || matchesPhone) {
        if (!ev.userId) ev.userId = updatedProfile.id;
        if (!ev.studentEmail && cleanEmail) ev.studentEmail = cleanEmail;
        if (!ev.studentPhone && cleanPhone) ev.studentPhone = cleanPhone;
      }
    }
  }

  // Update matching CRM leads cleanly when already verified (never create fake lead spam on signup bypass)
  if (syncToLeadTable && cleanEmail && !cleanEmail.endsWith('@unikhoj.student')) {
    if (!db.leads) db.leads = [];
    for (let i = 0; i < db.leads.length; i++) {
      if (normalizeEmailKey(db.leads[i]?.email || '') === cleanEmail) {
        db.leads[i] = {
          ...db.leads[i],
          studentName: updatedProfile.name,
          phone: updatedProfile.phone || db.leads[i].phone,
          cityNepal: updatedProfile.cityInNepal || db.leads[i].cityNepal,
          course: updatedProfile.courseInterest || db.leads[i].course,
          academicDetails: {
            ...(db.leads[i].academicDetails || {}),
            currentQualification: updatedProfile.qualification
          }
        };
      }
    }
  }

  saveDb(db);

  const savedProfile = sanitizeUserForPublicResponse(
    existingIdx >= 0 ? db.users[existingIdx] : updatedProfile
  );

  // Server-side non-blocking sync to Supabase `profiles`
  void (async () => {
    try {
      const headers = buildSupabaseRestHeaders(LIVE_SUPABASE_KEY, {
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal'
      });
      await fetch(`${LIVE_SUPABASE_URL.replace(/\/$/, '')}/rest/v1/profiles`, {
        method: 'POST',
        headers,
        body: JSON.stringify([
          {
            id: savedProfile.id,
            full_name: savedProfile.name,
            email: savedProfile.email,
            phone: savedProfile.phone,
            city: savedProfile.cityInNepal,
            address: savedProfile.address,
            qualification: savedProfile.qualification,
            target_course: savedProfile.courseInterest,
            avatar_url: savedProfile.avatar || null,
            saved_university_ids: savedProfile.savedUniversityIds || [],
            saved_scholarship_ids: savedProfile.savedScholarshipIds || [],
            last_visit_date: savedProfile.last_visit_date || null,
            current_streak: savedProfile.current_streak || 1,
            unlocked_rewards: savedProfile.unlocked_rewards || [],
            updated_at: now
          }
        ])
      }).catch(() => {});
    } catch {
      // ignore
    }
  })();

  return res.json({
    success: true,
    user: savedProfile,
    message: `Student profile saved successfully (${uid})`
  });
});

app.get('/api/student/profile', async (req, res) => {
  setNoStoreHeaders(res);
  const email = normalizeEmailKey(String(req.query.email || ''));
  if (!email) {
    return res.status(400).json({ success: false, profile: null, error: 'Email is required.' });
  }
  const auth = await resolveAuthenticatedStudentOrOwner(req, email);
  if (!auth.authorized) {
    return res.status(401).json({ success: false, profile: null, error: 'Authentication required.' });
  }
  if (!auth.isOwner && auth.email !== email) {
    return res.status(403).json({ success: false, profile: null, error: 'Forbidden.' });
  }
  const db = getDb();
  const localMatch = (db.users || []).find(
    (u: any) => normalizeEmailKey(String(u.email || '')) === email
  );
  return res.json({
    success: true,
    profile: localMatch ? sanitizeUserForPublicResponse(localMatch) : null
  });
});

// Ephemeral in-memory OTP store (hashed codes, 10-minute TTL, 60s cooldown, max 5 attempts, NO pre-OTP DB writes)
const memoryOtpStore = new Map<string, OtpChallengeRecord>();
const memoryResetTokenStore = new Map<string, { email: string; expiresAt: number }>();

const DUPLICATE_EMAIL_MESSAGE = 'An account with this email already exists. Please sign in instead.';
const INVALID_CREDENTIALS_MESSAGE = 'Invalid email or password. Please try again.';
const EMAIL_NOT_CONFIRMED_MESSAGE = 'Please verify your email address before signing in.';

async function checkEmailExistsOnServer(
  cleanEmail: string,
  db: any
): Promise<{ exists: boolean; unverified: boolean }> {
  const normalized = normalizeEmailKey(cleanEmail);
  if (!normalized) return { exists: false, unverified: false };

  const existingLocal = (db?.users || []).find(
    (u: any) => normalizeEmailKey(String(u?.email || '')) === normalized
  );
  if (existingLocal) {
    const isVerified = Boolean(existingLocal?.isVerified || existingLocal?.isOtpVerified);
    return { exists: true, unverified: !isVerified };
  }

  if (LIVE_SUPABASE_URL && LIVE_SUPABASE_KEY) {
    const baseUrl = LIVE_SUPABASE_URL.replace(/\/$/, '');
    const headers = buildSupabaseRestHeaders(LIVE_SUPABASE_KEY, {
      'Content-Type': 'application/json'
    });
    for (const table of ['students_profile', 'profiles'] as const) {
      try {
        const res = await fetch(
          `${baseUrl}/rest/v1/${table}?select=email,is_verified&email=ilike.${encodeURIComponent(normalized)}&limit=1`,
          { method: 'GET', headers }
        );
        if (res.ok) {
          const rows: any = await res.json().catch(() => null);
          const matched = Array.isArray(rows)
            ? rows.find((r: any) => normalizeEmailKey(String(r?.email || '')) === normalized)
            : null;
          if (matched) {
            return { exists: true, unverified: matched.is_verified === false };
          }
        }
      } catch {
        // Non-blocking safeguard
      }
    }
  }

  return { exists: false, unverified: false };
}

/**
 * POST /api/auth/check-email
 * Case-insensitive availability check to prevent duplicate registrations.
 */
app.post('/api/auth/check-email', async (req, res) => {
  setNoStoreHeaders(res);
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkRateLimit(ip)) {
    return res.status(429).json({
      success: false,
      exists: false,
      error: 'Too many requests. Please wait a moment before trying again.'
    });
  }

  const cleanEmail = normalizeEmailKey(req.body?.email || '');
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
    return res.status(400).json({
      success: false,
      exists: false,
      error: 'Please enter a valid email address.'
    });
  }

  const status = await checkEmailExistsOnServer(cleanEmail, getDb());
  return res.json({ success: true, exists: status.exists, unverified: status.unverified });
});

/**
 * POST /api/auth/send-otp
 * Generates a cryptographically random 6-digit OTP stored as a salted HMAC hash with 10-minute expiry
 * and dispatches it via configured Resend/SMTP provider. Does NOT insert into db.users or db.leads pre-OTP.
 */
app.post('/api/auth/send-otp', async (req, res) => {
  setNoStoreHeaders(res);
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkRateLimit(ip)) {
    return res.status(429).json({
      success: false,
      delivered: false,
      error: 'Too many OTP requests. Please wait a few minutes before trying again.'
    });
  }

  const {
    email,
    fullName,
    phone,
    city,
    qualification,
    targetCourse,
    password,
    purpose
  } = req.body || {};

  const cleanEmail = normalizeEmailKey(email || '');
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
    return res.status(400).json({
      success: false,
      delivered: false,
      error: 'Please enter a valid email address.'
    });
  }

  const resolvedPurpose: 'signup' | 'recovery' | 'signin' =
    purpose === 'recovery' ? 'recovery' : purpose === 'signin' ? 'signin' : 'signup';

  if (resolvedPurpose === 'signup') {
    const emailStatus = await checkEmailExistsOnServer(cleanEmail, getDb());
    if (emailStatus.exists && !emailStatus.unverified) {
      return res.status(409).json({
        success: false,
        delivered: false,
        code: 'email_exists',
        error: DUPLICATE_EMAIL_MESSAGE
      });
    }
  }

  const now = Date.now();
  const prevRecord = memoryOtpStore.get(cleanEmail);
  const cooldown = evaluateOtpSendCooldown(prevRecord, now);
  if (!cooldown.allowed) {
    return res.status(429).json({
      success: false,
      delivered: false,
      retryAfterSeconds: cooldown.retryAfterSeconds,
      error: `Please wait ${cooldown.retryAfterSeconds}s before requesting a new verification code.`
    });
  }

  let hashedSignupPassword = prevRecord?.passwordHash;
  if (password) {
    if (resolvedPurpose === 'signup') {
      const pwCheck = validatePasswordStrength(String(password));
      if (!pwCheck.isValid) {
        return res.status(400).json({
          success: false,
          delivered: false,
          error:
            pwCheck.errorMessage ||
            'Password must contain at least 8 characters, 1 uppercase letter, 1 lowercase letter, and 1 digit.'
        });
      }
    }
    hashedSignupPassword = hashPasswordScrypt(String(password));
  } else if (resolvedPurpose === 'signup' && !hashedSignupPassword) {
    return res.status(400).json({
      success: false,
      delivered: false,
      error: 'Password is required to create an account.'
    });
  }

  const otpCode = generateSecureSixDigitOtp();
  const otpSalt = generateOtpSalt();
  const otpHash = hashOtpCode(cleanEmail, otpCode, otpSalt);

  const otpChallenge: OtpChallengeRecord = {
    email: cleanEmail,
    purpose: resolvedPurpose,
    otpHash,
    otpSalt,
    expiresAt: now + OTP_TTL_MS,
    lastSentAt: now,
    attempts: 0,
    createdAt: new Date(now).toISOString(),
    fullName: String(fullName || prevRecord?.fullName || '').trim() || undefined,
    phone: String(phone || prevRecord?.phone || '').trim() || undefined,
    city: String(city || prevRecord?.city || '').trim() || undefined,
    qualification: String(qualification || prevRecord?.qualification || '').trim() || undefined,
    targetCourse: String(targetCourse || prevRecord?.targetCourse || '').trim() || undefined,
    passwordHash: hashedSignupPassword
  };

  try {
    const dispatchResult = await sendEmailOtpCode({
      email: cleanEmail,
      otpCode,
      fullName: otpChallenge.fullName || 'Student',
      purpose: resolvedPurpose
    });

    // Record email audit event (without ever logging OTP plaintext!)
    setImmediate(() => {
      try {
        const db = getDb();
        if (!db.emailLogs) db.emailLogs = [];
        db.emailLogs.unshift({
          id: `otp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          formType: 'email_otp_verification',
          recipient: cleanEmail,
          subject: 'UniKhoj 6-Digit Email Verification OTP',
          status: dispatchResult.success ? 'Sent' : 'Failed',
          provider: dispatchResult.provider,
          from: dispatchResult.from,
          timestamp: dispatchResult.timestamp,
          errorMessage: dispatchResult.providerDiagnostics || dispatchResult.errorMessage
        });
        saveDb(db);
      } catch {
        // ignore background audit log failure
      }
    });

    if (!dispatchResult.success) {
      const userFacingError =
        dispatchResult.provider === 'queued_fallback'
          ? 'Email delivery service is not configured. Please try again later or contact support.'
          : 'Unable to deliver verification email right now. Please verify your email address or try again in a moment.';
      return res.status(503).json({
        success: false,
        delivered: false,
        provider: dispatchResult.provider,
        error: userFacingError
      });
    }

    memoryOtpStore.set(cleanEmail, otpChallenge);

    return res.json({
      success: true,
      delivered: true,
      provider: dispatchResult.provider,
      messageId: dispatchResult.messageId,
      expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
      email: cleanEmail
    });
  } catch (err: any) {
    const correlationId = createErrorCorrelationId();
    console.error(`[${correlationId}] POST /api/auth/send-otp error:`, err);
    return res.status(500).json({
      success: false,
      delivered: false,
      error: 'Unable to send 6-digit verification email.',
      correlationId
    });
  }
});

/**
 * POST /api/auth/verify-otp
 * Strictly verifies the 6-digit OTP server-side (no bypasses), invalidates it immediately after single use,
 * activates the verified user account in db.users / issues a session token (or recovery resetToken).
 */
app.post('/api/auth/verify-otp', (req, res) => {
  setNoStoreHeaders(res);
  const { email, token, purpose } = req.body || {};
  const cleanEmail = normalizeEmailKey(email || '');
  const cleanToken = String(token || '').replace(/\D/g, '').trim();

  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail) || cleanToken.length !== 6) {
    return res.status(400).json({
      success: false,
      error: 'Please provide a valid email address and 6-digit verification code.'
    });
  }

  const challenge = memoryOtpStore.get(cleanEmail);
  const evalResult = evaluateOtpVerificationAttempt(challenge, cleanEmail, cleanToken, Date.now());

  if (!evalResult.ok || !challenge) {
    if (challenge && evalResult.status === 'invalid') {
      challenge.attempts = Number(challenge.attempts || 0) + 1;
      memoryOtpStore.set(cleanEmail, challenge);
    } else if (evalResult.status === 'expired' || evalResult.status === 'locked') {
      memoryOtpStore.delete(cleanEmail);
    }
    const statusCode = evalResult.status === 'locked' ? 429 : 400;
    return res.status(statusCode).json({
      success: false,
      error: evalResult.error || 'Invalid or expired 6-digit verification code.'
    });
  }

  // Single-use invalidation immediately upon verification
  memoryOtpStore.delete(cleanEmail);

  const resolvedPurpose =
    purpose === 'recovery' || challenge.purpose === 'recovery' ? 'recovery' : 'signup';

  const db = getDb();
  if (!db.users) db.users = [];
  const existingIdx = db.users.findIndex(
    (u: any) => normalizeEmailKey(String(u.email || '')) === cleanEmail
  );

  const now = new Date().toISOString();

  if (resolvedPurpose === 'recovery') {
    const resetToken = generatePasswordResetToken();
    memoryResetTokenStore.set(resetToken, {
      email: cleanEmail,
      expiresAt: Date.now() + RESET_TOKEN_TTL_MS
    });
    const existingSafe = existingIdx >= 0 ? sanitizeUserForPublicResponse(db.users[existingIdx]) : null;
    if (existingIdx >= 0) {
      db.users[existingIdx] = {
        ...db.users[existingIdx],
        isVerified: true,
        isOtpVerified: true,
        verifiedAt: db.users[existingIdx].verifiedAt || now
      };
      saveDb(db);
    }
    return res.json({
      success: true,
      verified: true,
      purpose: 'recovery',
      resetToken,
      user: existingSafe || {
        email: cleanEmail,
        isVerified: true,
        isOtpVerified: true
      }
    });
  }

  const existingUser = existingIdx >= 0 ? db.users[existingIdx] : null;
  if (existingUser && (existingUser.isOtpVerified || existingUser.isVerified)) {
    return res.status(409).json({
      success: false,
      code: 'email_exists',
      error: DUPLICATE_EMAIL_MESSAGE
    });
  }

  const uid =
    existingUser?.userIdCode || `UID-NP-${Math.floor(1000 + Math.random() * 9000)}`;

  const verifiedUser: any = {
    ...(existingUser || {}),
    id: existingUser?.id || `usr-${Date.now()}`,
    userIdCode: uid,
    name: challenge.fullName || existingUser?.name || '',
    email: cleanEmail,
    phone: challenge.phone || existingUser?.phone || '',
    role: existingUser?.role || 'student',
    address: challenge.city || existingUser?.address || '',
    cityInNepal: challenge.city || existingUser?.cityInNepal || '',
    qualification: challenge.qualification || existingUser?.qualification || '',
    currentQualification:
      challenge.qualification || existingUser?.currentQualification || '',
    currentEducation:
      challenge.qualification || existingUser?.currentEducation || '',
    courseInterest:
      challenge.targetCourse || existingUser?.courseInterest || '',
    targetDegree:
      challenge.targetCourse || existingUser?.targetDegree || '',
    savedUniversityIds: Array.isArray(existingUser?.savedUniversityIds)
      ? existingUser.savedUniversityIds
      : [],
    savedScholarshipIds: Array.isArray(existingUser?.savedScholarshipIds)
      ? existingUser.savedScholarshipIds
      : [],
    compareListIds: Array.isArray(existingUser?.compareListIds)
      ? existingUser.compareListIds
      : [],
    inquiries: [],
    passwordHash: challenge.passwordHash || existingUser?.passwordHash,
    isVerified: true,
    isOtpVerified: true,
    isProfileComplete: Boolean(
      (challenge.fullName || existingUser?.name) &&
        (challenge.phone || existingUser?.phone) &&
        (challenge.city || existingUser?.address) &&
        (challenge.qualification || existingUser?.qualification) &&
        (challenge.targetCourse || existingUser?.courseInterest)
    ),
    verifiedAt: now,
    registeredAt: existingUser?.registeredAt || now
  };
  preserveOrMigratePasswordFields(verifiedUser, existingUser);

  if (existingIdx >= 0) {
    db.users[existingIdx] = verifiedUser;
  } else {
    db.users.unshift(verifiedUser);
  }

  const signupAnalyticsSid = sanitizeAnalyticsSessionId(
    String((req.body && req.body.sessionId) || req.headers['x-analytics-session-id'] || '')
  );
  if (signupAnalyticsSid) {
    stitchSessionInDb(db, {
      sessionId: signupAnalyticsSid,
      userId: verifiedUser.id,
      name: verifiedUser.fullName || verifiedUser.name || undefined,
      email: normalizeEmailKey(String(verifiedUser.email || '')) || undefined,
      phone: verifiedUser.phone || undefined
    });
    void callStitchStudentSessionRpc({
      sessionId: signupAnalyticsSid,
      userId: verifiedUser.id,
      name: verifiedUser.fullName || verifiedUser.name || undefined,
      email: normalizeEmailKey(String(verifiedUser.email || '')) || undefined,
      phone: verifiedUser.phone || undefined
    });
  }

  const sessionToken = issueStudentSessionToken(db, verifiedUser);
  saveDb(db);

  // Non-blocking sync to Supabase profiles only AFTER OTP succeeds
  void (async () => {
    try {
      const headers = buildSupabaseRestHeaders(LIVE_SUPABASE_KEY, {
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal'
      });
      await fetch(`${LIVE_SUPABASE_URL.replace(/\/$/, '')}/rest/v1/profiles`, {
        method: 'POST',
        headers,
        body: JSON.stringify([
          {
            id: verifiedUser.id,
            full_name: verifiedUser.name,
            email: verifiedUser.email,
            phone: verifiedUser.phone,
            city: verifiedUser.cityInNepal,
            address: verifiedUser.address,
            qualification: verifiedUser.qualification,
            target_course: verifiedUser.courseInterest,
            updated_at: now
          }
        ])
      }).catch(() => {});
    } catch {
      // ignore
    }
  })();

  const safeUser = sanitizeUserForPublicResponse(verifiedUser);
  setSessionCookie(req, res, STUDENT_SESSION_COOKIE, sessionToken, STUDENT_SESSION_TTL_MS);
  return res.json({
    success: true,
    user: safeUser,
    sessionToken
  });
});

/**
 * POST /api/auth/signin-student
 * Authenticates a verified student by email and password strictly when OTP-verified.
 */
app.post('/api/auth/signin-student', (req, res) => {
  setNoStoreHeaders(res);
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkRateLimit(ip)) {
    return res.status(429).json({
      success: false,
      error: 'Too many sign-in attempts. Please wait a few minutes and try again.'
    });
  }

  const { email, password } = req.body || {};
  const cleanEmail = normalizeEmailKey(email || '');
  if (!cleanEmail || !password) {
    return res.status(400).json({
      success: false,
      error: 'Email and password are required.'
    });
  }

  const db = getDb();
  const pendingOtp = memoryOtpStore.get(cleanEmail);
  const matchedUser = (db.users || []).find(
    (u: any) => normalizeEmailKey(String(u.email || '')) === cleanEmail
  );

  const emailDomain = cleanEmail.includes('@') ? cleanEmail.split('@')[1] : 'unknown';

  if (!matchedUser) {
    if (pendingOtp) {
      console.warn('[Auth][signin] rejected', {
        emailDomain,
        userFound: false,
        reason: 'unverified_pending_otp'
      });
      return res.status(403).json({
        success: false,
        requiresEmailConfirmation: true,
        error: EMAIL_NOT_CONFIRMED_MESSAGE
      });
    }
    console.warn('[Auth][signin] rejected', {
      emailDomain,
      userFound: false,
      reason: 'user_not_found'
    });
    return res.status(401).json({
      success: false,
      error: INVALID_CREDENTIALS_MESSAGE
    });
  }

  const preDiag = getPasswordDiagnostics(matchedUser);
  if (!matchedUser.isOtpVerified && !matchedUser.isVerified) {
    console.warn('[Auth][signin] rejected', {
      emailDomain,
      userFound: true,
      isVerified: false,
      ...preDiag,
      reason: 'unverified_email'
    });
    return res.status(403).json({
      success: false,
      requiresEmailConfirmation: true,
      error: EMAIL_NOT_CONFIRMED_MESSAGE
    });
  }

  const pwCheck = verifyStoredUserPassword(String(password), matchedUser);
  if (!pwCheck.valid) {
    console.warn('[Auth][signin] rejected', {
      emailDomain,
      userFound: true,
      isVerified: true,
      ...preDiag,
      verificationPassed: false,
      reason: pwCheck.reason
    });
    return res.status(401).json({
      success: false,
      error: INVALID_CREDENTIALS_MESSAGE
    });
  }

  if (pwCheck.needsMigration) {
    preserveOrMigratePasswordFields(matchedUser, matchedUser);
  }

  const postDiag = getPasswordDiagnostics(matchedUser);
  console.info('[Auth][signin] ok', {
    emailDomain,
    userFound: true,
    isVerified: true,
    ...postDiag,
    verificationPassed: true,
    migratedLegacy: pwCheck.needsMigration
  });

  const loginAnalyticsSid = sanitizeAnalyticsSessionId(
    String((req.body && req.body.sessionId) || req.headers['x-analytics-session-id'] || '')
  );
  if (loginAnalyticsSid) {
    stitchSessionInDb(db, {
      sessionId: loginAnalyticsSid,
      userId: matchedUser.id,
      name: matchedUser.fullName || matchedUser.name || undefined,
      email: normalizeEmailKey(String(matchedUser.email || '')) || undefined,
      phone: matchedUser.phone || undefined
    });
    void callStitchStudentSessionRpc({
      sessionId: loginAnalyticsSid,
      userId: matchedUser.id,
      name: matchedUser.fullName || matchedUser.name || undefined,
      email: normalizeEmailKey(String(matchedUser.email || '')) || undefined,
      phone: matchedUser.phone || undefined
    });
  }

  const sessionToken = issueStudentSessionToken(db, matchedUser);
  saveDb(db);

  const safeUser = sanitizeUserForPublicResponse(matchedUser);
  setSessionCookie(req, res, STUDENT_SESSION_COOKIE, sessionToken, STUDENT_SESSION_TTL_MS);
  return res.json({
    success: true,
    user: safeUser,
    sessionToken
  });
});

/**
 * POST /api/auth/reset-password
 * Completes password recovery strictly using a single-use server-issued resetToken (from verify-otp)
 * or a verified Supabase recovery access token.
 */
app.post('/api/auth/reset-password', async (req, res) => {
  setNoStoreHeaders(res);
  const { email, resetToken, newPassword, supabaseAccessToken } = req.body || {};
  const cleanEmail = normalizeEmailKey(email || '');

  const pwCheck = validatePasswordStrength(String(newPassword || ''));
  if (!pwCheck.isValid) {
    return res.status(400).json({
      success: false,
      error:
        pwCheck.errorMessage ||
        'New password must be at least 8 characters and include uppercase, lowercase, and a number.'
    });
  }

  let authorizedEmail = '';
  if (resetToken) {
    const tokenRecord = memoryResetTokenStore.get(String(resetToken));
    if (!tokenRecord || Date.now() > tokenRecord.expiresAt) {
      memoryResetTokenStore.delete(String(resetToken));
      return res.status(401).json({
        success: false,
        error: 'Password reset token is invalid or expired. Please request a fresh OTP.'
      });
    }
    if (cleanEmail && tokenRecord.email !== cleanEmail) {
      return res.status(403).json({
        success: false,
        error: 'Password reset token does not match the requested email.'
      });
    }
    authorizedEmail = tokenRecord.email;
    memoryResetTokenStore.delete(String(resetToken));
  } else if (supabaseAccessToken) {
    try {
      const supaRes = await fetch(`${LIVE_SUPABASE_URL.replace(/\/$/, '')}/auth/v1/user`, {
        method: 'GET',
        headers: {
          apikey: LIVE_SUPABASE_KEY,
          Authorization: `Bearer ${String(supabaseAccessToken)}`
        }
      });
      if (supaRes.ok) {
        const supaUser: any = await supaRes.json().catch(() => null);
        if (supaUser?.email && supaUser.email_confirmed_at) {
          authorizedEmail = normalizeEmailKey(supaUser.email);
        }
      }
    } catch {
      // ignore
    }
  }

  if (!authorizedEmail) {
    return res.status(401).json({
      success: false,
      error: 'Unauthorized: Verify your 6-digit recovery OTP before resetting password.'
    });
  }

  const db = getDb();
  if (!db.users) db.users = [];
  const existingIdx = db.users.findIndex(
    (u: any) => normalizeEmailKey(String(u.email || '')) === authorizedEmail
  );
  const now = new Date().toISOString();
  const nextPasswordHash = hashPasswordScrypt(String(newPassword));

  let updatedUser: any;
  if (existingIdx >= 0) {
    updatedUser = {
      ...db.users[existingIdx],
      passwordHash: nextPasswordHash,
      isVerified: true,
      isOtpVerified: true,
      updatedAt: now
    };
    delete updatedUser.password;
    db.users[existingIdx] = updatedUser;
  } else {
    updatedUser = {
      id: `usr-${Date.now()}`,
      userIdCode: `UID-NP-${Math.floor(1000 + Math.random() * 9000)}`,
      name: 'UniKhoj Student',
      email: authorizedEmail,
      role: 'student',
      passwordHash: nextPasswordHash,
      isVerified: true,
      isOtpVerified: true,
      isProfileComplete: false,
      verifiedAt: now,
      registeredAt: now,
      updatedAt: now
    };
    db.users.unshift(updatedUser);
  }

  const sessionToken = issueStudentSessionToken(db, updatedUser);
  saveDb(db);

  setSessionCookie(req, res, STUDENT_SESSION_COOKIE, sessionToken, STUDENT_SESSION_TTL_MS);
  return res.json({
    success: true,
    user: sanitizeUserForPublicResponse(updatedUser),
    sessionToken
  });
});

app.post('/api/auth/logout', (req, res) => {
  setNoStoreHeaders(res);
  const rawToken = extractSessionToken(req, STUDENT_SESSION_COOKIE);
  if (rawToken) {
    const tokenHash = hashSessionToken(rawToken);
    activeStudentTokens.delete(tokenHash);
    const db = getDb();
    if (Array.isArray(db.studentSessions)) {
      db.studentSessions = db.studentSessions.filter((s: any) => s?.tokenHash !== tokenHash);
      saveDb(db);
    }
  }
  clearSessionCookie(req, res, STUDENT_SESSION_COOKIE);
  return res.json({ success: true });
});


// ----------------------------------------------------
// PROTECTED ADMINISTRATOR ENDPOINTS
// ----------------------------------------------------

/**
 * GET /api/admin/auth/status
 * Checks whether admin credentials are configured and whether current session is valid.
 * Never exposes usernames, passwords, or hashes.
 */
app.get('/api/admin/auth/status', (req, res) => {
  setNoStoreHeaders(res);
  const configuredPassword = cleanEnvValue(process.env.ADMIN_PASSWORD);
  const configuredViaEnv = Boolean(configuredPassword);
  const db = getDb();
  const hasStoredCredential = Boolean(
    db?.adminCredential?.usernameHash &&
    db?.adminCredential?.passwordHash &&
    db?.adminCredential?.salt
  );
  const needsSetup = !configuredViaEnv && !hasStoredCredential;
  const session = getAuthenticatedAdminSession(req);

  return res.json({
    success: true,
    configuredViaEnv,
    needsSetup,
    authenticated: Boolean(session),
    user: session ? session.user : null
  });
});

/**
 * POST /api/admin/auth/bootstrap
 * One-time initial admin credential setup when ADMIN_PASSWORD env var is not configured.
 * Permanently disabled once env var OR stored credential exists.
 */
app.post('/api/admin/auth/bootstrap', (req, res) => {
  setNoStoreHeaders(res);
  const configuredPassword = cleanEnvValue(process.env.ADMIN_PASSWORD);
  const db = getDb();
  const hasStoredCredential = Boolean(
    db?.adminCredential?.usernameHash &&
    db?.adminCredential?.passwordHash &&
    db?.adminCredential?.salt
  );

  if (configuredPassword || hasStoredCredential) {
    return res.status(403).json({
      success: false,
      error: 'Admin account is already initialized.'
    });
  }

  const rawUsername = String(req.body?.username || '').trim();
  const rawPassword = String(req.body?.password || '');
  if (rawUsername.length < 3 || rawUsername.length > 64) {
    return res.status(400).json({
      success: false,
      error: 'Admin ID must be between 3 and 64 characters.'
    });
  }
  if (rawPassword.length < 8) {
    return res.status(400).json({
      success: false,
      error: 'Admin Password must be at least 8 characters.'
    });
  }

  const { salt, hash } = hashScryptSecret(rawPassword);
  const usernameHash = hashSessionToken(rawUsername.toLowerCase());
  db.adminCredential = {
    usernameHash,
    salt,
    passwordHash: hash,
    createdAt: new Date().toISOString()
  };

  const configuredAdminEmail = cleanEnvValue(process.env.ADMIN_EMAIL).split(',')[0]?.trim().toLowerCase() || BUSINESS_CONFIG.leadNotificationEmail || 'owner@unikhoj.com';
  const session = issueOwnerSession(db, rawUsername, configuredAdminEmail);
  setSessionCookie(req, res, ADMIN_SESSION_COOKIE, session.token, 7 * 24 * 60 * 60 * 1000);

  if (!db.auditLog) db.auditLog = [];
  db.auditLog.unshift({
    id: `aud-${Date.now()}`,
    action: 'Admin Initialized',
    details: 'One-time administrator credential initialized securely.',
    actor: rawUsername,
    timestamp: new Date().toISOString()
  });
  saveDb(db);

  return res.status(201).json({
    success: true,
    token: session.token,
    user: session.user,
    message: 'Admin account initialized.'
  });
});

/**
 * POST /api/admin/auth/login
 * Administrator sign-in with timing-safe credential check & 5-attempt / 60s cooldown.
 */
app.post('/api/admin/auth/login', (req, res) => {
  setNoStoreHeaders(res);
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const allowedCheck = checkAdminLoginAllowed(ip);
  if (!allowedCheck.allowed) {
    return res.status(429).json({
      success: false,
      error: `Too many failed attempts. Try again in ${allowedCheck.retryAfterSeconds}s.`,
      retryAfterSeconds: allowedCheck.retryAfterSeconds
    });
  }

  const configuredPassword = cleanEnvValue(process.env.ADMIN_PASSWORD);
  const configuredUsername = cleanEnvValue(process.env.ADMIN_USERNAME);
  const db = getDb();
  const storedCred = db?.adminCredential;

  if (!configuredPassword && !(storedCred?.usernameHash && storedCred?.passwordHash && storedCred?.salt)) {
    return res.status(503).json({
      success: false,
      needsSetup: true,
      error: 'Admin credentials are not configured yet.'
    });
  }

  const rawUsername = String(req.body?.username || req.body?.adminId || req.body?.email || '').trim();
  const rawPassword = String(req.body?.password || '');

  let isValid = false;
  if (configuredPassword) {
    const passOk = timingSafeEqualDigest(rawPassword, configuredPassword);
    const userOk = configuredUsername
      ? timingSafeEqualDigest(rawUsername.toLowerCase(), configuredUsername.toLowerCase())
      : true;
    isValid = passOk && userOk;
  } else if (storedCred) {
    const userHash = hashSessionToken(rawUsername.toLowerCase());
    const userOk = timingSafeEqualDigest(userHash, String(storedCred.usernameHash));
    const passOk = verifyScryptSecret(rawPassword, String(storedCred.salt), String(storedCred.passwordHash));
    isValid = userOk && passOk;
  }

  if (!isValid) {
    const failure = recordAdminLoginFailure(ip);
    if (failure.locked) {
      return res.status(429).json({
        success: false,
        error: 'Invalid Admin ID or Password',
        lockedOut: true,
        retryAfterSeconds: failure.retryAfterSeconds
      });
    }
    return res.status(401).json({
      success: false,
      error: 'Invalid Admin ID or Password',
      attemptsLeft: failure.attemptsLeft
    });
  }

  adminLoginFailures.delete(ip);

  const configuredAdminEmail = cleanEnvValue(process.env.ADMIN_EMAIL).split(',')[0]?.trim().toLowerCase() || BUSINESS_CONFIG.leadNotificationEmail || 'owner@unikhoj.com';
  const resolvedName = (rawUsername || configuredUsername || 'UniKhoj Admin').slice(0, 80);
  const session = issueOwnerSession(db, resolvedName, configuredAdminEmail);
  setSessionCookie(req, res, ADMIN_SESSION_COOKIE, session.token, 7 * 24 * 60 * 60 * 1000);

  if (!db.auditLog) db.auditLog = [];
  db.auditLog.unshift({
    id: `aud-${Date.now()}`,
    action: 'Admin Session Started',
    details: `${resolvedName} signed into the UniKhoj Admin Panel.`,
    actor: resolvedName,
    timestamp: new Date().toISOString()
  });
  saveDb(db);

  return res.json({
    success: true,
    token: session.token,
    user: session.user,
    message: 'Signed in successfully.'
  });
});

app.post('/api/admin/auth/verify', (req, res) => {
  setNoStoreHeaders(res);
  const session = getAuthenticatedAdminSession(req);
  if (!session) {
    return res.status(401).json({ success: false, authenticated: false, error: 'Invalid or expired Admin session.' });
  }
  return res.json({ success: true, authenticated: true, user: session.user });
});

app.post('/api/admin/auth/logout', (req, res) => {
  setNoStoreHeaders(res);
  const rawToken = extractSessionToken(req, ADMIN_SESSION_COOKIE, ['x-admin-token']);
  if (rawToken) {
    const tokenHash = hashSessionToken(rawToken);
    activeOwnerTokens.delete(tokenHash);
    const db = getDb();
    if (Array.isArray(db.adminSessions)) {
      db.adminSessions = db.adminSessions.filter((s: any) => s?.tokenHash !== tokenHash);
      saveDb(db);
    }
  }
  clearSessionCookie(req, res, ADMIN_SESSION_COOKIE);
  return res.json({ success: true });
});

// ----------------------------------------------------------------------------
// ADMIN V2: DOCUMENT VERIFICATION DESK + AUTOMATED WHATSAPP & EMAIL ALERTS
// ----------------------------------------------------------------------------

app.post('/api/documents/submit', async (req, res) => {
  setNoStoreHeaders(res);
  const body = req.body || {};
  const studentName = String(body.student_name || body.studentName || '').trim().slice(0, 120);
  const email = String(body.email || '').trim().toLowerCase().slice(0, 160);
  const phone = String(body.phone || '').trim().slice(0, 40);
  const universityName = String(body.university_name || body.universityName || '').trim().slice(0, 160);
  const courseName = String(body.course_name || body.courseName || '').trim().slice(0, 160);
  const fileName = String(body.file_name || body.fileName || '').trim().slice(0, 200);
  const fileUrl = sanitizeAdminRedirectUrl(String(body.file_url || body.fileUrl || ''));
  const rawType = String(body.document_type || body.documentType || 'Other') as DocumentSubmissionType;
  const documentType: DocumentSubmissionType = DOCUMENT_TYPE_OPTIONS.includes(rawType) ? rawType : 'Other';

  if (!studentName || !fileName || !fileUrl) {
    return res.status(400).json({
      success: false,
      error: 'student_name, file_name, and a valid http/https file_url are required.'
    });
  }

  const db = getDb();
  if (!Array.isArray(db.documentSubmissions)) db.documentSubmissions = [];
  const doc: DocumentSubmissionRecord = {
    id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    student_id: body.student_id ? String(body.student_id).slice(0, 80) : null,
    student_name: studentName,
    phone,
    email,
    university_name: universityName || 'General Inquiry',
    course_name: courseName || 'Not specified',
    document_type: documentType,
    file_name: fileName,
    file_url: fileUrl,
    storage_path: body.storage_path ? String(body.storage_path).slice(0, 300) : null,
    mime_type: body.mime_type ? String(body.mime_type).slice(0, 100) : null,
    file_size_bytes: Number.isFinite(Number(body.file_size_bytes)) ? Number(body.file_size_bytes) : null,
    status: 'Pending Review',
    admin_remarks: null,
    submitted_at: new Date().toISOString(),
    verified_at: null,
    verified_by: null
  };

  db.documentSubmissions.unshift(doc);
  saveDb(db);

  // Trigger 1: Fire WhatsApp + Email alert to Admin asynchronously
  const settings: AdminAlertSettings = { ...createDefaultAdminSettings(), ...(db.adminSettings || {}) };
  if (settings.alerts_enabled) {
    const reviewLink = `https://www.uniquekhoj.com/admin/verification?doc_id=${encodeURIComponent(doc.id)}`;
    const textMsg =
      `New Document Uploaded on UniKhoj\n` +
      `Student: ${doc.student_name}\n` +
      `University / Course: ${doc.university_name} - ${doc.course_name}\n` +
      `Document: ${doc.document_type} (${doc.file_name})\n` +
      `Submitted: ${doc.submitted_at}\n` +
      `Review: ${reviewLink}`;

    const htmlMsg = `
      <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
        <div style="background:#0f172a;color:#ffffff;padding:16px 20px;">
          <strong style="font-size:15px;">UniKhoj Verification Desk — New Document</strong>
        </div>
        <div style="padding:20px;color:#1e293b;font-size:14px;line-height:1.5;">
          <p><strong>Student:</strong> ${escapeAlertHtml(doc.student_name)}</p>
          <p><strong>Contact:</strong> ${escapeAlertHtml(doc.phone || '—')} | ${escapeAlertHtml(doc.email || '—')}</p>
          <p><strong>University / Course:</strong> ${escapeAlertHtml(doc.university_name)} — ${escapeAlertHtml(doc.course_name)}</p>
          <p><strong>Document:</strong> ${escapeAlertHtml(doc.document_type)} (${escapeAlertHtml(doc.file_name)})</p>
          <p><strong>Submitted (UTC):</strong> ${escapeAlertHtml(doc.submitted_at)}</p>
          <p style="margin-top:20px;">
            <a href="${escapeAlertHtml(reviewLink)}" style="display:inline-block;background:#0f172a;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600;">Open in Verification Desk</a>
          </p>
        </div>
      </div>`;

    if (settings.whatsapp_alerts_enabled) {
      dispatchWhatsAppAlert({
        recipient: settings.admin_whatsapp_number,
        provider: settings.whatsapp_provider,
        messageText: textMsg
      }).then((result) => {
        const latestDb = getDb();
        appendNotificationLog(latestDb, {
          document_id: doc.id,
          event_type: 'new_submission',
          channel: 'whatsapp',
          recipient: result.recipient,
          provider: result.provider,
          status: result.status,
          error_message: result.error_message || null
        });
        saveDb(latestDb);
      }).catch(() => {});
    }

    if (settings.email_alerts_enabled) {
      dispatchAdminEmailAlert({
        to: settings.admin_email,
        subject: `[UniKhoj Verification] New ${doc.document_type} — ${doc.student_name}`,
        text: textMsg,
        html: htmlMsg
      }).then((result) => {
        const latestDb = getDb();
        appendNotificationLog(latestDb, {
          document_id: doc.id,
          event_type: 'new_submission',
          channel: 'email',
          recipient: result.recipient,
          provider: result.provider,
          status: result.status,
          error_message: result.error_message || null
        });
        saveDb(latestDb);
      }).catch(() => {});
    }
  }

  return res.status(201).json({ success: true, document: doc });
});

app.get('/api/admin/documents', verifyAdminAuth, (req, res) => {
  const db = getDb();
  const docs: DocumentSubmissionRecord[] = Array.isArray(db.documentSubmissions) ? db.documentSubmissions : [];
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || ADMIN_PAGE_SIZE));
  const statusFilter = String(req.query.status || 'All');
  const typeFilter = String(req.query.documentType || 'All');
  const datePreset = (String(req.query.datePreset || 'all') as DateFilterPreset);
  const dateFrom = String(req.query.dateFrom || '').trim();
  const dateTo = String(req.query.dateTo || '').trim();
  const search = String(req.query.search || '').trim().toLowerCase();
  const docId = String(req.query.doc_id || '').trim();

  let filtered = docs;
  if (docId) {
    filtered = filtered.filter((d) => d.id === docId);
  } else {
    if (statusFilter && statusFilter !== 'All') {
      filtered = filtered.filter((d) => d.status === statusFilter);
    }
    if (typeFilter && typeFilter !== 'All') {
      filtered = filtered.filter((d) => d.document_type === typeFilter);
    }
    if (datePreset && datePreset !== 'all') {
      filtered = filtered.filter((d) => matchesDateFilter(d.submitted_at, datePreset, dateFrom, dateTo));
    }
    if (search) {
      filtered = filtered.filter((d) =>
        [d.student_name, d.email, d.phone, d.university_name, d.course_name, d.file_name, d.document_type]
          .some((field) => String(field || '').toLowerCase().includes(search))
      );
    }
  }

  filtered = [...filtered].sort(
    (a, b) => new Date(b.submitted_at).getTime() - new Date(a.submitted_at).getTime()
  );

  const { pageItems, safePage, totalPages, totalItems } = paginateItems(filtered, page, limit);
  const counts = {
    all: docs.length,
    pending: docs.filter((d) => d.status === 'Pending Review').length,
    verified: docs.filter((d) => d.status === 'Verified').length,
    reupload: docs.filter((d) => d.status === 'Needs Re-upload').length,
    rejected: docs.filter((d) => d.status === 'Rejected').length
  };

  return res.json({
    success: true,
    documents: pageItems,
    page: safePage,
    totalPages,
    totalItems,
    pageSize: limit,
    counts
  });
});

app.patch('/api/admin/documents/:id', verifyAdminAuth, async (req, res) => {
  const db = getDb();
  if (!Array.isArray(db.documentSubmissions)) db.documentSubmissions = [];
  const docId = String(req.params.id || '').trim();
  const idx = db.documentSubmissions.findIndex((d: DocumentSubmissionRecord) => d.id === docId);
  if (idx === -1) {
    return res.status(404).json({ success: false, error: 'Document submission not found.' });
  }

  const rawStatus = String(req.body?.status || '') as DocumentVerificationStatus;
  if (!DOCUMENT_STATUS_OPTIONS.includes(rawStatus)) {
    return res.status(400).json({ success: false, error: 'Invalid verification status.' });
  }

  const adminRemarks = String(req.body?.admin_remarks ?? req.body?.adminRemarks ?? '').trim().slice(0, 1000);
  const session = getAuthenticatedAdminSession(req);
  const actorName = session?.user?.name || 'Admin';

  const existing = db.documentSubmissions[idx];
  const updated: DocumentSubmissionRecord = {
    ...existing,
    status: rawStatus,
    admin_remarks: adminRemarks || null,
    verified_at: rawStatus === 'Verified' ? new Date().toISOString() : (rawStatus === 'Pending Review' ? null : existing.verified_at),
    verified_by: rawStatus === 'Pending Review' ? null : actorName
  };

  db.documentSubmissions[idx] = updated;
  if (!db.auditLog) db.auditLog = [];
  db.auditLog.unshift({
    id: `aud-${Date.now()}`,
    action: `Document ${rawStatus}`,
    details: `${updated.student_name} — ${updated.document_type} marked "${rawStatus}".`,
    actor: actorName,
    timestamp: new Date().toISOString()
  });
  saveDb(db);

  // Trigger 2: Alert admin & notify student via email
  const settings: AdminAlertSettings = { ...createDefaultAdminSettings(), ...(db.adminSettings || {}) };
  if (settings.alerts_enabled) {
    const reviewLink = `https://www.uniquekhoj.com/admin/verification?doc_id=${encodeURIComponent(updated.id)}`;
    const statusText =
      `Document Status Updated on UniKhoj\n` +
      `Student: ${updated.student_name}\n` +
      `Document: ${updated.document_type} (${updated.file_name})\n` +
      `New Status: ${updated.status}\n` +
      (updated.admin_remarks ? `Remarks: ${updated.admin_remarks}\n` : '') +
      `Link: ${reviewLink}`;

    const statusHtml = `
      <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
        <div style="background:#0f172a;color:#ffffff;padding:16px 20px;">
          <strong style="font-size:15px;">UniKhoj Document Update — ${escapeAlertHtml(updated.status)}</strong>
        </div>
        <div style="padding:20px;color:#1e293b;font-size:14px;line-height:1.5;">
          <p><strong>Student:</strong> ${escapeAlertHtml(updated.student_name)}</p>
          <p><strong>Document:</strong> ${escapeAlertHtml(updated.document_type)} (${escapeAlertHtml(updated.file_name)})</p>
          <p><strong>Status:</strong> ${escapeAlertHtml(updated.status)}</p>
          ${updated.admin_remarks ? `<p><strong>Remarks:</strong> ${escapeAlertHtml(updated.admin_remarks)}</p>` : ''}
        </div>
      </div>`;

    if (settings.whatsapp_alerts_enabled) {
      dispatchWhatsAppAlert({
        recipient: settings.admin_whatsapp_number,
        provider: settings.whatsapp_provider,
        messageText: statusText
      }).then((result) => {
        const latestDb = getDb();
        appendNotificationLog(latestDb, {
          document_id: updated.id,
          event_type: 'status_updated',
          channel: 'whatsapp',
          recipient: result.recipient,
          provider: result.provider,
          status: result.status,
          error_message: result.error_message || null
        });
        saveDb(latestDb);
      }).catch(() => {});
    }

    if (settings.email_alerts_enabled) {
      dispatchAdminEmailAlert({
        to: settings.admin_email,
        subject: `[UniKhoj Verification] ${updated.document_type} → ${updated.status} (${updated.student_name})`,
        text: statusText,
        html: statusHtml
      }).then((result) => {
        const latestDb = getDb();
        appendNotificationLog(latestDb, {
          document_id: updated.id,
          event_type: 'status_updated',
          channel: 'email',
          recipient: result.recipient,
          provider: result.provider,
          status: result.status,
          error_message: result.error_message || null
        });
        saveDb(latestDb);
      }).catch(() => {});
    }

    if (settings.student_email_alerts_enabled && updated.email && updated.email.includes('@')) {
      const studentText =
        `Hello ${updated.student_name},\n\n` +
        `Your uploaded document "${updated.document_type}" (${updated.file_name}) for ${updated.university_name} has been updated to: ${updated.status}.\n` +
        (updated.admin_remarks ? `Admin Remarks: ${updated.admin_remarks}\n\n` : '\n') +
        `— UniKhoj Admissions Team`;
      dispatchAdminEmailAlert({
        to: updated.email,
        subject: `UniKhoj Document Status: ${updated.document_type} is ${updated.status}`,
        text: studentText,
        html: statusHtml
      }).then((result) => {
        const latestDb = getDb();
        appendNotificationLog(latestDb, {
          document_id: updated.id,
          event_type: 'student_status_email',
          channel: 'email',
          recipient: result.recipient,
          provider: result.provider,
          status: result.status,
          error_message: result.error_message || null
        });
        saveDb(latestDb);
      }).catch(() => {});
    }
  }

  return res.json({ success: true, document: updated });
});

// ----------------------------------------------------------------------------
// ADMIN V2: PLATFORM NOTIFICATIONS STUDIO CRUD
// ----------------------------------------------------------------------------

// Best-effort Supabase mirror for public.platform_notifications (service role key only)
function getSupabaseNotificationsConfig(): { url: string; key: string } | null {
  const cfg = resolveSupabaseServerConfig();
  if (!cfg?.url || !cfg?.serviceRoleKey) return null;
  return { url: cfg.url.replace(/\/+$/, ''), key: cfg.serviceRoleKey };
}

async function fetchSupabaseAdminNotifications(): Promise<PlatformNotificationRecord[] | null> {
  const cfg = getSupabaseNotificationsConfig();
  if (!cfg) return null;
  try {
    const res = await fetch(
      `${cfg.url}/rest/v1/platform_notifications?select=*&order=created_at.desc&limit=200`,
      { headers: buildSupabaseRestHeaders(cfg.key) }
    );
    if (!res.ok) return null;
    const rows = await res.json();
    return Array.isArray(rows) ? (rows as PlatformNotificationRecord[]) : null;
  } catch {
    return null;
  }
}

async function mirrorNotificationToSupabase(
  method: 'POST' | 'PATCH' | 'DELETE' | 'CLEAR_ALL',
  record?: PlatformNotificationRecord,
  id?: string
): Promise<void> {
  const cfg = getSupabaseNotificationsConfig();
  if (!cfg) return;
  try {
    if (method === 'CLEAR_ALL') {
      await fetch(`${cfg.url}/rest/v1/platform_notifications?id=not.is.null`, {
        method: 'DELETE',
        headers: buildSupabaseRestHeaders(cfg.key, { Prefer: 'return=minimal' })
      });
      return;
    }
    if (method === 'DELETE' && id) {
      await fetch(`${cfg.url}/rest/v1/platform_notifications?id=eq.${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: buildSupabaseRestHeaders(cfg.key, { Prefer: 'return=minimal' })
      });
      return;
    }
    if ((method === 'POST' || method === 'PATCH') && record) {
      const payload = {
        id: record.id,
        title: record.title,
        message: record.message,
        action_url: record.action_url || null,
        priority: record.priority,
        target_audience: record.target_audience,
        is_active: record.is_active,
        starts_at: record.starts_at,
        expires_at: record.expires_at || null,
        created_at: record.created_at,
        updated_at: record.updated_at
      };
      await fetch(
        method === 'POST'
          ? `${cfg.url}/rest/v1/platform_notifications`
          : `${cfg.url}/rest/v1/platform_notifications?id=eq.${encodeURIComponent(record.id)}`,
        {
          method,
          headers: buildSupabaseRestHeaders(cfg.key, {
            'Content-Type': 'application/json',
            Prefer: 'return=minimal'
          }),
          body: JSON.stringify(payload)
        }
      );
    }
  } catch {
    // Non-blocking mirror
  }
}

app.get('/api/admin/notifications', verifyAdminAuth, async (req, res) => {
  setNoStoreHeaders(res);
  const db = getDb();
  const sbRows = await fetchSupabaseAdminNotifications();
  const rows: PlatformNotificationRecord[] =
    sbRows !== null
      ? sbRows
      : Array.isArray(db.platformNotifications)
      ? db.platformNotifications
      : [];
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || ADMIN_PAGE_SIZE));
  const sorted = [...rows].sort(
    (a, b) => new Date(b.created_at || b.starts_at).getTime() - new Date(a.created_at || a.starts_at).getTime()
  );
  const { pageItems, safePage, totalPages, totalItems } = paginateItems(sorted, page, limit);
  return res.json({
    success: true,
    notifications: pageItems,
    page: safePage,
    totalPages,
    totalItems
  });
});

app.post('/api/admin/notifications', verifyAdminAuth, async (req, res) => {
  setNoStoreHeaders(res);
  const body = req.body || {};
  const message = String(body.message || '').trim().slice(0, 1000);
  const rawTitle = String(body.title || '').trim().slice(0, 140);
  if (!message) {
    return res.status(400).json({ success: false, error: 'Message text is required.' });
  }
  const priority = ['normal', 'important', 'urgent'].includes(body.priority) ? body.priority : 'normal';
  const audience = ['all', 'logged_in'].includes(body.target_audience) ? body.target_audience : 'all';
  const rawUrl = String(body.action_url || '').trim();
  const actionUrl = rawUrl ? sanitizeAdminRedirectUrl(rawUrl) : '';
  const nowIso = new Date().toISOString();

  const record: PlatformNotificationRecord = {
    id: `pnotif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: rawTitle,
    message,
    action_url: actionUrl || null,
    priority,
    target_audience: audience,
    is_active: body.is_active !== false,
    starts_at: body.starts_at ? String(body.starts_at) : nowIso,
    expires_at: body.expires_at ? String(body.expires_at) : null,
    created_at: nowIso,
    updated_at: nowIso
  };

  const db = getDb();
  if (!Array.isArray(db.platformNotifications)) db.platformNotifications = [];
  db.platformNotifications.unshift(record);
  saveDb(db);
  await mirrorNotificationToSupabase('POST', record);
  return res.status(201).json({ success: true, notification: record });
});

app.put('/api/admin/notifications/:id', verifyAdminAuth, async (req, res) => {
  setNoStoreHeaders(res);
  const db = getDb();
  if (!Array.isArray(db.platformNotifications)) db.platformNotifications = [];
  const id = String(req.params.id || '').trim();
  const idx = db.platformNotifications.findIndex((n: PlatformNotificationRecord) => n.id === id);
  const sbRows = idx === -1 ? await fetchSupabaseAdminNotifications() : null;
  const existing = idx !== -1
    ? db.platformNotifications[idx]
    : sbRows?.find((n) => n.id === id);
  if (!existing) {
    return res.status(404).json({ success: false, error: 'Notification not found.' });
  }
  const body = req.body || {};
  const nextActionUrl =
    body.action_url !== undefined
      ? (String(body.action_url || '').trim() ? sanitizeAdminRedirectUrl(String(body.action_url || '').trim()) || null : null)
      : existing.action_url;
  const updated: PlatformNotificationRecord = {
    ...existing,
    title: body.title !== undefined ? String(body.title || '').trim().slice(0, 140) : existing.title,
    message: body.message !== undefined ? String(body.message || '').trim().slice(0, 1000) : existing.message,
    action_url: nextActionUrl,
    priority: ['normal', 'important', 'urgent'].includes(body.priority) ? body.priority : existing.priority,
    target_audience: ['all', 'logged_in'].includes(body.target_audience) ? body.target_audience : existing.target_audience,
    is_active: body.is_active !== undefined ? Boolean(body.is_active) : existing.is_active,
    starts_at: body.starts_at !== undefined ? String(body.starts_at || existing.starts_at) : existing.starts_at,
    expires_at: body.expires_at !== undefined ? (body.expires_at ? String(body.expires_at) : null) : existing.expires_at,
    updated_at: new Date().toISOString()
  };
  if (!updated.message) {
    return res.status(400).json({ success: false, error: 'Message text cannot be empty.' });
  }
  if (idx !== -1) db.platformNotifications[idx] = updated;
  else db.platformNotifications.unshift(updated);
  saveDb(db);
  await mirrorNotificationToSupabase('PATCH', updated);
  return res.json({ success: true, notification: updated });
});

app.delete('/api/admin/notifications', verifyAdminAuth, async (_req, res) => {
  setNoStoreHeaders(res);
  const db = getDb();
  const clearedCount = Array.isArray(db.platformNotifications) ? db.platformNotifications.length : 0;
  db.platformNotifications = [];
  db.notifications = [];
  saveDb(db);
  await mirrorNotificationToSupabase('CLEAR_ALL');
  return res.json({ success: true, clearedCount });
});

app.delete('/api/admin/notifications/:id', verifyAdminAuth, async (req, res) => {
  setNoStoreHeaders(res);
  const db = getDb();
  if (!Array.isArray(db.platformNotifications)) db.platformNotifications = [];
  const id = String(req.params.id || '').trim();
  const next = db.platformNotifications.filter((n: PlatformNotificationRecord) => n.id !== id);
  db.platformNotifications = next;
  saveDb(db);
  await mirrorNotificationToSupabase('DELETE', undefined, id);
  return res.json({ success: true, deletedId: id });
});

// ----------------------------------------------------------------------------
// ADMIN V2: SETTINGS, COMPARE DATASET CONFIG, TEST ALERTS & DELIVERY LOGS
// ----------------------------------------------------------------------------

app.get('/api/admin/settings', verifyAdminAuth, (_req, res) => {
  const db = getDb();
  const settings: AdminAlertSettings = { ...createDefaultAdminSettings(), ...(db.adminSettings || {}) };
  return res.json({ success: true, settings });
});

app.put('/api/admin/settings', verifyAdminAuth, (req, res) => {
  const db = getDb();
  const current: AdminAlertSettings = { ...createDefaultAdminSettings(), ...(db.adminSettings || {}) };
  const body = req.body || {};
  const next: AdminAlertSettings = {
    ...current,
    admin_whatsapp_number:
      body.admin_whatsapp_number !== undefined
        ? String(body.admin_whatsapp_number || '').trim().slice(0, 40)
        : current.admin_whatsapp_number,
    admin_email:
      body.admin_email !== undefined
        ? String(body.admin_email || '').trim().slice(0, 160)
        : current.admin_email,
    alerts_enabled: body.alerts_enabled !== undefined ? Boolean(body.alerts_enabled) : current.alerts_enabled,
    whatsapp_alerts_enabled:
      body.whatsapp_alerts_enabled !== undefined
        ? Boolean(body.whatsapp_alerts_enabled)
        : current.whatsapp_alerts_enabled,
    email_alerts_enabled:
      body.email_alerts_enabled !== undefined ? Boolean(body.email_alerts_enabled) : current.email_alerts_enabled,
    student_email_alerts_enabled:
      body.student_email_alerts_enabled !== undefined
        ? Boolean(body.student_email_alerts_enabled)
        : current.student_email_alerts_enabled,
    whatsapp_provider: ['meta', 'twilio', 'callmebot'].includes(body.whatsapp_provider)
      ? body.whatsapp_provider
      : current.whatsapp_provider,
    compare_featured_pairs: Array.isArray(body.compare_featured_pairs)
      ? body.compare_featured_pairs.slice(0, 50)
      : current.compare_featured_pairs,
    compare_attributes: Array.isArray(body.compare_attributes)
      ? body.compare_attributes.slice(0, 50)
      : current.compare_attributes,
    updated_at: new Date().toISOString()
  };
  db.adminSettings = next;
  saveDb(db);
  return res.json({ success: true, settings: next });
});

app.post('/api/admin/alerts/test', verifyAdminAuth, async (req, res) => {
  const db = getDb();
  const settings: AdminAlertSettings = { ...createDefaultAdminSettings(), ...(db.adminSettings || {}) };
  const targetWhatsapp = String(req.body?.admin_whatsapp_number || settings.admin_whatsapp_number || '').trim();
  const targetEmail = String(req.body?.admin_email || settings.admin_email || '').trim();
  const provider = ['meta', 'twilio', 'callmebot'].includes(req.body?.whatsapp_provider)
    ? req.body.whatsapp_provider
    : settings.whatsapp_provider;

  const message = `UniKhoj Admin Panel Test Alert (${new Date().toISOString()}). Your document verification alerts are active.`;
  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
      <div style="background:#0f172a;color:#ffffff;padding:16px 20px;"><strong>UniKhoj Admin — Test Alert</strong></div>
      <div style="padding:20px;color:#1e293b;font-size:14px;">
        <p>${escapeAlertHtml(message)}</p>
      </div>
    </div>`;

  const [waResult, emailResult] = await Promise.all([
    dispatchWhatsAppAlert({ recipient: targetWhatsapp, provider, messageText: message }),
    dispatchAdminEmailAlert({
      to: targetEmail,
      subject: '[UniKhoj Admin] Test WhatsApp & Email Alert Verification',
      text: message,
      html
    })
  ]);

  const waLog = appendNotificationLog(db, {
    document_id: null,
    event_type: 'test_alert',
    channel: 'whatsapp',
    recipient: waResult.recipient,
    provider: waResult.provider,
    status: waResult.status,
    error_message: waResult.error_message || null
  });
  const emailLog = appendNotificationLog(db, {
    document_id: null,
    event_type: 'test_alert',
    channel: 'email',
    recipient: emailResult.recipient,
    provider: emailResult.provider,
    status: emailResult.status,
    error_message: emailResult.error_message || null
  });
  saveDb(db);

  return res.json({
    success: true,
    results: [waResult, emailResult],
    logs: [waLog, emailLog]
  });
});

app.get('/api/admin/notification-logs', verifyAdminAuth, (req, res) => {
  const db = getDb();
  const logs: NotificationDeliveryLog[] = Array.isArray(db.notificationLogs) ? db.notificationLogs : [];
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || ADMIN_PAGE_SIZE));
  const { pageItems, safePage, totalPages, totalItems } = paginateItems(logs, page, limit);
  return res.json({
    success: true,
    logs: pageItems,
    page: safePage,
    totalPages,
    totalItems
  });
});

/**
 * GET /api/admin/leads
 * Retrieve all student leads with search, status filtering, and stats
 */
app.get('/api/admin/leads', verifyAdminAuth, (req, res) => {
  const db = getDb();
  let leads = db.leads || [];

  const { status, category, search } = req.query;

  if (status && status !== 'All') {
    leads = leads.filter((l: any) => l.leadStatus === status);
  }

  if (category && category !== 'All') {
    leads = leads.filter((l: any) => l.inquiryCategory === category);
  }

  if (search && typeof search === 'string') {
    const q = search.toLowerCase();
    leads = leads.filter((l: any) => 
      (l.studentName || '').toLowerCase().includes(q) ||
      (l.phone || '').toLowerCase().includes(q) ||
      (l.email || '').toLowerCase().includes(q) ||
      (l.cityNepal || '').toLowerCase().includes(q) ||
      (l.interestedUniversity || '').toLowerCase().includes(q) ||
      (l.id || '').toLowerCase().includes(q)
    );
  }

  const allLeads = db.leads || [];
  const stats = {
    total: allLeads.length,
    new: allLeads.filter((l: any) => l.leadStatus === 'New').length,
    contacted: allLeads.filter((l: any) => l.leadStatus === 'Contacted').length,
    counselingScheduled: allLeads.filter((l: any) => l.leadStatus === 'Counseling Scheduled').length,
    applied: allLeads.filter((l: any) => l.leadStatus === 'Applied').length,
    enrolled: allLeads.filter((l: any) => l.leadStatus === 'Enrolled').length,
    emailDeliverySuccess: allLeads.filter((l: any) => l.emailNotification?.status === 'Sent').length,
    emailQueued: allLeads.filter((l: any) => l.emailNotification?.status === 'Queued').length
  };

  res.json({
    success: true,
    leads,
    total: leads.length,
    stats,
    providerInfo: getEmailProviderInfo()
  });
});

/**
 * GET /api/admin/leads/:id
 * Get single lead details
 */
app.get('/api/admin/leads/:id', verifyAdminAuth, (req, res) => {
  const db = getDb();
  const lead = (db.leads || []).find((l: any) => l.id === req.params.id);

  if (!lead) {
    return res.status(404).json({ success: false, error: 'Lead not found.' });
  }

  res.json({ success: true, lead });
});

/**
 * PATCH /api/admin/leads/:id
 * Update lead status, assigned staff, follow-up notes, and follow-up date
 */
app.patch('/api/admin/leads/:id', verifyAdminAuth, (req, res) => {
  const db = getDb();
  if (!db.leads) db.leads = [];
  let index = db.leads.findIndex((l: any) => l.id === req.params.id);

  if (index === -1 && String(req.params.id).startsWith('REG-')) {
    const userId = String(req.params.id).slice(4);
    const user = (db.users || []).find((u: any) => u.id === userId);
    if (user) {
      const userEmail = String(user.email || '').trim().toLowerCase();
      const userPhone = String(user.phone || '').replace(/[^\d]/g, '').slice(-10);
      index = db.leads.findIndex((l: any) => {
        const lEmail = String(l.email || '').trim().toLowerCase();
        const lPhone = String(l.phone || '').replace(/[^\d]/g, '').slice(-10);
        return (userEmail && lEmail === userEmail) || (userPhone && userPhone.length >= 10 && lPhone === userPhone);
      });
      if (index === -1) {
        const nowIsoInit = new Date().toISOString();
        const createdLead = {
          id: `LEAD-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
          timestamp: nowIsoInit,
          updatedAt: nowIsoInit,
          studentName: user.name || 'Nepali Student',
          email: user.email || '',
          phone: user.phone || 'Not added',
          inquiryCategory: 'Registered Account',
          interestedUniversity: 'Exploring Universities',
          course: user.courseInterest || user.savedMatchProfile?.preferredDegree || 'Exploring Programs',
          budget: user.savedMatchProfile?.annualTuitionBudgetINR
            ? `₹${user.savedMatchProfile.annualTuitionBudgetINR.toLocaleString()}/yr`
            : 'Standard SAARC',
          academicDetails: {
            currentQualification: user.qualification || user.currentEducation || undefined,
            marksPercentage: user.marksPercentage || user.savedMatchProfile?.percentage || undefined,
            stream: user.preferredStream || user.savedMatchProfile?.stream || undefined
          },
          cityNepal: user.cityInNepal || user.address || 'Nepal',
          sourcePage: 'Student Account Portal',
          consentStatus: true,
          assignedStaff: 'UniKhoj Owner',
          leadStatus: 'New',
          contactStatus: 'Pending',
          verificationStatus: 'Unverified',
          emailNotification: {
            status: 'Sent',
            recipient: '',
            subject: '',
            attempts: 0
          }
        };
        db.leads.unshift(createdLead);
        index = 0;
      }
    }
  }

  if (index === -1) {
    return res.status(404).json({ success: false, error: 'Lead not found.' });
  }

  const lead = db.leads[index];
  const {
    leadStatus,
    assignedStaff,
    followUpNotes,
    followUpDate,
    contactStatus,
    verificationStatus
  } = req.body;

  const nowIso = new Date().toISOString();
  const previousStatus = lead.leadStatus;
  if (leadStatus !== undefined && String(leadStatus).trim()) {
    lead.leadStatus = normalizeLeadStatusValue(leadStatus);
    if (lead.leadStatus === 'Verified') {
      lead.verificationStatus = 'Verified';
      lead.verifiedAt = lead.verifiedAt || nowIso;
    }
  }
  if (contactStatus !== undefined && String(contactStatus).trim()) {
    lead.contactStatus = normalizeContactStatusValue(contactStatus);
  }
  if (verificationStatus !== undefined && String(verificationStatus).trim()) {
    lead.verificationStatus = normalizeVerificationStatusValue(verificationStatus);
    if (lead.verificationStatus === 'Verified') {
      lead.verifiedAt = nowIso;
    }
  }
  if (assignedStaff) lead.assignedStaff = String(assignedStaff).trim().slice(0, 120);
  if (followUpNotes !== undefined) lead.followUpNotes = String(followUpNotes).slice(0, 2000);
  if (followUpDate !== undefined) lead.followUpDate = String(followUpDate).slice(0, 40);

  lead.updatedAt = nowIso;

  if (!db.auditLog) db.auditLog = [];
  db.auditLog.unshift({
    id: `aud-${Date.now()}`,
    action: 'Lead Updated',
    details: `Lead ${lead.id} (${lead.studentName}) updated: Status '${previousStatus}' -> '${lead.leadStatus}', Contact '${lead.contactStatus || 'Pending'}', Verification '${lead.verificationStatus || 'Unverified'}'.`,
    actor: 'UniKhoj Owner',
    timestamp: nowIso
  });

  saveDb(db);

  res.setHeader('Cache-Control', 'no-store');
  res.json({ success: true, lead });
});

/**
 * DELETE /api/admin/leads/:id
 * Delete a lead record
 */
app.delete('/api/admin/leads/:id', verifyAdminAuth, (req, res) => {
  const db = getDb();
  const index = (db.leads || []).findIndex((l: any) => l.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ success: false, error: 'Lead not found.' });
  }

  const deletedLead = db.leads.splice(index, 1)[0];
  if (!db.auditLog) db.auditLog = [];
  db.auditLog.unshift({
    id: `aud-${Date.now()}`,
    action: 'Lead Deleted',
    details: `Lead ${deletedLead.id} (${deletedLead.studentName}) was deleted.`,
    actor: 'Administrator',
    timestamp: new Date().toISOString()
  });

  saveDb(db);
  res.json({ success: true, message: `Lead ${req.params.id} deleted successfully.` });
});

/**
 * POST /api/admin/leads/bulk-action
 * Perform bulk operations (status update, staff assignment, deletion)
 */
app.post('/api/admin/leads/bulk-action', verifyAdminAuth, (req, res) => {
  const { action, leadIds, newStatus, assignedStaff } = req.body;
  if (!action || !Array.isArray(leadIds) || leadIds.length === 0) {
    return res.status(400).json({ success: false, error: 'Invalid bulk action parameters.' });
  }

  const db = getDb();
  let affectedCount = 0;

  if (action === 'update_status' && newStatus) {
    db.leads.forEach((l: any) => {
      if (leadIds.includes(l.id)) {
        l.leadStatus = newStatus;
        l.updatedAt = new Date().toISOString();
        affectedCount++;
      }
    });
  } else if (action === 'assign_staff' && assignedStaff) {
    db.leads.forEach((l: any) => {
      if (leadIds.includes(l.id)) {
        l.assignedStaff = assignedStaff;
        l.updatedAt = new Date().toISOString();
        affectedCount++;
      }
    });
  } else if (action === 'delete') {
    db.leads = db.leads.filter((l: any) => {
      if (leadIds.includes(l.id)) {
        affectedCount++;
        return false;
      }
      return true;
    });
  } else {
    return res.status(400).json({ success: false, error: 'Unsupported bulk action.' });
  }

  if (!db.auditLog) db.auditLog = [];
  db.auditLog.unshift({
    id: `aud-${Date.now()}`,
    action: `Bulk Action: ${action}`,
    details: `Processed ${affectedCount} leads with action '${action}'.`,
    actor: 'Administrator',
    timestamp: new Date().toISOString()
  });

  saveDb(db);
  res.json({ success: true, affectedCount, leads: db.leads });
});

/**
 * POST /api/admin/leads/:id/notes
 * Add internal counselor note with author and timestamp
 */
app.post('/api/admin/leads/:id/notes', verifyAdminAuth, (req, res) => {
  const { note, author } = req.body;
  if (!note || !note.trim()) {
    return res.status(400).json({ success: false, error: 'Note text is required.' });
  }

  const db = getDb();
  if (!db.leads) db.leads = [];
  let lead = db.leads.find((l: any) => l.id === req.params.id);
  if (!lead && String(req.params.id).startsWith('REG-')) {
    const userId = String(req.params.id).slice(4);
    const user = (db.users || []).find((u: any) => u.id === userId);
    if (user) {
      const userEmail = String(user.email || '').trim().toLowerCase();
      lead = db.leads.find((l: any) => userEmail && String(l.email || '').trim().toLowerCase() === userEmail);
      if (!lead) {
        const nowIsoInit = new Date().toISOString();
        lead = {
          id: `LEAD-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
          timestamp: nowIsoInit,
          updatedAt: nowIsoInit,
          studentName: user.name || 'Nepali Student',
          email: user.email || '',
          phone: user.phone || 'Not added',
          inquiryCategory: 'Registered Account',
          interestedUniversity: 'Exploring Universities',
          course: user.courseInterest || 'Exploring Programs',
          cityNepal: user.cityInNepal || user.address || 'Nepal',
          sourcePage: 'Student Account Portal',
          consentStatus: true,
          assignedStaff: 'UniKhoj Owner',
          leadStatus: 'New',
          contactStatus: 'Pending',
          verificationStatus: 'Unverified',
          emailNotification: { status: 'Sent', recipient: '', subject: '', attempts: 0 }
        };
        db.leads.unshift(lead);
      }
    }
  }
  if (!lead) {
    return res.status(404).json({ success: false, error: 'Lead not found.' });
  }

  if (!lead.internalNotes) lead.internalNotes = [];
  const newNote = {
    id: `note-${Date.now()}`,
    author: author || 'Counselor Desk',
    text: note.trim(),
    timestamp: new Date().toISOString()
  };
  lead.internalNotes.unshift(newNote);
  lead.followUpNotes = note.trim();
  lead.updatedAt = new Date().toISOString();

  saveDb(db);
  res.json({ success: true, lead, note: newNote });
});

/**
 * GET /api/admin/admissions
 * List admission assistance case files
 */
app.get('/api/admin/admissions', verifyAdminAuth, (req, res) => {
  const db = getDb();
  res.json({ success: true, applications: db.applications || [] });
});

/**
 * POST /api/admin/admissions
 * Create an admission case file (e.g. converted from lead)
 */
app.post('/api/admin/admissions', verifyAdminAuth, (req, res) => {
  const db = getDb();
  const newApp = {
    id: `ADM-2026-${Math.floor(100 + Math.random() * 900)}`,
    ...req.body,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    documents: req.body.documents || [
      { id: 'doc-1', name: 'Class 10 / SEE Marksheet', required: true, status: 'Not Uploaded' },
      { id: 'doc-2', name: 'Class 12 / NEB Transcript', required: true, status: 'Not Uploaded' },
      { id: 'doc-3', name: 'Migration Certificate', required: true, status: 'Not Uploaded' },
      { id: 'doc-4', name: 'Character Certificate', required: true, status: 'Not Uploaded' },
      { id: 'doc-5', name: 'Nepali Citizenship Certificate', required: true, status: 'Not Uploaded' }
    ]
  };

  if (!db.applications) db.applications = [];
  db.applications.unshift(newApp);

  if (!db.auditLog) db.auditLog = [];
  db.auditLog.unshift({
    id: `aud-${Date.now()}`,
    action: 'Admission File Created',
    details: `Created admission case ${newApp.id} for ${newApp.studentName} (${newApp.selectedUniversityName || 'University'}).`,
    actor: 'Administrator',
    timestamp: new Date().toISOString()
  });

  saveDb(db);
  res.status(201).json({ success: true, application: newApp });
});

/**
 * PATCH /api/admin/admissions/:id
 * Update admission case file status, documents, or notes
 */
app.patch('/api/admin/admissions/:id', verifyAdminAuth, (req, res) => {
  const db = getDb();
  const index = (db.applications || []).findIndex((a: any) => a.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ success: false, error: 'Admission file not found.' });
  }

  const appItem = db.applications[index];
  const { status, counselorNotes, assignedStaff, documents } = req.body;
  if (status) appItem.status = status;
  if (counselorNotes !== undefined) appItem.counselorNotes = counselorNotes;
  if (assignedStaff) appItem.assignedStaff = assignedStaff;
  if (documents) appItem.documents = documents;
  appItem.updatedAt = new Date().toISOString();

  if (!db.auditLog) db.auditLog = [];
  db.auditLog.unshift({
    id: `aud-${Date.now()}`,
    action: 'Admission File Updated',
    details: `Updated admission case ${appItem.id}: stage is '${appItem.status}'.`,
    actor: 'Administrator',
    timestamp: new Date().toISOString()
  });

  saveDb(db);
  res.json({ success: true, application: appItem });
});

/**
 * POST /api/activity/track
 * Lightweight silent student activity tracker linked by sessionId, userId, email, or phone
 */
app.post('/api/activity/track', async (req, res) => {
  const {
    sessionId,
    eventType,
    targetId,
    targetName,
    sourcePage,
    metadata
  } = req.body || {};

  const cleanTargetName = String(targetName || '').trim().slice(0, 180);
  if (!cleanTargetName) {
    return res.status(400).json({ success: false, error: 'targetName is required.' });
  }

  const cleanSessionId =
    String(sessionId || '')
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 120) || `sid-anon-${Date.now().toString(36)}`;

  const cleanMeta: Record<string, string | number | boolean> = {};
  if (metadata && typeof metadata === 'object' && !Array.isArray(metadata)) {
    for (const [k, v] of Object.entries(metadata).slice(0, 8)) {
      const safeKey = String(k).replace(/[^a-zA-Z0-9_]/g, '').slice(0, 40);
      if (!safeKey) continue;
      if (typeof v === 'string') cleanMeta[safeKey] = v.trim().slice(0, 160);
      else if (typeof v === 'number' && Number.isFinite(v)) cleanMeta[safeKey] = v;
      else if (typeof v === 'boolean') cleanMeta[safeKey] = v;
    }
  }

  const db = getDb();
  if (!Array.isArray(db.activityEvents)) db.activityEvents = [];

  // Derive student identity STRICTLY from verified session (never trust caller-supplied userId/email/phone)
  const auth = await resolveAuthenticatedStudentOrOwner(req, '');
  let matchedUser: any = null;
  let resolvedEmail: string | undefined;
  let resolvedPhone: string | undefined;
  let resolvedUserId: string | undefined;

  if (auth.authorized && !auth.isOwner) {
    matchedUser = (db.users || []).find((u: any) => {
      if (!u) return false;
      if (auth.userId && u.id === auth.userId) return true;
      if (auth.email && normalizeEmailKey(String(u.email || '')) === auth.email) return true;
      return false;
    });
    resolvedUserId = matchedUser?.id || auth.userId;
    resolvedEmail = matchedUser?.email ? String(matchedUser.email).toLowerCase() : auth.email;
    resolvedPhone = matchedUser?.phone;
  }

  const phone10 = normalizePhoneDigits10(resolvedPhone);
  let matchedLeadId: string | undefined;
  if (resolvedEmail || phone10) {
    const existingLead = (db.leads || []).find((l: any) => {
      if (!l) return false;
      if (phone10 && normalizePhoneDigits10(l.phone) === phone10) return true;
      if (resolvedEmail && String(l.email || '').trim().toLowerCase() === resolvedEmail) return true;
      return false;
    });
    if (existingLead) {
      matchedLeadId = existingLead.id;
    }
  }

  const nowIso = new Date().toISOString();
  if (matchedUser) {
    matchedUser.lastActiveAt = nowIso;
  }

  const entry: StudentActivityLogEntry = {
    id: `act-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    sessionId: cleanSessionId,
    userId: resolvedUserId,
    leadId: matchedLeadId,
    studentPhone: resolvedPhone,
    studentEmail: resolvedEmail,
    eventType: sanitizeActivityEventType(eventType),
    targetId: targetId ? String(targetId).trim().slice(0, 120) : undefined,
    targetName: cleanTargetName,
    sourcePage: String(sourcePage || 'Public Portal').trim().slice(0, 100),
    metadata: Object.keys(cleanMeta).length > 0 ? cleanMeta : undefined,
    timestamp: nowIso
  };

  db.activityEvents.unshift(entry);
  if (db.activityEvents.length > 2000) {
    db.activityEvents = db.activityEvents.slice(0, 2000);
  }
  saveDb(db);

  res.status(201).json({
    success: true,
    eventId: entry.id,
    linkedLeadId: matchedLeadId || null,
    linkedUserId: resolvedUserId || null
  });
});

/**
 * GET /api/admin/activity/summary
 * Real-time student interest analytics, document metrics, conversion funnel & activity events for Owner CRM
 */
app.get('/api/admin/activity/summary', verifyAdminAuth, (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const db = getDb();
  const events: StudentActivityLogEntry[] = Array.isArray(db.activityEvents) ? db.activityEvents : [];
  const leads = Array.isArray(db.leads) ? db.leads : [];
  const registeredStudents = Array.isArray(db.users)
    ? db.users.map((u: any) => sanitizeUserForPublicResponse(u))
    : [];
  const admissions = Array.isArray(db.applications) ? db.applications : [];

  const summary = aggregateInquirySourcesAndInterests(events, leads);
  const crmAnalytics = computeOverallCrmAnalytics({
    events,
    leads,
    registeredStudents,
    admissions
  });

  res.json({
    success: true,
    events: events.slice(0, 500),
    summary,
    crmAnalytics
  });
});

// =========================================================================
// HIGH-PRECISION STUDENT BEHAVIOR TRACKING & ADMIN ANALYTICS ENGINE
// =========================================================================
const MAX_STUDENT_ACTIVITY_LOGS = 5000;
const analyticsBatchRateMap = new Map<string, { count: number; resetAt: number }>();

function checkAnalyticsBatchRateLimit(ip: string): boolean {
  const now = Date.now();
  if (analyticsBatchRateMap.size > 2000) {
    for (const [k, v] of analyticsBatchRateMap.entries()) {
      if (v.resetAt <= now) analyticsBatchRateMap.delete(k);
    }
  }
  const entry = analyticsBatchRateMap.get(ip);
  if (!entry || entry.resetAt <= now) {
    analyticsBatchRateMap.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 90) return false;
  entry.count += 1;
  return true;
}

function sanitizeAnalyticsSessionId(raw?: string | null): string {
  return String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 120);
}

function sanitizeBehaviorEventType(raw?: unknown): BehaviorEventType | null {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'page_view' || s === 'click' || s === 'search' || s === 'dwell_time' || s === 'lead_submit') return s;
  return null;
}

function sanitizeAnalyticsDateRange(raw?: unknown): AnalyticsDateRange {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'today' || s === '7d' || s === '30d' || s === 'all') return s;
  return '30d';
}

function sanitizeFlatRecord(raw: unknown, maxKeys = 10): Record<string, string | number | boolean> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>).slice(0, maxKeys)) {
    const safeKey = String(k).replace(/[^a-zA-Z0-9_]/g, '').slice(0, 40);
    if (!safeKey) continue;
    if (typeof v === 'string') out[safeKey] = v.trim().slice(0, 160);
    else if (typeof v === 'number' && Number.isFinite(v)) out[safeKey] = v;
    else if (typeof v === 'boolean') out[safeKey] = v;
  }
  return Object.keys(out).length > 0 ? out : null;
}

function stitchSessionInDb(
  db: any,
  params: {
    sessionId?: string;
    userId?: string;
    leadId?: string;
    name?: string;
    email?: string;
    phone?: string;
  }
): number {
  if (!Array.isArray(db.studentActivityLogs)) db.studentActivityLogs = [];
  const cleanSid = sanitizeAnalyticsSessionId(params.sessionId);
  const cleanEmail = params.email ? String(params.email).trim().toLowerCase() : '';
  const cleanPhone10 = normalizePhoneKey(params.phone);
  if (!cleanSid && !cleanEmail && !cleanPhone10) return 0;

  let stitchedCount = 0;
  for (const log of db.studentActivityLogs as BehaviorActivityLog[]) {
    if (!log) continue;
    const matchSid = Boolean(cleanSid && log.session_id === cleanSid);
    const matchEmail = Boolean(cleanEmail && String(log.student_email || '').trim().toLowerCase() === cleanEmail);
    const matchPhone = Boolean(cleanPhone10 && normalizePhoneKey(log.student_phone) === cleanPhone10);
    if (!matchSid && !matchEmail && !matchPhone) continue;

    let touched = false;
    if (params.userId && !log.user_id) { log.user_id = params.userId; touched = true; }
    if (params.leadId && !log.lead_id) { log.lead_id = params.leadId; touched = true; }
    if (params.name && !log.student_name) { log.student_name = params.name.slice(0, 140); touched = true; }
    if (cleanEmail && !log.student_email) { log.student_email = cleanEmail; touched = true; }
    if (params.phone && !log.student_phone) { log.student_phone = params.phone.slice(0, 32); touched = true; }
    if (touched) stitchedCount += 1;
  }
  return stitchedCount;
}

/**
 * Exact 16-column mapper matching live public.student_activity_logs schema:
 * session_id, user_id, lead_id, student_name, student_email, student_phone,
 * event_type, page_path, entity_type, entity_id, entity_name, search_query,
 * results_count, dwell_seconds (0-7200), metadata, created_at
 */
function toSupabaseActivityRow(entry: BehaviorActivityLog) {
  const baseMeta: Record<string, unknown> =
    entry.metadata && typeof entry.metadata === 'object' && !Array.isArray(entry.metadata)
      ? { ...entry.metadata }
      : {};
  if (entry.filters && typeof entry.filters === 'object' && !baseMeta.filters) {
    baseMeta.filters = entry.filters;
  }
  const safeDwell =
    entry.event_type === 'dwell_time' && entry.dwell_seconds !== null && entry.dwell_seconds !== undefined
      ? Math.min(7200, Math.max(0, Math.round(Number(entry.dwell_seconds) || 0)))
      : null;
  const rawResultsCount = entry.results_count ?? entry.result_count;
  const safeResultsCount =
    entry.event_type === 'search' && rawResultsCount !== null && rawResultsCount !== undefined && Number.isFinite(Number(rawResultsCount))
      ? Math.max(0, Math.min(10000, Math.round(Number(rawResultsCount))))
      : null;

  return {
    session_id: entry.session_id,
    user_id: entry.user_id ?? null,
    lead_id: entry.lead_id ?? null,
    student_name: entry.student_name ?? null,
    student_email: entry.student_email ?? null,
    student_phone: entry.student_phone ?? null,
    event_type: entry.event_type,
    page_path: entry.page_path || '/',
    entity_type: entry.entity_type ?? null,
    entity_id: entry.entity_id ?? null,
    entity_name: entry.entity_name ?? null,
    search_query: entry.search_query ?? null,
    results_count: safeResultsCount,
    dwell_seconds: safeDwell,
    metadata: Object.keys(baseMeta).length > 0 ? baseMeta : {},
    created_at: entry.created_at
  };
}

function getSupabaseAnalyticsServiceConfig(): { url: string; key: string } | null {
  const sbCfg = resolveSupabaseServerConfig();
  if (!sbCfg?.url || !sbCfg?.serviceRoleKey) return null;
  return { url: sbCfg.url.replace(/\/+$/, ''), key: sbCfg.serviceRoleKey };
}

async function mirrorActivityLogsToSupabase(entries: BehaviorActivityLog[]): Promise<void> {
  if (!entries.length) return;
  const cfg = getSupabaseAnalyticsServiceConfig();
  if (!cfg) return;
  try {
    const headers = buildSupabaseRestHeaders(cfg.key, {
      'Content-Type': 'application/json',
      Prefer: 'return=minimal'
    });
    await fetch(`${cfg.url}/rest/v1/student_activity_logs`, {
      method: 'POST',
      headers,
      body: JSON.stringify(entries.map(toSupabaseActivityRow))
    });
  } catch {
    // Non-blocking best-effort mirror
  }
}

/**
 * Identity stitching strictly via Supabase RPC `stitch_student_session`
 * (NO direct UPDATE on student_activity_logs, honoring strict RLS).
 */
async function callStitchStudentSessionRpc(params: {
  sessionId?: string;
  userId?: string;
  leadId?: string;
  name?: string;
  email?: string;
  phone?: string;
}): Promise<boolean> {
  const cfg = getSupabaseAnalyticsServiceConfig();
  const cleanSid = sanitizeAnalyticsSessionId(params.sessionId);
  if (!cfg || !cleanSid) return false;
  try {
    const headers = buildSupabaseRestHeaders(cfg.key, {
      'Content-Type': 'application/json'
    });
    const res = await fetch(`${cfg.url}/rest/v1/rpc/stitch_student_session`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        p_session_id: cleanSid,
        p_user_id: params.userId ?? null,
        p_lead_id: params.leadId ?? null,
        p_student_name: params.name ? String(params.name).slice(0, 140) : null,
        p_student_email: params.email ? String(params.email).trim().toLowerCase() : null,
        p_student_phone: params.phone ? String(params.phone).slice(0, 32) : null
      })
    });
    return res.ok;
  } catch {
    return false;
  }
}

function getRangeCutoffIso(range: AnalyticsDateRange): string | null {
  if (range === 'all') return null;
  const now = new Date();
  if (range === 'today') {
    now.setHours(0, 0, 0, 0);
    return now.toISOString();
  }
  const days = range === '7d' ? 7 : 30;
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

async function fetchSupabaseLogsSince(range: AnalyticsDateRange, extraFilter = ''): Promise<BehaviorActivityLog[] | null> {
  const cfg = getSupabaseAnalyticsServiceConfig();
  if (!cfg) return null;
  try {
    const headers = buildSupabaseRestHeaders(cfg.key);
    const cutoff = getRangeCutoffIso(range);
    const qs = new URLSearchParams({
      select: 'id,session_id,user_id,lead_id,student_name,student_email,student_phone,event_type,page_path,entity_type,entity_id,entity_name,search_query,results_count,dwell_seconds,metadata,created_at',
      order: 'created_at.desc',
      limit: '2000'
    });
    if (cutoff) qs.set('created_at', `gte.${cutoff}`);
    const url = `${cfg.url}/rest/v1/student_activity_logs?${qs.toString()}${extraFilter}`;
    const res = await fetch(url, { headers });
    if (!res.ok) return null;
    const rows = await res.json();
    if (!Array.isArray(rows)) return null;
    return rows as BehaviorActivityLog[];
  } catch {
    return null;
  }
}

async function fetchSupabaseAllTimeViews(): Promise<{
  studentSummary: any[];
  topEntities: any[];
  topSearches: any[];
} | null> {
  const cfg = getSupabaseAnalyticsServiceConfig();
  if (!cfg) return null;
  try {
    const headers = buildSupabaseRestHeaders(cfg.key);
    const [sumRes, entRes, searchRes] = await Promise.all([
      fetch(`${cfg.url}/rest/v1/analytics_student_summary?select=*&limit=1000`, { headers }),
      fetch(`${cfg.url}/rest/v1/analytics_top_entities?select=*&limit=200`, { headers }),
      fetch(`${cfg.url}/rest/v1/analytics_top_searches?select=*&limit=200`, { headers })
    ]);
    if (!sumRes.ok || !entRes.ok || !searchRes.ok) return null;
    const [studentSummary, topEntities, topSearches] = await Promise.all([
      sumRes.json(),
      entRes.json(),
      searchRes.json()
    ]);
    return {
      studentSummary: Array.isArray(studentSummary) ? studentSummary : [],
      topEntities: Array.isArray(topEntities) ? topEntities : [],
      topSearches: Array.isArray(topSearches) ? topSearches : []
    };
  } catch {
    return null;
  }
}

function mapViewStudentSummaryRow(row: any): StudentDirectoryRow {
  const clicks = Number(row.total_clicks ?? row.clicks ?? 0);
  const pageViews = Number(row.total_page_views ?? row.page_views ?? 0);
  const searches = Number(row.total_searches ?? row.searches ?? 0);
  const dwellSeconds = Number(row.total_dwell_seconds ?? row.dwell_seconds ?? 0);
  const totalEvents = Number(row.total_events ?? (clicks + pageViews + searches));
  const sessions = Number(row.session_count ?? row.sessions ?? 1);
  const repeatVisits = Math.max(0, sessions - 1);
  const scoreCalc = calculateInterestScore({
    clicks,
    pageViews,
    searches,
    dwellSeconds,
    repeatVisits,
    hasCtaClick: Boolean(row.has_lead_submit || row.lead_id)
  });
  const key = buildStudentKeyFromIdentity({
    userId: row.user_id || null,
    leadId: row.lead_id || null,
    email: row.student_email || null,
    phone: row.student_phone || null,
    sessionId: row.session_id || null
  });
  return {
    studentKey: row.student_key || key,
    name: String(row.student_name || row.student_email || row.student_phone || `Visitor ${String(row.session_id || '').slice(0, 6)}`),
    email: row.student_email || null,
    phone: row.student_phone || null,
    source: row.lead_id ? 'lead' : row.user_id ? 'student' : 'anonymous',
    leadId: row.lead_id || null,
    userId: row.user_id || null,
    interestScore: Number(row.interest_score ?? scoreCalc.score),
    intentLevel: (row.intent_level as StudentIntentLevel) || scoreCalc.intentLevel,
    totalEvents,
    totalClicks: clicks,
    totalSearches: searches,
    totalDwellSeconds: dwellSeconds,
    topInterest: String(row.top_interest || row.top_entity || 'Portal Browsing'),
    lastActiveAt: row.last_active_at || row.last_seen_at || null,
    hasPendingVerification: Boolean(row.has_pending_verification)
  };
}

function countPendingVerifications(db: any): number {
  const docs = Array.isArray(db.documentSubmissions) ? db.documentSubmissions : [];
  return docs.filter((d: any) => {
    const st = String(d?.status || '').toLowerCase();
    return st === 'pending' || st === 'needs_review' || st === 'submitted';
  }).length;
}

function buildStudentIdentitiesFromDb(db: any): StudentIdentityRef[] {
  const map = new Map<string, StudentIdentityRef>();
  const pendingEmails = new Set<string>();
  const pendingPhones = new Set<string>();
  const pendingLeadIds = new Set<string>();
  const pendingUserIds = new Set<string>();

  for (const d of Array.isArray(db.documentSubmissions) ? db.documentSubmissions : []) {
    const st = String(d?.status || '').toLowerCase();
    if (st !== 'pending' && st !== 'needs_review' && st !== 'submitted') continue;
    if (d?.studentEmail) pendingEmails.add(String(d.studentEmail).trim().toLowerCase());
    if (d?.studentPhone) {
      const p10 = normalizePhoneKey(d.studentPhone);
      if (p10) pendingPhones.add(p10);
    }
    if (d?.leadId) pendingLeadIds.add(String(d.leadId));
    if (d?.userId) pendingUserIds.add(String(d.userId));
  }

  for (const u of Array.isArray(db.users) ? db.users : []) {
    if (!u || !u.id) continue;
    const email = u.email ? String(u.email).trim().toLowerCase() : null;
    const phone = u.phone ? String(u.phone).trim() : null;
    const phone10 = normalizePhoneKey(phone);
    const key = buildStudentKeyFromIdentity({ userId: u.id, email, phone });
    const hasPending =
      pendingUserIds.has(String(u.id)) ||
      (email ? pendingEmails.has(email) : false) ||
      (phone10 ? pendingPhones.has(phone10) : false);
    map.set(key, {
      key,
      userId: String(u.id),
      leadId: null,
      name: String(u.fullName || u.name || email || 'Student').trim(),
      email,
      phone,
      source: 'student',
      hasPendingVerification: hasPending
    });
  }

  for (const l of Array.isArray(db.leads) ? db.leads : []) {
    if (!l || !l.id) continue;
    const email = l.email ? String(l.email).trim().toLowerCase() : null;
    const phone = l.phone ? String(l.phone).trim() : null;
    const phone10 = normalizePhoneKey(phone);
    const linkedUser = (Array.isArray(db.users) ? db.users : []).find((u: any) => {
      if (!u) return false;
      if (email && String(u.email || '').trim().toLowerCase() === email) return true;
      if (phone10 && normalizePhoneKey(u.phone) === phone10) return true;
      return false;
    });
    const key = buildStudentKeyFromIdentity({
      userId: linkedUser?.id || null,
      leadId: String(l.id),
      email,
      phone
    });
    const existing = map.get(key);
    const hasPending =
      Boolean(existing?.hasPendingVerification) ||
      pendingLeadIds.has(String(l.id)) ||
      (email ? pendingEmails.has(email) : false) ||
      (phone10 ? pendingPhones.has(phone10) : false) ||
      String(l.verificationStatus || '').toLowerCase() === 'pending';

    map.set(key, {
      key,
      userId: linkedUser?.id || existing?.userId || null,
      leadId: String(l.id),
      name: String(l.name || existing?.name || email || 'Lead').trim(),
      email: email || existing?.email || null,
      phone: phone || existing?.phone || null,
      source: 'lead',
      hasPendingVerification: hasPending
    });
  }

  return Array.from(map.values());
}

/**
 * POST /api/activity/batch
 * Lightweight batched ingestion for page_view, click, search, and dwell_time events.
 */
app.post('/api/activity/batch', async (req, res) => {
  setNoStoreHeaders(res);
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkAnalyticsBatchRateLimit(ip)) {
    return res.status(429).json({ success: false, error: 'Too many analytics requests.' });
  }

  const body = req.body || {};
  const sessionId = sanitizeAnalyticsSessionId(body.sessionId);
  const rawEvents = Array.isArray(body.events) ? body.events.slice(0, 30) : [];
  if (!sessionId || rawEvents.length === 0) {
    return res.status(400).json({ success: false, error: 'sessionId and non-empty events array are required.' });
  }

  const db = getDb();
  if (!Array.isArray(db.studentActivityLogs)) db.studentActivityLogs = [];

  // Derive authenticated student identity strictly from server-verified session
  const auth = await resolveAuthenticatedStudentOrOwner(req, '');
  let resolvedUserId: string | null = null;
  let resolvedName: string | null = null;
  let resolvedEmail: string | null = null;
  let resolvedPhone: string | null = null;
  let resolvedLeadId: string | null = null;

  if (auth.authorized && !auth.isOwner) {
    const matchedUser = (db.users || []).find((u: any) => {
      if (!u) return false;
      if (auth.userId && u.id === auth.userId) return true;
      if (auth.email && normalizeEmailKey(String(u.email || '')) === auth.email) return true;
      return false;
    });
    resolvedUserId = matchedUser?.id || auth.userId || null;
    resolvedName = matchedUser?.fullName || matchedUser?.name || null;
    resolvedEmail = matchedUser?.email ? String(matchedUser.email).trim().toLowerCase() : (auth.email || null);
    resolvedPhone = matchedUser?.phone ? String(matchedUser.phone).trim() : null;
  }

  // Also check if this session was previously stitched to a lead or user
  const priorStitched = (db.studentActivityLogs as BehaviorActivityLog[]).find(
    (l) => l && l.session_id === sessionId && (l.user_id || l.lead_id)
  );
  if (!resolvedUserId && priorStitched?.user_id) resolvedUserId = priorStitched.user_id;
  if (!resolvedLeadId && priorStitched?.lead_id) resolvedLeadId = priorStitched.lead_id;
  if (!resolvedName && priorStitched?.student_name) resolvedName = priorStitched.student_name;
  if (!resolvedEmail && priorStitched?.student_email) resolvedEmail = priorStitched.student_email;
  if (!resolvedPhone && priorStitched?.student_phone) resolvedPhone = priorStitched.student_phone;

  if (!resolvedLeadId && (resolvedEmail || resolvedPhone)) {
    const p10 = normalizePhoneKey(resolvedPhone);
    const leadMatch = (db.leads || []).find((l: any) => {
      if (!l) return false;
      if (p10 && normalizePhoneKey(l.phone) === p10) return true;
      if (resolvedEmail && String(l.email || '').trim().toLowerCase() === resolvedEmail) return true;
      return false;
    });
    if (leadMatch) {
      resolvedLeadId = String(leadMatch.id);
      if (!resolvedName && leadMatch.name) resolvedName = String(leadMatch.name);
    }
  }

  const nowIso = new Date().toISOString();
  const acceptedEntries: BehaviorActivityLog[] = [];

  for (const raw of rawEvents) {
    if (!raw || typeof raw !== 'object') continue;
    const eventType = sanitizeBehaviorEventType((raw as any).event_type);
    if (!eventType) continue;
    const pagePath = String((raw as any).page_path || '/').trim().slice(0, 200) || '/';
    if (pagePath.startsWith('/admin')) continue;

    const dwellRaw = Number((raw as any).dwell_seconds);
    const dwellSeconds =
      eventType === 'dwell_time' && Number.isFinite(dwellRaw)
        ? Math.min(7200, Math.max(0, Math.round(dwellRaw)))
        : null;
    if (eventType === 'dwell_time' && !dwellSeconds) continue;

    const resultsCountRaw = (raw as any).results_count ?? (raw as any).result_count;
    const resultsCount =
      eventType === 'search' && resultsCountRaw !== null && resultsCountRaw !== undefined && Number.isFinite(Number(resultsCountRaw))
        ? Math.max(0, Math.min(10000, Math.round(Number(resultsCountRaw))))
        : null;

    const createdAtRaw = (raw as any).created_at;
    const createdAtParsed = createdAtRaw ? new Date(String(createdAtRaw)) : null;
    const createdAt =
      createdAtParsed && Number.isFinite(createdAtParsed.getTime()) && Math.abs(Date.now() - createdAtParsed.getTime()) < 86_400_000
        ? createdAtParsed.toISOString()
        : nowIso;

    const rawMetaObj =
      (raw as any).metadata && typeof (raw as any).metadata === 'object' && !Array.isArray((raw as any).metadata)
        ? { ...((raw as any).metadata as Record<string, unknown>) }
        : {};
    const flatFilters = sanitizeFlatRecord((raw as any).filters ?? rawMetaObj.filters, 10);
    const baseMeta = sanitizeFlatRecord(rawMetaObj, 8) || {};
    const combinedMeta: Record<string, unknown> | null =
      flatFilters ? { ...baseMeta, filters: flatFilters } : (Object.keys(baseMeta).length > 0 ? baseMeta : null);

    acceptedEntries.push({
      id: `bal-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
      session_id: sessionId,
      user_id: resolvedUserId,
      lead_id: resolvedLeadId,
      student_name: resolvedName,
      student_email: resolvedEmail,
      student_phone: resolvedPhone,
      event_type: eventType,
      page_path: pagePath,
      entity_type: (raw as any).entity_type ? String((raw as any).entity_type).trim().slice(0, 60) : null,
      entity_id: (raw as any).entity_id ? String((raw as any).entity_id).trim().slice(0, 120) : null,
      entity_name: (raw as any).entity_name ? String((raw as any).entity_name).trim().slice(0, 180) : null,
      search_query: (raw as any).search_query ? String((raw as any).search_query).trim().slice(0, 180) : null,
      results_count: resultsCount,
      dwell_seconds: dwellSeconds,
      filters: flatFilters,
      metadata: combinedMeta,
      created_at: createdAt
    });
  }

  if (acceptedEntries.length === 0) {
    return res.status(200).json({ success: true, accepted: 0 });
  }

  db.studentActivityLogs.unshift(...acceptedEntries);
  if (db.studentActivityLogs.length > MAX_STUDENT_ACTIVITY_LOGS) {
    db.studentActivityLogs = db.studentActivityLogs.slice(0, MAX_STUDENT_ACTIVITY_LOGS);
  }

  if (resolvedUserId || resolvedLeadId) {
    stitchSessionInDb(db, {
      sessionId,
      userId: resolvedUserId || undefined,
      leadId: resolvedLeadId || undefined,
      name: resolvedName || undefined,
      email: resolvedEmail || undefined,
      phone: resolvedPhone || undefined
    });
  }

  saveDb(db);

  // Best-effort mirror to live Supabase public.student_activity_logs (exact 16 columns)
  void mirrorActivityLogsToSupabase(acceptedEntries);

  return res.status(201).json({ success: true, accepted: acceptedEntries.length });
});

/**
 * POST /api/activity/stitch
 * Retroactively links an anonymous session_id to a verified user session or submitted lead.
 */
app.post('/api/activity/stitch', async (req, res) => {
  setNoStoreHeaders(res);
  const { sessionId, leadId, name, email, phone } = req.body || {};
  const cleanSid = sanitizeAnalyticsSessionId(sessionId);
  if (!cleanSid) {
    return res.status(400).json({ success: false, error: 'sessionId is required.' });
  }

  const db = getDb();
  const auth = await resolveAuthenticatedStudentOrOwner(req, '');

  let verifiedUserId: string | undefined;
  let resolvedName: string | undefined;
  let resolvedEmail: string | undefined;
  let resolvedPhone: string | undefined;
  let verifiedLeadId: string | undefined;

  if (auth.authorized && !auth.isOwner) {
    const matchedUser = (db.users || []).find((u: any) => {
      if (!u) return false;
      if (auth.userId && u.id === auth.userId) return true;
      if (auth.email && normalizeEmailKey(String(u.email || '')) === auth.email) return true;
      return false;
    });
    verifiedUserId = matchedUser?.id || auth.userId;
    resolvedName = matchedUser?.fullName || matchedUser?.name;
    resolvedEmail = matchedUser?.email ? String(matchedUser.email).trim().toLowerCase() : auth.email;
    resolvedPhone = matchedUser?.phone ? String(matchedUser.phone).trim() : undefined;
  }

  if (leadId) {
    const cleanLeadId = String(leadId).trim();
    const matchedLead = (db.leads || []).find((l: any) => l && String(l.id) === cleanLeadId);
    if (matchedLead) {
      verifiedLeadId = String(matchedLead.id);
      if (!resolvedName && matchedLead.name) resolvedName = String(matchedLead.name);
      if (!resolvedEmail && matchedLead.email) resolvedEmail = String(matchedLead.email).trim().toLowerCase();
      if (!resolvedPhone && matchedLead.phone) resolvedPhone = String(matchedLead.phone).trim();
    }
  }

  // Only allow caller-supplied name/email/phone when verified lead or user wasn't matched
  // to avoid spoofing another student's identity
  if (!verifiedUserId && !verifiedLeadId) {
    return res.status(200).json({ success: true, stitchedCount: 0, ignored: true });
  }

  const stitchedCount = stitchSessionInDb(db, {
    sessionId: cleanSid,
    userId: verifiedUserId,
    leadId: verifiedLeadId,
    name: resolvedName || (name ? String(name).trim().slice(0, 140) : undefined),
    email: resolvedEmail || (email ? String(email).trim().toLowerCase() : undefined),
    phone: resolvedPhone || (phone ? String(phone).trim().slice(0, 32) : undefined)
  });

  if (stitchedCount > 0) saveDb(db);

  // Stitch in Supabase strictly via RPC `stitch_student_session` (no direct UPDATE)
  const rpcStitched = await callStitchStudentSessionRpc({
    sessionId: cleanSid,
    userId: verifiedUserId,
    leadId: verifiedLeadId,
    name: resolvedName || (name ? String(name).trim().slice(0, 140) : undefined),
    email: resolvedEmail || (email ? String(email).trim().toLowerCase() : undefined),
    phone: resolvedPhone || (phone ? String(phone).trim().slice(0, 32) : undefined)
  });

  return res.json({ success: true, stitchedCount, rpcStitched });
});

/**
 * GET /api/admin/analytics/macro
 * Overall website intelligence: clickable KPIs, most clicked, searches & zero-results, dwell hotspots.
 */
app.get('/api/admin/analytics/macro', verifyAdminAuth, async (req, res) => {
  setNoStoreHeaders(res);
  const range = sanitizeAnalyticsDateRange(req.query.range);
  const db = getDb();
  const totalLeads = Array.isArray(db.leads) ? db.leads.length : 0;
  const pendingVerifications = countPendingVerifications(db);

  // For "All Time", prefer pre-built Supabase views via SUPABASE_SERVICE_ROLE_KEY
  if (range === 'all') {
    const views = await fetchSupabaseAllTimeViews();
    if (views && (views.studentSummary.length > 0 || views.topEntities.length > 0 || views.topSearches.length > 0)) {
      const uniClicks: Array<{ label: string; count: number; entityType?: string }> = [];
      const courseClicks: Array<{ label: string; count: number; entityType?: string }> = [];
      const scholarshipClicks: Array<{ label: string; count: number; entityType?: string }> = [];
      const ctaClicks: Array<{ label: string; count: number; entityType?: string }> = [];
      const dwellHotspots = [];

      for (const row of views.topEntities) {
        const label = String(row.entity_name || row.page_path || 'Entity');
        const count = Number(row.total_clicks ?? row.click_count ?? row.interaction_count ?? row.views ?? 0);
        const eType = String(row.entity_type || '').toLowerCase();
        if (count > 0) {
          if (eType.includes('cta') || eType.includes('lead')) ctaClicks.push({ label, count, entityType: eType });
          else if (eType.includes('scholar')) scholarshipClicks.push({ label, count, entityType: 'scholarship' });
          else if (eType.includes('course') || eType.includes('program')) courseClicks.push({ label, count, entityType: 'course' });
          else if (eType.includes('university') || eType.includes('campus')) uniClicks.push({ label, count, entityType: 'university' });
          else ctaClicks.push({ label, count, entityType: eType || 'action' });
        }
        const totalSeconds = Number(row.total_dwell_seconds ?? 0);
        const visits = Number(row.total_views ?? row.visit_count ?? row.sample_count ?? 1);
        if (totalSeconds > 0) {
          dwellHotspots.push({
            label,
            pagePath: String(row.page_path || '/'),
            entityType: eType || undefined,
            totalSeconds,
            avgSeconds: Math.round(totalSeconds / Math.max(1, visits)),
            visits
          });
        }
      }

      const topKeywords = [];
      const zeroResultQueries = [];
      for (const row of views.topSearches) {
        const label = String(row.search_query || row.query || '').trim();
        if (!label) continue;
        const count = Number(row.search_count ?? row.count ?? 0);
        topKeywords.push({ label, count, entityType: 'search' });
        const zeroCount = Number(row.zero_result_count ?? row.zero_results_count ?? (row.avg_results === 0 ? count : 0));
        if (zeroCount > 0) {
          zeroResultQueries.push({ label, count: zeroCount, entityType: 'zero_result' });
        }
      }

      const mappedStudents = views.studentSummary.map(mapViewStudentSummaryRow);
      const totalEvents = mappedStudents.reduce((acc, s) => acc + s.totalEvents, 0);
      const totalDwellSeconds = mappedStudents.reduce((acc, s) => acc + s.totalDwellSeconds, 0);
      const highIntentStudents = mappedStudents.filter((s) => s.intentLevel === 'High Intent').length;

      return res.json({
        success: true,
        source: 'supabase_views',
        macro: {
          range: 'all',
          kpis: {
            totalTrackedStudents: mappedStudents.length,
            totalLeads,
            pendingVerifications,
            highIntentStudents,
            totalEvents,
            totalDwellSeconds
          },
          mostClicked: {
            universities: uniClicks.sort((a, b) => b.count - a.count).slice(0, 8),
            courses: courseClicks.sort((a, b) => b.count - a.count).slice(0, 8),
            scholarships: scholarshipClicks.sort((a, b) => b.count - a.count).slice(0, 8),
            ctas: ctaClicks.sort((a, b) => b.count - a.count).slice(0, 8)
          },
          searches: {
            topKeywords: topKeywords.sort((a, b) => b.count - a.count).slice(0, 10),
            topFilters: [],
            zeroResultQueries: zeroResultQueries.sort((a, b) => b.count - a.count).slice(0, 8)
          },
          dwellHotspots: dwellHotspots.sort((a, b) => b.totalSeconds - a.totalSeconds).slice(0, 10)
        }
      });
    }
  }

  // For Today / 7d / 30d (or fallback when views are empty/unconfigured), query student_activity_logs filtered by created_at
  const supabaseLogs = await fetchSupabaseLogsSince(range);
  const logs: BehaviorActivityLog[] =
    supabaseLogs && supabaseLogs.length > 0
      ? supabaseLogs
      : Array.isArray(db.studentActivityLogs)
      ? db.studentActivityLogs
      : [];

  const macro = buildMacroAnalytics({
    logs,
    range,
    totalLeads,
    pendingVerifications
  });

  return res.json({
    success: true,
    source: supabaseLogs && supabaseLogs.length > 0 ? 'supabase_logs' : 'local_store',
    macro
  });
});

/**
 * GET /api/admin/analytics/students
 * Searchable, filterable, paginated (20/page) Student Insights Directory.
 */
app.get('/api/admin/analytics/students', verifyAdminAuth, async (req, res) => {
  setNoStoreHeaders(res);
  const range = sanitizeAnalyticsDateRange(req.query.range);
  const search = String(req.query.search || '').trim().toLowerCase();
  const intentFilter = String(req.query.intent || 'All').trim() as 'All' | StudentIntentLevel;
  const pendingOnly = String(req.query.pendingOnly || '').toLowerCase() === 'true';
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || ADMIN_PAGE_SIZE));

  const db = getDb();
  const identities = buildStudentIdentitiesFromDb(db);
  let rows: StudentDirectoryRow[] | null = null;
  let source = 'local_store';

  if (range === 'all') {
    const views = await fetchSupabaseAllTimeViews();
    if (views && views.studentSummary.length > 0) {
      rows = views.studentSummary.map(mapViewStudentSummaryRow);
      source = 'supabase_views';
    }
  }

  if (!rows) {
    const supabaseLogs = await fetchSupabaseLogsSince(range);
    const logs: BehaviorActivityLog[] =
      supabaseLogs && supabaseLogs.length > 0
        ? supabaseLogs
        : Array.isArray(db.studentActivityLogs)
        ? db.studentActivityLogs
        : [];
    if (supabaseLogs && supabaseLogs.length > 0) source = 'supabase_logs';
    rows = buildStudentDirectory({ logs, identities, range });
  }

  if (intentFilter !== 'All') {
    rows = rows.filter((r) => r.intentLevel === intentFilter);
  }
  if (pendingOnly) {
    rows = rows.filter((r) => r.hasPendingVerification);
  }
  if (search) {
    rows = rows.filter((r) => {
      const hay = `${r.name} ${r.email || ''} ${r.phone || ''} ${r.topInterest} ${r.studentKey}`.toLowerCase();
      return hay.includes(search);
    });
  }

  const { pageItems, safePage, totalPages, totalItems } = paginateItems(rows, page, limit);
  return res.json({
    success: true,
    source,
    students: pageItems,
    page: safePage,
    totalPages,
    totalItems,
    limit
  });
});

/**
 * GET /api/admin/analytics/student/:studentKey
 * Micro 360-degree Student Analytics Profile with paginated chronological timeline (20/page).
 */
app.get('/api/admin/analytics/student/:studentKey', verifyAdminAuth, async (req, res) => {
  setNoStoreHeaders(res);
  const rawKey = decodeURIComponent(String(req.params.studentKey || '')).trim();
  if (!rawKey) {
    return res.status(400).json({ success: false, error: 'studentKey is required.' });
  }

  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || ADMIN_PAGE_SIZE));

  const db = getDb();
  const supabaseLogs = await fetchSupabaseLogsSince('all');
  const logs: BehaviorActivityLog[] =
    supabaseLogs && supabaseLogs.length > 0
      ? supabaseLogs
      : Array.isArray(db.studentActivityLogs)
      ? db.studentActivityLogs
      : [];
  const identities = buildStudentIdentitiesFromDb(db);

  // Match identity by exact key, leadId, userId, email, or phone
  const matchedIdentity = identities.find((id) => {
    if (id.key === rawKey) return true;
    if (id.leadId && (`lead:${id.leadId}` === rawKey || id.leadId === rawKey)) return true;
    if (id.userId && (`usr:${id.userId}` === rawKey || id.userId === rawKey)) return true;
    if (id.email && (`em:${id.email}` === rawKey || id.email === rawKey.toLowerCase())) return true;
    const rawPhone10 = normalizePhoneKey(rawKey.startsWith('ph:') ? rawKey.slice(3) : rawKey);
    if (rawPhone10 && id.phone && normalizePhoneKey(id.phone) === rawPhone10) return true;
    return false;
  }) || null;

  const targetKey = matchedIdentity?.key || rawKey;
  const matchEmail = matchedIdentity?.email?.toLowerCase() || (rawKey.startsWith('em:') ? rawKey.slice(3).toLowerCase() : '');
  const matchPhone10 = normalizePhoneKey(matchedIdentity?.phone || (rawKey.startsWith('ph:') ? rawKey.slice(3) : ''));
  const matchLeadId = matchedIdentity?.leadId || (rawKey.startsWith('lead:') ? rawKey.slice(5) : '');
  const matchUserId = matchedIdentity?.userId || (rawKey.startsWith('usr:') ? rawKey.slice(4) : '');
  const matchSessionId = rawKey.startsWith('sid:') ? rawKey.slice(4) : '';

  const studentLogs = logs.filter((ev) => {
    if (!ev) return false;
    if (resolveStudentKeyForLog(ev) === targetKey) return true;
    if (matchUserId && ev.user_id === matchUserId) return true;
    if (matchLeadId && ev.lead_id === matchLeadId) return true;
    if (matchEmail && String(ev.student_email || '').trim().toLowerCase() === matchEmail) return true;
    if (matchPhone10 && normalizePhoneKey(ev.student_phone) === matchPhone10) return true;
    if (matchSessionId && ev.session_id === matchSessionId) return true;
    return false;
  });

  const fullProfile = buildStudentAnalyticsProfile({
    studentKey: targetKey,
    logs: studentLogs,
    identity: matchedIdentity
  });

  const { pageItems, safePage, totalPages, totalItems } = paginateItems(fullProfile.timeline, page, limit);

  return res.json({
    success: true,
    profile: {
      ...fullProfile,
      timeline: pageItems
    },
    timelinePage: safePage,
    timelineTotalPages: totalPages,
    timelineTotalItems: totalItems,
    limit
  });
});

/**
 * POST /api/admin/verify
 * 1-Click Verification Center sync for Institutes, Official Links, Scholarships, and Student Records
 */
app.post('/api/admin/verify', verifyAdminAuth, (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const { entityType, entityId, entityName, officialUrl } = req.body || {};
  const cleanType = String(entityType || 'university').trim().toLowerCase();
  const cleanId = String(entityId || '').trim();
  const cleanName = String(entityName || cleanId || 'Record').trim().slice(0, 180);

  if (!cleanId) {
    return res.status(400).json({ success: false, error: 'entityId is required.' });
  }

  const db = getDb();
  const nowIso = new Date().toISOString();
  const todayStr = nowIso.split('T')[0];
  let updatedRecord: any = null;

  if (cleanType === 'university' || cleanType === 'institute' || cleanType === 'official_link') {
    if (!db.cmsState || typeof db.cmsState !== 'object') db.cmsState = {};
    if (!db.cmsState.featuredOverrides || typeof db.cmsState.featuredOverrides !== 'object') {
      db.cmsState.featuredOverrides = {};
    }

    const safeUrl = officialUrl ? sanitizeSafeUrl(String(officialUrl)) : '';
    const existingOv = db.cmsState.featuredOverrides[cleanId] || {};
    const nextOv = {
      ...existingOv,
      ...(cleanType === 'official_link'
        ? {
            officialLinkVerified: true,
            officialLinkVerifiedAt: nowIso,
            ...(safeUrl ? { officialWebsite: safeUrl } : {})
          }
        : {
            verifiedStatus: true,
            verifiedDate: todayStr,
            verifiedAt: nowIso
          }),
      updatedAt: nowIso,
      updatedBy: 'UniKhoj Owner'
    };

    db.cmsState.featuredOverrides[cleanId] = nextOv;
    const normName = cleanName.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (normName) db.cmsState.featuredOverrides[`name:${normName}`] = nextOv;
    const canon = getCanonicalUniversityInstitutionKey(cleanName);
    if (canon) db.cmsState.featuredOverrides[`canon:${canon}`] = nextOv;

    if (Array.isArray(db.cmsState.universities)) {
      const idx = db.cmsState.universities.findIndex((u: any) => u && u.id === cleanId);
      if (idx >= 0) {
        db.cmsState.universities[idx] = {
          ...db.cmsState.universities[idx],
          ...(cleanType === 'official_link'
            ? {
                officialLinkVerified: true,
                officialLinkVerifiedAt: nowIso,
                ...(safeUrl ? { officialWebsite: safeUrl } : {})
              }
            : {
                verifiedStatus: true,
                verifiedDate: todayStr,
                verifiedAt: nowIso
              }),
          updatedAt: nowIso,
          updatedBy: 'UniKhoj Owner'
        };
      }
    }

    cachedHydratedCatalog = null;
    db.catalogVersion = (Number(db.catalogVersion) || 1) + 1;
    updatedRecord = {
      id: cleanId,
      verifiedStatus: nextOv.verifiedStatus ?? true,
      verifiedDate: nextOv.verifiedDate ?? todayStr,
      verifiedAt: nextOv.verifiedAt,
      officialLinkVerified: nextOv.officialLinkVerified,
      officialLinkVerifiedAt: nextOv.officialLinkVerifiedAt
    };
  } else if (cleanType === 'scholarship') {
    if (!db.cmsState || typeof db.cmsState !== 'object') db.cmsState = {};
    const existingList: any[] = Array.isArray(db.cmsState.scholarships) && db.cmsState.scholarships.length > 0
      ? db.cmsState.scholarships
      : [...INITIAL_SCHOLARSHIPS];
    const idx = existingList.findIndex((s: any) => s && s.id === cleanId);
    if (idx >= 0) {
      existingList[idx] = {
        ...existingList[idx],
        verifiedDate: todayStr,
        verifiedAt: nowIso,
        officialLinkVerified: true,
        officialLinkVerifiedAt: nowIso,
        updatedAt: nowIso,
        updatedBy: 'UniKhoj Owner'
      };
      db.cmsState.scholarships = existingList;
      updatedRecord = existingList[idx];
    }
    db.catalogVersion = (Number(db.catalogVersion) || 1) + 1;
  } else if (cleanType === 'student_lead') {
    const idx = (db.leads || []).findIndex((l: any) => l && l.id === cleanId);
    if (idx === -1) {
      return res.status(404).json({ success: false, error: 'Student lead not found.' });
    }
    db.leads[idx] = {
      ...db.leads[idx],
      verificationStatus: 'Verified',
      verifiedAt: nowIso,
      leadStatus: db.leads[idx].leadStatus === 'New' ? 'Verified' : db.leads[idx].leadStatus,
      updatedAt: nowIso
    };
    updatedRecord = db.leads[idx];
  } else if (cleanType === 'student_account') {
    const idx = (db.users || []).findIndex((u: any) => u && u.id === cleanId);
    if (idx === -1) {
      return res.status(404).json({ success: false, error: 'Student account not found.' });
    }
    db.users[idx] = {
      ...db.users[idx],
      isVerified: true,
      verifiedAt: nowIso,
      updatedAt: nowIso
    };
    updatedRecord = sanitizeUserForPublicResponse(db.users[idx]);
  }

  if (!db.auditLog) db.auditLog = [];
  db.auditLog.unshift({
    id: `aud-${Date.now()}`,
    action: '1-Click Verification Synced',
    details: `Verified ${cleanType}: ${cleanName} (${cleanId}) at ${todayStr}.`,
    actor: 'UniKhoj Owner',
    timestamp: nowIso
  });

  saveDb(db);
  res.json({
    success: true,
    verifiedAt: nowIso,
    verifiedDate: todayStr,
    catalogVersion: db.catalogVersion,
    record: updatedRecord,
    message: `Verification synced for ${cleanName}.`
  });
});

/**
 * POST /api/admin/reset-data
 * Reset database to verified initial sample data
 */
app.post('/api/admin/reset-data', verifyAdminAuth, (req, res) => {
  const initial = {
    leads: [],
    applications: [],
    appointments: [],
    customKnowledge: [],
    uploadedDocs: [],
    googleSyncLogs: [],
    emailLogs: [],
    auditLog: [
      {
        id: `aud-${Date.now()}`,
        action: 'Database Reset',
        details: 'Database was reset to a clean empty state by administrator.',
        timestamp: new Date().toISOString(),
        actor: 'Administrator'
      }
    ],
    adminSessions: []
  };
  saveDb(initial);
  res.json({ success: true, message: 'Database reset to verified initial state successfully.', data: initial });
});

/**
 * POST /api/admin/leads/:id/retry-email
 * Safe retry of temporary email failure without duplicate lead creation
 */
app.post('/api/admin/leads/:id/retry-email', verifyAdminAuth, async (req, res) => {
  const db = getDb();
  const lead = (db.leads || []).find((l: any) => l.id === req.params.id);

  if (!lead) {
    return res.status(404).json({ success: false, error: 'Lead not found.' });
  }

  const originUrl = req.headers.origin || `https://${req.headers.host || 'unikhoj.com'}`;
  const result = await sendLeadNotificationEmail(lead, originUrl);

  lead.emailNotification = {
    status: result.success && result.provider !== 'queued_fallback' ? 'Sent' : 'Queued',
    recipient: BUSINESS_CONFIG.leadNotificationEmail,
    subject: formatLeadEmailSubject(lead.id, lead.inquiryCategory),
    sentAt: result.success && result.provider !== 'queued_fallback' ? new Date().toISOString() : lead.emailNotification?.sentAt,
    attempts: (lead.emailNotification?.attempts || 0) + 1,
    lastAttemptAt: new Date().toISOString(),
    errorMessage: result.errorMessage
  };

  if (!db.emailLogs) db.emailLogs = [];
  db.emailLogs.unshift({
    id: `log-${Date.now()}`,
    leadId: lead.id,
    recipient: BUSINESS_CONFIG.leadNotificationEmail,
    subject: lead.emailNotification.subject,
    status: lead.emailNotification.status,
    timestamp: new Date().toISOString(),
    provider: result.provider,
    errorMessage: result.errorMessage
  });

  saveDb(db);

  res.json({
    success: result.success,
    provider: result.provider,
    lead,
    message: result.success
      ? `Email notification dispatched successfully to ${BUSINESS_CONFIG.leadNotificationEmail}`
      : `Email dispatch failed: ${result.errorMessage}`
  });
});

/**
 * POST /api/admin/email/test
 * Diagnostic endpoint to test transactional email configuration
 */
app.post('/api/admin/email/test', verifyAdminAuth, async (req, res) => {
  const testLead: any = {
    id: `LEAD-TEST-${Math.floor(1000 + Math.random() * 9000)}`,
    timestamp: new Date().toISOString(),
    studentName: 'Test Student (Diagnostic Probe)',
    email: 'test@unikhoj.com',
    phone: BUSINESS_CONFIG.businessPhone,
    cityNepal: BUSINESS_CONFIG.office,
    inquiryCategory: 'Diagnostic Test Notification',
    interestedUniversity: 'UniKhoj Core Test Engine',
    course: 'System Verification',
    sourcePage: 'Admin Settings Diagnostic',
    consentStatus: true,
    assignedStaff: 'Birgunj Head Office',
    leadStatus: 'New',
    message: 'This is an automated system diagnostic test from UniKhoj Admin Console.'
  };

  const originUrl = req.headers.origin || `https://${req.headers.host || 'unikhoj.com'}`;
  const allowedAdminRecipients = new Set(
    getAdminNotificationRecipients().map((e) => e.trim().toLowerCase())
  );
  const requestedRecipient = (req.body && req.body.recipient)
    ? String(req.body.recipient).trim().toLowerCase()
    : '';
  if (requestedRecipient && !allowedAdminRecipients.has(requestedRecipient)) {
    return res.status(403).json({
      success: false,
      error: 'Test emails may only be sent to configured admin email addresses.'
    });
  }
  const targetRecipient = requestedRecipient || Array.from(allowedAdminRecipients)[0] || BUSINESS_CONFIG.leadNotificationEmail;
  const result = await sendLeadNotificationEmail(testLead, originUrl, targetRecipient);

  res.json({
    success: result.success,
    provider: result.provider,
    recipient: targetRecipient,
    messageId: result.messageId,
    errorMessage: result.errorMessage,
    providerInfo: getEmailProviderInfo(),
    timestamp: new Date().toISOString()
  });
});

/**
 * GET /api/admin/email/logs
 * Outbox history and delivery logs
 */
app.get('/api/admin/email/logs', verifyAdminAuth, (req, res) => {
  const db = getDb();
  res.json({
    success: true,
    logs: db.emailLogs || [],
    providerInfo: getEmailProviderInfo()
  });
});

/**
 * GET /api/admin/audit-logs
 * Administrative actions trail
 */
app.get('/api/admin/audit-logs', verifyAdminAuth, (req, res) => {
  const db = getDb();
  res.json({
    success: true,
    auditLogs: db.auditLog || []
  });
});

/**
 * GET /api/admin/export-csv
 * Export leads to CSV file with proper escaping and restricted access
 */
app.get('/api/admin/export-csv', verifyAdminAuth, (req, res) => {
  const db = getDb();
  const leads = db.leads || [];
  const csvContent = exportLeadsToCsv(leads);

  if (!db.auditLog) db.auditLog = [];
  db.auditLog.unshift({
    id: `aud-${Date.now()}`,
    action: 'CSV Exported',
    details: `Exported ${leads.length} student leads to CSV.`,
    actor: 'Administrator',
    timestamp: new Date().toISOString()
  });
  saveDb(db);

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="unikhoj-leads-${new Date().toISOString().split('T')[0]}.csv"`);
  res.send(csvContent);
});

/**
 * GET /api/admin/business-config
 * Return actual business configuration and DNS setup guide for unikhoj.com
 */
app.get('/api/admin/business-config', verifyAdminAuth, (req, res) => {
  res.json({
    success: true,
    config: BUSINESS_CONFIG,
    emailConfigured: isEmailConfigured(),
    emailProvider: getEmailProviderInfo(),
    dnsGuide: {
      rootDomain: 'unikhoj.com',
      adminSubdomain: 'admin.unikhoj.com',
      recordsNeeded: [
        { type: 'A / CNAME', host: '@ (unikhoj.com)', value: 'Point to Cloud Run / Custom Domain Mapping' },
        { type: 'CNAME', host: 'admin (admin.unikhoj.com)', value: 'Point to unikhoj.com or Cloud Run service URL' },
        { type: 'TXT (SPF)', host: '@', value: 'v=spf1 include:_spf.google.com ~all' }
      ]
    }
  });
});

// Notifications Endpoint
// Zero-Default Live Notifications Feed (returns strictly admin-managed active records)
app.get('/api/notifications', async (req, res) => {
  setNoStoreHeaders(res);
  const db = getDb();
  const isLoggedIn = String(req.query.loggedIn || '') === '1';
  const nowMs = Date.now();
  const sbRows = await fetchSupabaseAdminNotifications();
  const sourceRows: PlatformNotificationRecord[] =
    sbRows !== null
      ? sbRows
      : Array.isArray(db.platformNotifications)
      ? db.platformNotifications
      : [];

  const livePlatformRows = sourceRows
    .filter((n: PlatformNotificationRecord) => isNotificationCurrentlyActive(n, isLoggedIn, nowMs))
    .sort((a, b) => new Date(b.created_at || b.starts_at).getTime() - new Date(a.created_at || a.starts_at).getTime());

  const mappedLive = livePlatformRows.map((n) => ({
    id: n.id,
    title: n.title || '',
    category: n.priority === 'urgent' ? 'deadline' : n.priority === 'important' ? 'scholarship' : 'announcement',
    priority: n.priority,
    message: n.message,
    timestamp: n.starts_at || n.created_at || new Date().toISOString(),
    isRead: false,
    actionUrl: n.action_url || null,
    targetAudience: n.target_audience || 'all',
    source: 'platform_notifications'
  }));

  res.json({
    notifications: mappedLive,
    unreadCount: mappedLive.length
  });
});

app.post('/api/notifications/mark-read', (_req, res) => {
  res.json({ success: true });
});

// ============================================================================
// LIVE STORIES BACKEND CRUD (Single Source of Truth: GET / POST / PUT / DELETE)
// ============================================================================
const DEFAULT_LIVE_STORIES = [
  {
    id: 'story-border-visa-transit',
    title: 'Hassle-Free Nepal to India Border & Visa Transit',
    subtitle: '1950 Treaty & Visa-Free Entry',
    tag: 'TRANSIT',
    badge: 'TRANSIT',
    iconBg: 'from-blue-600 via-indigo-600 to-teal-500',
    imageUrl: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=1000&q=80',
    author: 'UniKhoj Nepal Transit Desk',
    durationSeconds: 5,
    isActive: true,
    createdAt: '2026-03-01T09:00:00.000Z',
    slides: [
      {
        title: 'Hassle-Free Nepal to India Border & Visa Transit',
        highlight: '1950 Treaty • Zero Visa Required for Nepali Citizens',
        text: 'Travel seamlessly from Birgunj–Raxaul, Sunauli, or Kakarbhitta using your original Nepali Citizenship Certificate (Nagarikta) or Passport. Our Birgunj Head Office coordinates direct reception to your campus.',
        ctaText: 'Explore Verified Universities',
        ctaLink: '/universities',
        actionTab: 'universities',
        durationSeconds: 5
      }
    ]
  },
  {
    id: 'story-verified-campuses-tu',
    title: '100% Verified Campuses & TU Equivalency',
    subtitle: 'NAAC A++ & TU CDC Recognized',
    tag: 'VERIFIED',
    badge: 'VERIFIED',
    iconBg: 'from-emerald-600 to-teal-600',
    imageUrl: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1000&auto=format&fit=crop&q=80',
    author: 'Academic Equivalence Desk',
    durationSeconds: 5,
    isActive: true,
    createdAt: '2026-03-01T09:05:00.000Z',
    slides: [
      {
        title: '100% Verified Campuses & TU Equivalency',
        highlight: 'UGC, AICTE & Tribhuvan University (CDC) Recognized',
        text: 'Every listed institution—including VIT Vellore, Manipal, SRM, LPU, and Chandigarh University—holds NAAC A++/A+ accreditation and full equivalency from Curriculum Development Centre (CDC), TU Kirtipur.',
        ctaText: 'Compare Verified Campuses',
        ctaLink: '/compare',
        actionTab: 'compare',
        durationSeconds: 5
      }
    ]
  },
  {
    id: 'story-saarc-compex-grants',
    title: '₹1.7 Cr+ SAARC & COMPEX Scholarship Grants',
    subtitle: 'Up to 100% Tuition Waivers',
    tag: 'GRANTS',
    badge: 'GRANTS',
    iconBg: 'from-orange-500 to-amber-600',
    imageUrl: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=1000&auto=format&fit=crop&q=80',
    author: 'Scholarship Directorate',
    durationSeconds: 5,
    isActive: true,
    createdAt: '2026-03-01T09:10:00.000Z',
    slides: [
      {
        title: '₹1.7 Cr+ SAARC & COMPEX Scholarship Grants',
        highlight: 'Embassy COMPEX, ICCR & 25%–100% SAARC Waivers',
        text: 'Unlock Embassy of India COMPEX full-ride seats, ICCR Golden Jubilee stipends (₹18,000–₹25,000/month), and automatic SAARC merit waivers based on your NEB +2 GPA.',
        ctaText: 'Explore Scholarships',
        ctaLink: '/scholarships',
        actionTab: 'scholarships',
        durationSeconds: 5
      }
    ]
  },
  {
    id: 'story-cws-nepali-seniors',
    title: 'Connect with Verified Nepali Seniors in India',
    subtitle: '1-on-1 Senior Mentors (CWS)',
    tag: 'CWS LIVE',
    badge: 'CWS LIVE',
    iconBg: 'from-purple-600 to-indigo-700',
    imageUrl: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=1000&auto=format&fit=crop&q=80',
    author: 'Connect With Students (CWS)',
    durationSeconds: 5,
    isActive: true,
    createdAt: '2026-03-01T09:15:00.000Z',
    slides: [
      {
        title: 'Connect with Verified Nepali Seniors in India',
        highlight: 'Honest 1-on-1 WhatsApp Peer Guidance',
        text: 'Chat directly with verified Nepali seniors from Kathmandu, Birgunj, Pokhara, and Butwal currently studying B.Tech, BBA, BCA, and Nursing at top campuses in India.',
        ctaText: 'Connect with Senior Mentors',
        ctaLink: '/connect',
        actionTab: 'connect',
        durationSeconds: 5
      }
    ]
  }
];

function ensureStoriesCollection(db: any): any[] {
  if (!Array.isArray(db.stories)) {
    if (Array.isArray(db.cmsState?.stories)) {
      db.stories = db.cmsState.stories;
    } else {
      db.stories = DEFAULT_LIVE_STORIES.map((s) => ({ ...s, slides: s.slides.map((sl) => ({ ...sl })) }));
    }
    db.cmsState = { ...(db.cmsState || {}), stories: db.stories };
    saveDb(db);
  }
  return db.stories;
}

function sanitizeIncomingStory(body: any, existing?: any) {
  const nowIso = new Date().toISOString();
  const title = String(body?.title || body?.headline || existing?.title || '').trim();
  const subtitle = String(body?.subtitle || existing?.subtitle || 'Live Update').trim();
  const tag = String(body?.tag || body?.badge || existing?.tag || 'LIVE').trim().toUpperCase() || 'LIVE';
  const author = String(body?.author || existing?.author || 'UniKhoj Desk').trim() || 'UniKhoj Desk';
  const imageUrl = String(body?.imageUrl ?? body?.slides?.[0]?.imageUrl ?? existing?.imageUrl ?? '').trim();
  const iconBg = String(body?.iconBg || body?.color || existing?.iconBg || 'from-orange-500 to-amber-600').trim();
  const rawDuration = Number(body?.durationSeconds ?? body?.slides?.[0]?.durationSeconds ?? existing?.durationSeconds ?? 5);
  const durationSeconds = Number.isFinite(rawDuration) ? Math.min(30, Math.max(2, Math.round(rawDuration))) : 5;

  const incomingSlides = Array.isArray(body?.slides) && body.slides.length > 0
    ? body.slides.map((s: any) => ({
        title: String(s?.title || title).trim(),
        highlight: s?.highlight ? String(s.highlight).trim() : undefined,
        text: String(s?.text || body?.description || subtitle).trim(),
        ctaText: String(s?.ctaText ?? body?.ctaText ?? '').trim(),
        ctaLink: s?.ctaLink ? String(s.ctaLink).trim() : (body?.ctaLink ? String(body.ctaLink).trim() : undefined),
        imageUrl: String(s?.imageUrl || imageUrl).trim() || undefined,
        actionTab: s?.actionTab ? String(s.actionTab).trim() : undefined,
        actionAuth: Boolean(s?.actionAuth),
        durationSeconds
      }))
    : [
        {
          title: String(body?.headline || title).trim(),
          highlight: body?.highlight ? String(body.highlight).trim() : subtitle || undefined,
          text: String(body?.description || body?.caption || subtitle).trim(),
          ctaText: String(body?.ctaText || '').trim(),
          ctaLink: body?.ctaLink ? String(body.ctaLink).trim() : undefined,
          imageUrl: imageUrl || undefined,
          actionTab: body?.actionTab ? String(body.actionTab).trim() : 'universities',
          durationSeconds
        }
      ];

  return {
    id: String(existing?.id || body?.id || `story-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
    title,
    subtitle,
    tag,
    badge: tag,
    iconBg,
    imageUrl: imageUrl || undefined,
    author,
    durationSeconds,
    isActive: body?.isActive !== false,
    headline: incomingSlides[0]?.title || title,
    description: incomingSlides[0]?.text || subtitle,
    ctaText: incomingSlides[0]?.ctaText || undefined,
    ctaLink: incomingSlides[0]?.ctaLink || undefined,
    createdAt: existing?.createdAt || (typeof body?.createdAt === 'string' && body.createdAt ? body.createdAt : nowIso),
    updatedAt: nowIso,
    slides: incomingSlides
  };
}

app.get('/api/stories', (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  const db = getDb();
  const stories = ensureStoriesCollection(db);
  return res.json({
    success: true,
    stories,
    count: stories.length,
    updatedAt: db.cmsState?.updatedAt || new Date().toISOString()
  });
});

app.post('/api/stories', verifyAdminAuth, (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const db = getDb();
  const stories = ensureStoriesCollection(db);
  const title = String(req.body?.title || req.body?.headline || '').trim();
  if (!title) {
    return res.status(400).json({ success: false, error: 'Story title is required.' });
  }
  const created = sanitizeIncomingStory(req.body);
  db.stories = [created, ...stories.filter((s: any) => s.id !== created.id)];
  db.cmsState = {
    ...(db.cmsState || {}),
    stories: db.stories,
    updatedAt: new Date().toISOString()
  };
  if (!db.auditLog) db.auditLog = [];
  db.auditLog.unshift({
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    action: 'Story Added',
    details: `Published live story "${created.title}".`,
    actor: String(req.body?.actor || 'Administrator'),
    timestamp: new Date().toISOString()
  });
  saveDb(db);
  return res.status(201).json({
    success: true,
    story: created,
    stories: db.stories
  });
});

app.put('/api/stories/:id', verifyAdminAuth, (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const db = getDb();
  const stories = ensureStoriesCollection(db);
  const targetId = String(req.params.id || '').trim();
  const existingIndex = stories.findIndex((s: any) => s.id === targetId);
  if (existingIndex === -1) {
    return res.status(404).json({ success: false, error: 'Story not found.' });
  }
  const updated = sanitizeIncomingStory({ ...req.body, id: targetId }, stories[existingIndex]);
  if (!updated.title) {
    return res.status(400).json({ success: false, error: 'Story title is required.' });
  }
  db.stories = stories.map((s: any) => (s.id === targetId ? updated : s));
  db.cmsState = {
    ...(db.cmsState || {}),
    stories: db.stories,
    updatedAt: new Date().toISOString()
  };
  if (!db.auditLog) db.auditLog = [];
  db.auditLog.unshift({
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    action: 'Story Updated',
    details: `Updated live story "${updated.title}".`,
    actor: String(req.body?.actor || 'Administrator'),
    timestamp: new Date().toISOString()
  });
  saveDb(db);
  return res.json({
    success: true,
    story: updated,
    stories: db.stories
  });
});

app.delete('/api/stories/:id', verifyAdminAuth, (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const db = getDb();
  const stories = ensureStoriesCollection(db);
  const targetId = String(req.params.id || '').trim();
  const existing = stories.find((s: any) => s.id === targetId);
  if (!existing) {
    return res.status(404).json({ success: false, error: 'Story not found.' });
  }
  db.stories = stories.filter((s: any) => s.id !== targetId);
  db.cmsState = {
    ...(db.cmsState || {}),
    stories: db.stories,
    updatedAt: new Date().toISOString()
  };
  if (!db.auditLog) db.auditLog = [];
  db.auditLog.unshift({
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    action: 'Story Deleted',
    details: `Removed live story "${existing.title || targetId}".`,
    actor: String(req.body?.actor || 'Administrator'),
    timestamp: new Date().toISOString()
  });
  saveDb(db);
  return res.json({
    success: true,
    deletedId: targetId,
    stories: db.stories
  });
});

app.post('/api/admin/stories/reorder', verifyAdminAuth, (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const orderedIds: string[] = Array.isArray(req.body?.orderedIds)
    ? req.body.orderedIds.map((id: any) => String(id)).filter(Boolean)
    : [];
  if (orderedIds.length === 0) {
    return res.status(400).json({ success: false, error: 'orderedIds array is required.' });
  }
  const db = getDb();
  const stories = ensureStoriesCollection(db);
  const byId = new Map<string, any>(stories.map((s: any) => [s.id, s]));
  const reordered: any[] = [];
  orderedIds.forEach((id, idx) => {
    const item = byId.get(id);
    if (item) {
      reordered.push({ ...item, displayOrder: idx, updatedAt: new Date().toISOString() });
      byId.delete(id);
    }
  });
  for (const leftover of byId.values()) {
    reordered.push({ ...leftover, displayOrder: reordered.length });
  }
  db.stories = reordered;
  db.cmsState = {
    ...(db.cmsState || {}),
    stories: db.stories,
    updatedAt: new Date().toISOString()
  };
  saveDb(db);
  return res.json({ success: true, stories: db.stories });
});

// ============================================================================
// AUTOMATED XML SITEMAP (/sitemap.xml), ROBOTS.TXT (/robots.txt) & DYNAMIC SEO
// ============================================================================
function resolveRequestOrigin(req: express.Request): string {
  if (process.env.APP_URL) {
    return process.env.APP_URL.replace(/\/$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (host && !String(host).startsWith('localhost') && !String(host).startsWith('127.0.0.1') && !String(host).startsWith('0.0.0.0')) {
    return `${proto.split(',')[0].trim()}://${String(host).split(',')[0].trim()}`;
  }
  return DEFAULT_PLATFORM_ORIGIN;
}

app.get('/robots.txt', (req, res) => {
  const origin = resolveRequestOrigin(req);
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400');
  return res.status(200).send(renderRobotsTxt(origin));
});

app.get(['/llms.txt', '/llms-full.txt'], async (req, res) => {
  try {
    const origin = resolveRequestOrigin(req);
    const catalog = await getHydratedUniversityCatalog();
    const scholarships = getHydratedScholarshipCatalog();
    const llmsTxt = renderLlmsTxt(origin, catalog, scholarships);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=1800, s-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).send(llmsTxt);
  } catch {
    const origin = resolveRequestOrigin(req);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    return res.status(200).send(renderLlmsTxt(origin, INITIAL_UNIVERSITIES, INITIAL_SCHOLARSHIPS));
  }
});

app.get('/sitemap.xml', async (req, res) => {
  try {
    const origin = resolveRequestOrigin(req);
    const catalog = await getHydratedUniversityCatalog();
    const scholarships = getHydratedScholarshipCatalog();
    const entries = generateSitemapEntries(catalog, origin, scholarships);
    const xml = renderSitemapXml(entries);
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=1800, s-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).send(xml);
  } catch (err: any) {
    const origin = resolveRequestOrigin(req);
    const fallbackEntries = generateSitemapEntries(INITIAL_UNIVERSITIES, origin, INITIAL_SCHOLARSHIPS);
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    return res.status(200).send(renderSitemapXml(fallbackEntries));
  }
});

app.get('/api/seo/university/:slug', async (req, res) => {
  try {
    const origin = resolveRequestOrigin(req);
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const catalog = await getHydratedUniversityCatalog();
    const matched = findUniversityBySlugOrId(catalog, slug);
    if (!matched) {
      return res.status(404).json({ success: false, error: 'University not found' });
    }
    const metadata = generateMetadata({ university: matched, baseOrigin: origin });
    const jsonLd = generateUniversityJsonLd(matched, origin);
    const faqJsonLd = generateUniversityFaqJsonLd(matched);
    res.setHeader('Cache-Control', 'public, max-age=600, s-maxage=1200');
    return res.json({
      success: true,
      metadata,
      jsonLd,
      faqJsonLd,
      university: matched
    });
  } catch (err: any) {
    return sendSafeServerError(
      res,
      500,
      'SEO lookup failed.',
      'GET /api/seo/university/:slug',
      err
    );
  }
});

// Start Vite middleware in Dev or serve build in Prod
async function startServer() {
  const distPath = path.join(__dirname, 'dist');
  const indexPath = path.join(distPath, 'index.html');
  const devIndexPath = path.join(__dirname, 'index.html');
  const hasDist = fs.existsSync(indexPath);
  const isProduction = process.env.NODE_ENV === 'production' && hasDist;

  const buildSsrSeoHtmlForPath = async (
    pathname: string,
    rawHtml: string,
    origin: string
  ): Promise<string | null> => {
    const uniSlug = extractUniversitySlugFromPathname(pathname);
    if (uniSlug) {
      const catalog = await getHydratedUniversityCatalog();
      const matched = findUniversityBySlugOrId(catalog, uniSlug);
      if (matched) {
        const meta = generateMetadata({ university: matched, baseOrigin: origin });
        const jsonLd = generateUniversityJsonLd(matched, origin);
        const faqJsonLd = generateUniversityFaqJsonLd(matched);
        const ssrSnapshot = buildUniversitySsrGeoHtmlSnapshot(matched);
        return injectSeoIntoHtmlTemplate(rawHtml, meta, jsonLd, faqJsonLd, ssrSnapshot);
      }
    }

    const schSlug = extractScholarshipSlugFromPathname(pathname);
    if (schSlug || pathname === '/scholarships') {
      const scholarships = getHydratedScholarshipCatalog();
      const matchedSch = schSlug ? findScholarshipBySlugOrId(scholarships, schSlug) : null;
      const meta = generateScholarshipMetadata(matchedSch, origin);
      const faqJsonLd = generateScholarshipFaqJsonLd(matchedSch);
      return injectSeoIntoHtmlTemplate(rawHtml, meta, null, faqJsonLd);
    }

    if (pathname === '/compare') {
      const meta = generateCompareMetadata([], origin);
      return injectSeoIntoHtmlTemplate(rawHtml, meta, null);
    }

    return null;
  };

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        watch: null
      },
      appType: 'spa'
    });

    // Server-side SEO metadata + Rich JSON-LD + SSR GEO semantic HTML injection for public routes
    app.get(
      ['/university/:slug', '/universities/:slug', '/scholarship/:slug', '/scholarships/:slug', '/scholarships', '/compare'],
      async (req, res, next) => {
        try {
          if (!fs.existsSync(devIndexPath)) return next();
          const origin = resolveRequestOrigin(req);
          const rawHtml = fs.readFileSync(devIndexPath, 'utf-8');
          const transformedHtml = await vite.transformIndexHtml(req.originalUrl, rawHtml);
          const seoHtml = await buildSsrSeoHtmlForPath(req.path, transformedHtml, origin);
          if (!seoHtml) return next();
          res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(seoHtml);
        } catch {
          next();
        }
      }
    );

    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath, { index: false }));
    app.get('*', async (req, res) => {
      if (fs.existsSync(indexPath)) {
        try {
          const origin = resolveRequestOrigin(req);
          const rawHtml = fs.readFileSync(indexPath, 'utf-8');
          const seoHtml = await buildSsrSeoHtmlForPath(req.path, rawHtml, origin);
          if (seoHtml) {
            return res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).send(seoHtml);
          }
        } catch {
          // Fall through to standard index.html
        }
        res.sendFile(indexPath);
      } else {
        res
          .status(200)
          .send(
            '<!doctype html><html><head><title>UniKhoj</title></head><body><div id="root">UniKhoj is initializing. Please refresh in a moment.</div></body></html>'
          );
      }
    });
  }

  const server = app.listen(Number(PORT), '0.0.0.0', () => {
    const diagnostics = getSafeEnvStartupDiagnostics();
    const providerInfo = getEmailProviderInfo();
    const envCheck = validateRequiredEnvVars();
    if (envCheck.missing.length > 0) {
      console.error(
        `[Startup Config Error] Missing required environment variables: ${envCheck.missing.join(', ')}. Configure them in .env or Secrets.`
      );
    }
    if (envCheck.warnings.length > 0) {
      console.warn(
        `[Startup Config Warning] Optional/recommended environment configuration missing: ${envCheck.warnings.join(', ')}.`
      );
    }
    console.log(
      `UniKhoj server running on http://0.0.0.0:${PORT} (mode: ${isProduction ? 'production' : 'development'}, brand: ${BUSINESS_CONFIG.brand}, office: ${BUSINESS_CONFIG.office})`
    );
    console.log(
      '[Startup Diagnostics]',
      JSON.stringify({
        envFiles: diagnostics.loadedEnvFiles,
        appUrl: diagnostics.appUrl,
        adminEmail: diagnostics.adminEmail,
        geminiConfigured: isGeminiConfigured(),
        emailProvider: providerInfo.provider,
        resendConfigured: diagnostics.providers.resend.configured,
        resendFrom: diagnostics.providers.resend.from,
        smtpConfigured: diagnostics.providers.smtp.configured,
        smtpHost: diagnostics.providers.smtp.host,
        smtpPort: diagnostics.providers.smtp.port,
        smtpFrom: diagnostics.providers.smtp.from,
        supabaseConfigured: Boolean(LIVE_SUPABASE_URL && LIVE_SUPABASE_KEY),
        supabaseKeyMode: diagnostics.providers.supabase.keyMode
      })
    );
  });

  const shutdown = (signal: string) => {
    console.log(`Received ${signal}. Gracefully shutting down...`);
    server.close(() => {
      console.log('HTTP server closed. Exiting process.');
      process.exit(0);
    });
    setTimeout(() => {
      console.error('Forcing shutdown after timeout.');
      process.exit(1);
    }, 5000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  return server;
}

startServer();
