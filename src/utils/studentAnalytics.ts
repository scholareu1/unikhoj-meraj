// Pure, decoupled Product Analytics & Student 360° Engagement Engine
// Safe for both Node/tsx server + unit tests and browser React modules

export type BehaviorEventType = 'page_view' | 'click' | 'search' | 'dwell_time' | 'lead_submit';
export type AnalyticsDateRange = 'today' | '7d' | '30d' | 'all';
export type StudentIntentLevel = 'High Intent' | 'Warm' | 'Exploring';

export interface BehaviorActivityLog {
  id: string;
  session_id: string;
  user_id?: string | null;
  lead_id?: string | null;
  student_name?: string | null;
  student_email?: string | null;
  student_phone?: string | null;
  event_type: BehaviorEventType;
  page_path: string;
  entity_type?: string | null;
  entity_id?: string | null;
  entity_name?: string | null;
  search_query?: string | null;
  results_count?: number | null;
  result_count?: number | null;
  dwell_seconds?: number | null;
  filters?: Record<string, string | number | boolean> | null;
  metadata?: Record<string, unknown> | null;
  created_at: string;
}

export interface StudentIdentityRef {
  key: string;
  userId?: string | null;
  leadId?: string | null;
  sessionId?: string | null;
  name: string;
  email?: string | null;
  phone?: string | null;
  source: 'lead' | 'student' | 'anonymous';
  hasPendingVerification?: boolean;
}

export interface RankedItem {
  label: string;
  count: number;
  entityType?: string;
}

export interface DwellHotspotItem {
  label: string;
  pagePath: string;
  entityType?: string;
  totalSeconds: number;
  avgSeconds: number;
  visits: number;
}

export interface MacroAnalyticsSummary {
  range: AnalyticsDateRange;
  kpis: {
    totalTrackedStudents: number;
    totalLeads: number;
    pendingVerifications: number;
    highIntentStudents: number;
    totalEvents: number;
    totalDwellSeconds: number;
  };
  mostClicked: {
    universities: RankedItem[];
    courses: RankedItem[];
    scholarships: RankedItem[];
    ctas: RankedItem[];
  };
  searches: {
    topKeywords: RankedItem[];
    topFilters: RankedItem[];
    zeroResultQueries: RankedItem[];
  };
  dwellHotspots: DwellHotspotItem[];
}

export interface StudentDirectoryRow {
  studentKey: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  source: 'lead' | 'student' | 'anonymous';
  leadId?: string | null;
  userId?: string | null;
  interestScore: number;
  intentLevel: StudentIntentLevel;
  totalEvents: number;
  totalClicks: number;
  totalSearches: number;
  totalDwellSeconds: number;
  topInterest: string;
  lastActiveAt: string | null;
  hasPendingVerification: boolean;
}

export interface StudentNeedSummary {
  preferredUniversities: string[];
  preferredCourses: string[];
  scholarshipInterest: boolean;
  coreIntent: string;
}

export interface StudentAnalyticsProfileData {
  studentKey: string;
  identity: {
    name: string;
    email?: string | null;
    phone?: string | null;
    source: 'lead' | 'student' | 'anonymous';
    leadId?: string | null;
    userId?: string | null;
    sessionCount: number;
    firstSeenAt: string | null;
    lastActiveAt: string | null;
  };
  interestScore: number;
  intentLevel: StudentIntentLevel;
  stats: {
    totalEvents: number;
    totalPageViews: number;
    totalClicks: number;
    totalSearches: number;
    totalDwellSeconds: number;
    repeatVisits: number;
  };
  needSummary: StudentNeedSummary;
  topClicked: RankedItem[];
  dwellBreakdown: DwellHotspotItem[];
  viewedPages: RankedItem[];
  searchQueries: RankedItem[];
  timeline: BehaviorActivityLog[];
}

