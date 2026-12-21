// Lightweight, batched public student behavior tracker for UniKhoj
// Tracks: page_view, click, search, dwell_time (active seconds only, excluding /admin routes)

import type { BehaviorEventType } from '../utils/studentAnalytics';

const SESSION_STORAGE_KEY = 'unikhoj_behavior_sid';
const BATCH_INTERVAL_MS = 6000;
const BATCH_FLUSH_THRESHOLD = 10;
const MIN_DWELL_SECONDS = 2;

export interface QueuedBehaviorEvent {
  event_type: BehaviorEventType;
  page_path: string;
  entity_type?: string | null;
  entity_id?: string | null;
  entity_name?: string | null;
  search_query?: string | null;
  results_count?: number | null;
  dwell_seconds?: number | null;
  metadata?: Record<string, unknown> | null;
  created_at: string;
}

const eventQueue: QueuedBehaviorEvent[] = [];
let flushTimer: number | null = null;
let installed = false;
let activePagePath = '';
let activeEntityType: string | null = null;
let activeEntityName: string | null = null;
let activeEntityId: string | null = null;
let dwellStartMs: number | null = null;
let accumulatedDwellMs = 0;

function isAdminPath(pathname?: string): boolean {
  const path = pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '/');
  return path.startsWith('/admin');
}

export function getBehaviorSessionId(): string {
  if (typeof window === 'undefined') return 'sid-ssr';
  try {
    const existing = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,120}$/.test(existing)) return existing;
    const rand =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '')
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
    const next = `sid_${rand}`.slice(0, 64);
    window.localStorage.setItem(SESSION_STORAGE_KEY, next);
    return next;
  } catch {
    return `sid_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }
}

function scheduleFlush() {
  if (typeof window === 'undefined') return;
  if (eventQueue.length >= BATCH_FLUSH_THRESHOLD) {
    flushBehaviorQueue(false);
    return;
  }
  if (flushTimer !== null) return;
  flushTimer = window.setTimeout(() => {
    flushTimer = null;
    flushBehaviorQueue(false);
  }, BATCH_INTERVAL_MS);
}

function enqueueEvent(event: Omit<QueuedBehaviorEvent, 'created_at'>) {
  if (typeof window === 'undefined') return;
  if (isAdminPath(event.page_path) || isAdminPath(window.location.pathname)) return;
  if (eventQueue.length >= 60) {
    eventQueue.shift();
  }
  eventQueue.push({
    ...event,
    created_at: new Date().toISOString()
  });
  scheduleFlush();
}

export function flushBehaviorQueue(useBeacon = false) {
  if (typeof window === 'undefined') return;
  if (flushTimer !== null) {
    window.clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (eventQueue.length === 0) return;

  const batch = eventQueue.splice(0, 30);
  const sessionId = getBehaviorSessionId();
  const payload = JSON.stringify({ sessionId, events: batch });

  if (useBeacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    try {
      const blob = new Blob([payload], { type: 'application/json' });
      const sent = navigator.sendBeacon('/api/activity/batch', blob);
      if (sent) return;
    } catch {
      // Fallback to fetch below
    }
  }

  fetch('/api/activity/batch', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-analytics-session-id': sessionId
    },
    body: payload,
    credentials: 'include',
    keepalive: useBeacon
  }).catch(() => {
    // Non-blocking telemetry
  });
}

function pauseActiveDwell() {
  if (dwellStartMs !== null) {
    accumulatedDwellMs += Math.max(0, Date.now() - dwellStartMs);
    dwellStartMs = null;
  }
}

function resumeActiveDwell() {
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
  if (!activePagePath || isAdminPath(activePagePath)) return;
  if (dwellStartMs === null) dwellStartMs = Date.now();
}

function flushActiveDwell(resetPage: boolean) {
  pauseActiveDwell();
  const totalSec = Math.round(accumulatedDwellMs / 1000);
  const pathToReport = activePagePath || (typeof window !== 'undefined' ? window.location.pathname : '/');
  if (totalSec >= MIN_DWELL_SECONDS && !isAdminPath(pathToReport)) {
    enqueueEvent({
      event_type: 'dwell_time',
      page_path: pathToReport,
      entity_type: activeEntityType,
      entity_id: activeEntityId,
      entity_name: activeEntityName,
      dwell_seconds: Math.min(7200, totalSec)
    });
  }
  accumulatedDwellMs = 0;
  if (resetPage) {
    activePagePath = '';
    activeEntityType = null;
    activeEntityName = null;
    activeEntityId = null;
  } else {
    resumeActiveDwell();
  }
}

export function trackPageView(params: {
  pagePath: string;
  entityType?: string | null;
  entityName?: string | null;
  entityId?: string | null;
  metadata?: Record<string, string | number | boolean> | null;
}) {
  if (typeof window === 'undefined') return;
  const cleanPath = String(params.pagePath || window.location.pathname || '/').trim().slice(0, 200);
  if (isAdminPath(cleanPath)) {
    flushActiveDwell(true);
    return;
  }

  // Record dwell time for previous page/view before switching
  if (activePagePath && (activePagePath !== cleanPath || activeEntityName !== (params.entityName || null))) {
    flushActiveDwell(true);
  }

  activePagePath = cleanPath;
  activeEntityType = params.entityType || null;
  activeEntityName = params.entityName || null;
  activeEntityId = params.entityId || null;
  accumulatedDwellMs = 0;
  dwellStartMs = document.visibilityState === 'hidden' ? null : Date.now();

  enqueueEvent({
    event_type: 'page_view',
    page_path: cleanPath,
    entity_type: activeEntityType,
    entity_id: activeEntityId,
    entity_name: activeEntityName,
    metadata: params.metadata || null
  });

  // Flush batched events cleanly on route change
  if (eventQueue.length > 0) {
    flushBehaviorQueue(false);
  }
}

export function trackClick(params: {
  entityType: string;
  entityName: string;
  entityId?: string | null;
  pagePath?: string;
  metadata?: Record<string, string | number | boolean> | null;
}) {
  if (typeof window === 'undefined') return;
  const cleanPath = String(params.pagePath || window.location.pathname || '/').trim().slice(0, 200);
  if (isAdminPath(cleanPath)) return;

  enqueueEvent({
    event_type: 'click',
    page_path: cleanPath,
    entity_type: params.entityType.slice(0, 60),
    entity_id: params.entityId ? params.entityId.slice(0, 120) : null,
    entity_name: params.entityName.slice(0, 180),
    metadata: params.metadata || null
  });
}

let lastSearchSig = '';
let lastSearchTimeMs = 0;
export function trackSearch(params: {
  query: string;
  filters?: Record<string, string | number | boolean> | null;
  resultCount?: number | null;
  pagePath?: string;
}) {
  if (typeof window === 'undefined') return;
  const cleanPath = String(params.pagePath || window.location.pathname || '/').trim().slice(0, 200);
  if (isAdminPath(cleanPath)) return;

  const cleanQuery = String(params.query || '').trim().slice(0, 180);
  const sig = JSON.stringify({ q: cleanQuery.toLowerCase(), f: params.filters || {}, r: params.resultCount ?? null });
  const now = Date.now();
  if (sig === lastSearchSig && now - lastSearchTimeMs < 1500) return;
  lastSearchSig = sig;
  lastSearchTimeMs = now;

  if (!cleanQuery && (!params.filters || Object.keys(params.filters).length === 0)) return;

  const mergedMeta: Record<string, unknown> | null =
    params.filters && Object.keys(params.filters).length > 0
      ? { filters: params.filters }
      : null;

  enqueueEvent({
    event_type: 'search',
    page_path: cleanPath,
    entity_type: 'search',
    entity_name: cleanQuery || 'Filtered Search',
    search_query: cleanQuery || null,
    results_count: typeof params.resultCount === 'number' && Number.isFinite(params.resultCount)
      ? Math.max(0, Math.round(params.resultCount))
      : null,
    metadata: mergedMeta
  });
}

export function trackLeadSubmit(params: {
  leadId?: string | null;
  entityName?: string | null;
  pagePath?: string;
  metadata?: Record<string, unknown> | null;
}) {
  if (typeof window === 'undefined') return;
  const cleanPath = String(params.pagePath || window.location.pathname || '/').trim().slice(0, 200);
  if (isAdminPath(cleanPath)) return;

  enqueueEvent({
    event_type: 'lead_submit',
    page_path: cleanPath,
    entity_type: 'lead',
    entity_id: params.leadId ? params.leadId.slice(0, 120) : null,
    entity_name: (params.entityName || 'Admission Inquiry').slice(0, 180),
    metadata: params.metadata || null
  });
  flushBehaviorQueue(false);
}

export async function stitchBehaviorIdentity(params: {
  leadId?: string | null;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
}) {
  if (typeof window === 'undefined') return;
  const sessionId = getBehaviorSessionId();
  try {
    await fetch('/api/activity/stitch', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-analytics-session-id': sessionId
      },
      credentials: 'include',
      body: JSON.stringify({
        sessionId,
        leadId: params.leadId || undefined,
        name: params.name || undefined,
        email: params.email || undefined,
        phone: params.phone || undefined
      })
    });
  } catch {
    // Non-blocking
  }
}

export function installGlobalBehaviorTracking(): () => void {
  if (typeof window === 'undefined' || installed) return () => {};
  installed = true;

  const onVisibilityChange = () => {
    if (document.visibilityState === 'hidden') {
      flushActiveDwell(false);
      pauseActiveDwell();
      flushBehaviorQueue(true);
    } else {
      resumeActiveDwell();
    }
  };

  const onBlur = () => {
    pauseActiveDwell();
  };

  const onFocus = () => {
    resumeActiveDwell();
  };

  const onPageHide = () => {
    flushActiveDwell(false);
    flushBehaviorQueue(true);
  };

  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('blur', onBlur);
  window.addEventListener('focus', onFocus);
  window.addEventListener('pagehide', onPageHide);

  return () => {
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('blur', onBlur);
    window.removeEventListener('focus', onFocus);
    window.removeEventListener('pagehide', onPageHide);
    flushActiveDwell(true);
    flushBehaviorQueue(true);
    installed = false;
  };
}