export function normalizePhoneKey(raw?: string | null): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function buildStudentKeyFromIdentity(params: {
  leadId?: string | null;
  userId?: string | null;
  email?: string | null;
  phone?: string | null;
  sessionId?: string | null;
}): string {
  if (params.userId) return `usr:${params.userId}`;
  if (params.leadId) return `lead:${params.leadId}`;
  const phone10 = normalizePhoneKey(params.phone);
  if (phone10) return `ph:${phone10}`;
  const email = String(params.email || '').trim().toLowerCase();
  if (email) return `em:${email}`;
  if (params.sessionId) return `sid:${params.sessionId}`;
  return 'sid:unknown';
}

export function formatDwellDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(Number(seconds) || 0));
  if (safe < 60) return `${safe}s`;
  const mins = Math.floor(safe / 60);
  const remSec = safe % 60;
  if (mins < 60) return remSec > 0 ? `${mins}m ${remSec}s` : `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const remMin = mins % 60;
  return remMin > 0 ? `${hrs}h ${remMin}m` : `${hrs}h`;
}

export function filterLogsByDateRange(
  logs: BehaviorActivityLog[],
  range: AnalyticsDateRange,
  nowMs: number = Date.now()
): BehaviorActivityLog[] {
  if (range === 'all') return logs;
  let cutoffMs = 0;
  if (range === 'today') {
    const d = new Date(nowMs);
    d.setHours(0, 0, 0, 0);
    cutoffMs = d.getTime();
  } else if (range === '7d') {
    cutoffMs = nowMs - 7 * 24 * 60 * 60 * 1000;
  } else if (range === '30d') {
    cutoffMs = nowMs - 30 * 24 * 60 * 60 * 1000;
  }
  return logs.filter((ev) => {
    const ts = new Date(ev.created_at).getTime();
    return Number.isFinite(ts) && ts >= cutoffMs;
  });
}

function incrementMap(map: Map<string, { count: number; entityType?: string }>, label: string, entityType?: string) {
  const clean = label.trim();
  if (!clean) return;
  const existing = map.get(clean);
  if (existing) {
    existing.count += 1;
  } else {
    map.set(clean, { count: 1, entityType });
  }
}

function topFromMap(map: Map<string, { count: number; entityType?: string }>, limit = 8): RankedItem[] {
  return Array.from(map.entries())
    .map(([label, val]) => ({ label, count: val.count, entityType: val.entityType }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, limit);
}

export function calculateInterestScore(params: {
  clicks: number;
  pageViews: number;
  searches: number;
  dwellSeconds: number;
  repeatVisits: number;
  hasCtaClick?: boolean;
}): { score: number; intentLevel: StudentIntentLevel } {
  const clickPts = Math.min(30, params.clicks * 4);
  const dwellPts = Math.min(30, Math.round(params.dwellSeconds / 15));
  const searchPts = Math.min(18, params.searches * 6);
  const repeatPts = Math.min(14, params.repeatVisits * 5);
  const viewPts = Math.min(8, params.pageViews * 2);
  const ctaBonus = params.hasCtaClick ? 12 : 0;

  const raw = clickPts + dwellPts + searchPts + repeatPts + viewPts + ctaBonus;
  const score = Math.min(100, Math.max(0, Math.round(raw)));

  let intentLevel: StudentIntentLevel = 'Exploring';
  if (score >= 65) intentLevel = 'High Intent';
  else if (score >= 30) intentLevel = 'Warm';

  return { score, intentLevel };
}

function computeDwellHotspots(logs: BehaviorActivityLog[], limit = 10): DwellHotspotItem[] {
  const agg = new Map<
    string,
    { label: string; pagePath: string; entityType?: string; totalSeconds: number; visits: number }
  >();

  for (const ev of logs) {
    if (ev.event_type !== 'dwell_time') continue;
    const secs = Number(ev.dwell_seconds) || 0;
    if (secs <= 0) continue;
    const label = (ev.entity_name || ev.page_path || 'Page').trim();
    const key = `${label}__${ev.page_path || '/'}`;
    const existing = agg.get(key);
    if (existing) {
      existing.totalSeconds += secs;
      existing.visits += 1;
    } else {
      agg.set(key, {
        label,
        pagePath: ev.page_path || '/',
        entityType: ev.entity_type || undefined,
        totalSeconds: secs,
        visits: 1
      });
    }
  }

  return Array.from(agg.values())
    .map((item) => ({
      ...item,
      avgSeconds: Math.round(item.totalSeconds / Math.max(1, item.visits))
    }))
    .sort((a, b) => b.totalSeconds - a.totalSeconds)
    .slice(0, limit);
}

function isScholarshipRelated(text?: string | null): boolean {
  if (!text) return false;
  return /scholarship|compex|iccr|saarc|waiver|grant|financial|stipend/i.test(text);
}

function isCtaEntityType(entityType?: string | null, entityName?: string | null): boolean {
  const combined = `${entityType || ''} ${entityName || ''}`.toLowerCase();
  return /cta|apply|whatsapp|call|contact|counsel|advice|book|submit/.test(combined);
}

export function resolveStudentKeyForLog(ev: BehaviorActivityLog): string {
  return buildStudentKeyFromIdentity({
    userId: ev.user_id,
    leadId: ev.lead_id,
    email: ev.student_email,
    phone: ev.student_phone,
    sessionId: ev.session_id
  });
}

function buildScoreForLogs(logs: BehaviorActivityLog[]): {
  score: number;
  intentLevel: StudentIntentLevel;
  clicks: number;
  pageViews: number;
  searches: number;
  dwellSeconds: number;
  repeatVisits: number;
  hasCtaClick: boolean;
} {
  let clicks = 0;
  let pageViews = 0;
  let searches = 0;
  let dwellSeconds = 0;
  let hasCtaClick = false;
  const seenPages = new Map<string, number>();

  for (const ev of logs) {
    if (ev.event_type === 'click') {
      clicks += 1;
      if (isCtaEntityType(ev.entity_type, ev.entity_name)) hasCtaClick = true;
    } else if (ev.event_type === 'lead_submit') {
      clicks += 1;
      hasCtaClick = true;
    } else if (ev.event_type === 'page_view') {
      pageViews += 1;
      const pKey = ev.entity_name || ev.page_path || '/';
      seenPages.set(pKey, (seenPages.get(pKey) || 0) + 1);
    } else if (ev.event_type === 'search') {
      searches += 1;
    } else if (ev.event_type === 'dwell_time') {
      dwellSeconds += Math.min(7200, Math.max(0, Number(ev.dwell_seconds) || 0));
    }
  }

  let repeatVisits = 0;
  for (const count of seenPages.values()) {
    if (count > 1) repeatVisits += count - 1;
  }

  const { score, intentLevel } = calculateInterestScore({
    clicks,
    pageViews,
    searches,
    dwellSeconds,
    repeatVisits,
    hasCtaClick
  });

  return { score, intentLevel, clicks, pageViews, searches, dwellSeconds, repeatVisits, hasCtaClick };
}

export function buildMacroAnalytics(params: {
  logs: BehaviorActivityLog[];
  range: AnalyticsDateRange;
  totalLeads: number;
  pendingVerifications: number;
  nowMs?: number;
}): MacroAnalyticsSummary {
  const filtered = filterLogsByDateRange(params.logs, params.range, params.nowMs);

  const uniClicks = new Map<string, { count: number; entityType?: string }>();
  const courseClicks = new Map<string, { count: number; entityType?: string }>();
  const scholarshipClicks = new Map<string, { count: number; entityType?: string }>();
  const ctaClicks = new Map<string, { count: number; entityType?: string }>();
  const keywords = new Map<string, { count: number; entityType?: string }>();
  const filtersMap = new Map<string, { count: number; entityType?: string }>();
  const zeroResults = new Map<string, { count: number; entityType?: string }>();

  const logsByStudent = new Map<string, BehaviorActivityLog[]>();
  let totalDwellSeconds = 0;

  for (const ev of filtered) {
    const sKey = resolveStudentKeyForLog(ev);
    const bucket = logsByStudent.get(sKey);
    if (bucket) bucket.push(ev);
    else logsByStudent.set(sKey, [ev]);

    if (ev.event_type === 'click') {
      const eType = (ev.entity_type || '').toLowerCase();
      const label = ev.entity_name || ev.page_path || 'Action';
      if (isCtaEntityType(eType, label)) {
        incrementMap(ctaClicks, label, 'cta');
      } else if (eType.includes('scholar') || isScholarshipRelated(label)) {
        incrementMap(scholarshipClicks, label, 'scholarship');
      } else if (eType.includes('course') || eType.includes('program')) {
        incrementMap(courseClicks, label, 'course');
      } else if (eType.includes('university') || eType.includes('campus')) {
        incrementMap(uniClicks, label, 'university');
      } else {
        incrementMap(ctaClicks, label, eType || 'action');
      }
    } else if (ev.event_type === 'lead_submit') {
      incrementMap(ctaClicks, ev.entity_name || 'Lead Inquiry Submitted', 'lead_submit');
    } else if (ev.event_type === 'search') {
      const q = (ev.search_query || ev.entity_name || '').trim().toLowerCase();
      const rc = ev.results_count ?? ev.result_count;
      if (q) {
        incrementMap(keywords, q, 'search');
        if (rc === 0) {
          incrementMap(zeroResults, q, 'zero_result');
        }
      }
      const metaFilters =
        ev.metadata && typeof ev.metadata === 'object' && !Array.isArray(ev.metadata) && (ev.metadata as Record<string, unknown>).filters
          ? ((ev.metadata as Record<string, unknown>).filters as Record<string, unknown>)
          : null;
      const filterObj = ev.filters && typeof ev.filters === 'object' ? ev.filters : metaFilters;
      if (filterObj && typeof filterObj === 'object') {
        for (const [k, v] of Object.entries(filterObj)) {
          if (v === '' || v === null || v === undefined || v === 'All' || v === false) continue;
          incrementMap(filtersMap, `${k}: ${String(v)}`, 'filter');
        }
      }
    } else if (ev.event_type === 'dwell_time') {
      totalDwellSeconds += Math.min(7200, Math.max(0, Number(ev.dwell_seconds) || 0));
    }
  }

  let highIntentStudents = 0;
  for (const sLogs of logsByStudent.values()) {
    const scored = buildScoreForLogs(sLogs);
    if (scored.intentLevel === 'High Intent') highIntentStudents += 1;
  }

  return {
    range: params.range,
    kpis: {
      totalTrackedStudents: logsByStudent.size,
      totalLeads: params.totalLeads,
      pendingVerifications: params.pendingVerifications,
      highIntentStudents,
      totalEvents: filtered.length,
      totalDwellSeconds
    },
    mostClicked: {
      universities: topFromMap(uniClicks, 8),
      courses: topFromMap(courseClicks, 8),
      scholarships: topFromMap(scholarshipClicks, 8),
      ctas: topFromMap(ctaClicks, 8)
    },
    searches: {
      topKeywords: topFromMap(keywords, 10),
      topFilters: topFromMap(filtersMap, 8),
      zeroResultQueries: topFromMap(zeroResults, 8)
    },
    dwellHotspots: computeDwellHotspots(filtered, 10)
  };
}

export function buildStudentDirectory(params: {
  logs: BehaviorActivityLog[];
  identities: StudentIdentityRef[];
  range: AnalyticsDateRange;
  nowMs?: number;
}): StudentDirectoryRow[] {
  const filtered = filterLogsByDateRange(params.logs, params.range, params.nowMs);
  const grouped = new Map<string, BehaviorActivityLog[]>();

  for (const ev of filtered) {
    const sKey = resolveStudentKeyForLog(ev);
    const list = grouped.get(sKey);
    if (list) list.push(ev);
    else grouped.set(sKey, [ev]);
  }

  const identityMap = new Map<string, StudentIdentityRef>();
  for (const idRef of params.identities) {
    identityMap.set(idRef.key, idRef);
  }

  const allKeys = new Set<string>([...grouped.keys(), ...identityMap.keys()]);
  const rows: StudentDirectoryRow[] = [];

  for (const key of allKeys) {
    const sLogs = grouped.get(key) || [];
    const idRef = identityMap.get(key);
    const firstNamed = sLogs.find((e) => e.student_name)?.student_name;
    const firstEmail = sLogs.find((e) => e.student_email)?.student_email;
    const firstPhone = sLogs.find((e) => e.student_phone)?.student_phone;
    const firstLeadId = sLogs.find((e) => e.lead_id)?.lead_id;
    const firstUserId = sLogs.find((e) => e.user_id)?.user_id;

    const scored = buildScoreForLogs(sLogs);
    const topTargetMap = new Map<string, { count: number; entityType?: string }>();
    for (const ev of sLogs) {
      if (ev.entity_name && ev.event_type !== 'search') {
        incrementMap(topTargetMap, ev.entity_name, ev.entity_type || undefined);
      }
    }
    const topInterest = topFromMap(topTargetMap, 1)[0]?.label || (sLogs.length > 0 ? 'Browsing Portal' : 'No activity yet');

    const sortedDates = sLogs
      .map((e) => e.created_at)
      .filter(Boolean)
      .sort((a, b) => new Date(b).getTime() - new Date(a).getTime());

    const fallbackName = idRef?.name || firstNamed || (key.startsWith('sid:') ? `Visitor ${key.slice(4, 10)}` : 'Student');

    rows.push({
      studentKey: key,
      name: fallbackName,
      email: idRef?.email || firstEmail || null,
      phone: idRef?.phone || firstPhone || null,
      source: idRef?.source || (firstLeadId ? 'lead' : firstUserId ? 'student' : 'anonymous'),
      leadId: idRef?.leadId || firstLeadId || null,
      userId: idRef?.userId || firstUserId || null,
      interestScore: scored.score,
      intentLevel: scored.intentLevel,
      totalEvents: sLogs.length,
      totalClicks: scored.clicks,
      totalSearches: scored.searches,
      totalDwellSeconds: scored.dwellSeconds,
      topInterest,
      lastActiveAt: sortedDates[0] || null,
      hasPendingVerification: Boolean(idRef?.hasPendingVerification)
    });
  }

  return rows.sort((a, b) => {
    if (b.interestScore !== a.interestScore) return b.interestScore - a.interestScore;
    if (b.totalEvents !== a.totalEvents) return b.totalEvents - a.totalEvents;
    return a.name.localeCompare(b.name);
  });
}

export function buildStudentAnalyticsProfile(params: {
  studentKey: string;
  logs: BehaviorActivityLog[];
  identity?: StudentIdentityRef | null;
}): StudentAnalyticsProfileData {
  const sortedLogs = [...params.logs].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  const scored = buildScoreForLogs(sortedLogs);
  const clickedMap = new Map<string, { count: number; entityType?: string }>();
  const viewedMap = new Map<string, { count: number; entityType?: string }>();
  const searchMap = new Map<string, { count: number; entityType?: string }>();
  const uniPrefMap = new Map<string, { count: number; entityType?: string }>();
  const coursePrefMap = new Map<string, { count: number; entityType?: string }>();
  const sessionIds = new Set<string>();
  let scholarshipHits = 0;

  for (const ev of sortedLogs) {
    if (ev.session_id) sessionIds.add(ev.session_id);
    const eType = (ev.entity_type || '').toLowerCase();
    const label = ev.entity_name || ev.page_path || 'Portal';

    if (isScholarshipRelated(label) || isScholarshipRelated(ev.search_query) || eType.includes('scholar')) {
      scholarshipHits += 1;
    }

    if (ev.event_type === 'click') {
      incrementMap(clickedMap, label, ev.entity_type || undefined);
      if (eType.includes('university') || eType.includes('campus')) incrementMap(uniPrefMap, label, 'university');
      if (eType.includes('course') || eType.includes('program')) incrementMap(coursePrefMap, label, 'course');
    } else if (ev.event_type === 'page_view') {
      incrementMap(viewedMap, label, ev.entity_type || undefined);
      if (eType.includes('university') || eType.includes('campus')) incrementMap(uniPrefMap, label, 'university');
      if (eType.includes('course') || eType.includes('program')) incrementMap(coursePrefMap, label, 'course');
    } else if (ev.event_type === 'search') {
      const q = (ev.search_query || ev.entity_name || '').trim();
      if (q) incrementMap(searchMap, q, 'search');
    } else if (ev.event_type === 'dwell_time') {
      if (eType.includes('university') || eType.includes('campus')) incrementMap(uniPrefMap, label, 'university');
      if (eType.includes('course') || eType.includes('program')) incrementMap(coursePrefMap, label, 'course');
    }
  }

  const preferredUniversities = topFromMap(uniPrefMap, 4).map((i) => i.label);
  const preferredCourses = topFromMap(coursePrefMap, 4).map((i) => i.label);
  const scholarshipInterest = scholarshipHits > 0;

  let coreIntent = 'General Exploration';
  if (sortedLogs.length === 0) {
    coreIntent = 'No tracked activity yet';
  } else if (scored.hasCtaClick) {
    coreIntent = 'Ready for Admission / Counseling Outreach';
  } else if (scholarshipInterest && preferredUniversities.length > 0) {
    coreIntent = 'Comparing Universities with Scholarship Focus';
  } else if (scholarshipInterest) {
    coreIntent = 'Scholarship & Fee Waiver Research';
  } else if (preferredUniversities.length > 1) {
    coreIntent = 'Shortlisting & Comparing Target Campuses';
  } else if (preferredUniversities.length === 1) {
    coreIntent = `Deep Research on ${preferredUniversities[0]}`;
  } else if (scored.searches > 0) {
    coreIntent = 'Active Course & Fee Discovery';
  }

  const firstNamed = sortedLogs.find((e) => e.student_name)?.student_name;
  const firstEmail = sortedLogs.find((e) => e.student_email)?.student_email;
  const firstPhone = sortedLogs.find((e) => e.student_phone)?.student_phone;
  const firstLeadId = sortedLogs.find((e) => e.lead_id)?.lead_id;
  const firstUserId = sortedLogs.find((e) => e.user_id)?.user_id;

  return {
    studentKey: params.studentKey,
    identity: {
      name: params.identity?.name || firstNamed || (params.studentKey.startsWith('sid:') ? `Visitor ${params.studentKey.slice(4, 10)}` : 'Student'),
      email: params.identity?.email || firstEmail || null,
      phone: params.identity?.phone || firstPhone || null,
      source: params.identity?.source || (firstLeadId ? 'lead' : firstUserId ? 'student' : 'anonymous'),
      leadId: params.identity?.leadId || firstLeadId || null,
      userId: params.identity?.userId || firstUserId || null,
      sessionCount: sessionIds.size,
      firstSeenAt: sortedLogs.length > 0 ? sortedLogs[sortedLogs.length - 1].created_at : null,
      lastActiveAt: sortedLogs.length > 0 ? sortedLogs[0].created_at : null
    },
    interestScore: scored.score,
    intentLevel: scored.intentLevel,
    stats: {
      totalEvents: sortedLogs.length,
      totalPageViews: scored.pageViews,
      totalClicks: scored.clicks,
      totalSearches: scored.searches,
      totalDwellSeconds: scored.dwellSeconds,
      repeatVisits: scored.repeatVisits
    },
    needSummary: {
      preferredUniversities,
      preferredCourses,
      scholarshipInterest,
      coreIntent
    },
    topClicked: topFromMap(clickedMap, 10),
    dwellBreakdown: computeDwellHotspots(sortedLogs, 10),
    viewedPages: topFromMap(viewedMap, 12),
    searchQueries: topFromMap(searchMap, 12),
    timeline: sortedLogs
  };
}
