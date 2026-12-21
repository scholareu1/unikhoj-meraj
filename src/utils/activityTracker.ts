import type { ActivityEventType } from './liveCrmAnalytics.ts';

const VISITOR_SESSION_KEY = 'unikhoj_visitor_sid';
const AUTH_USER_STORAGE_KEY = 'unikhoj_auth_user_v2';

export function getVisitorSessionId(): string {
  if (typeof window === 'undefined') return '';
  try {
    const existing = window.localStorage.getItem(VISITOR_SESSION_KEY);
    if (existing && existing.length >= 8) return existing;
    const generated = `sid-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(VISITOR_SESSION_KEY, generated);
    return generated;
  } catch {
    return `sid-mem-${Date.now().toString(36)}`;
  }
}

function readStoredStudentIdentity(): {
  userId?: string;
  email?: string;
  phone?: string;
} {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(AUTH_USER_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return {
      userId: typeof parsed.id === 'string' && parsed.id.trim() ? parsed.id.trim() : undefined,
      email:
        typeof parsed.email === 'string' && parsed.email.includes('@')
          ? parsed.email.trim().toLowerCase()
          : undefined,
      phone:
        typeof parsed.phone === 'string' && parsed.phone.trim()
          ? parsed.phone.trim()
          : undefined
    };
  } catch {
    return {};
  }
}

export interface TrackActivityPayload {
  eventType: ActivityEventType;
  targetId?: string;
  targetName: string;
  sourcePage: string;
  userId?: string;
  studentPhone?: string;
  studentEmail?: string;
  metadata?: Record<string, string | number | boolean | undefined>;
}

const recentSentMap = new Map<string, number>();

export function trackStudentActivity(payload: TrackActivityPayload): void {
  if (typeof window === 'undefined') return;
  const targetName = String(payload.targetName || '').trim();
  if (!targetName) return;

  // Lightweight 2.5s dedupe guard to avoid flooding duplicate rapid clicks
  const dedupeKey = `${payload.eventType}|${payload.targetId || ''}|${targetName}`;
  const now = Date.now();
  const lastSent = recentSentMap.get(dedupeKey) || 0;
  if (now - lastSent < 2500) return;
  recentSentMap.set(dedupeKey, now);

  const sessionId = getVisitorSessionId();
  const storedIdentity = readStoredStudentIdentity();
  const resolvedUserId = payload.userId || storedIdentity.userId;
  const resolvedPhone = payload.studentPhone || storedIdentity.phone;
  const resolvedEmail = payload.studentEmail || storedIdentity.email;

  const body = JSON.stringify({
    sessionId,
    userId: resolvedUserId ? String(resolvedUserId).slice(0, 120) : undefined,
    eventType: payload.eventType,
    targetId: payload.targetId ? String(payload.targetId).slice(0, 120) : undefined,
    targetName: targetName.slice(0, 180),
    sourcePage: String(payload.sourcePage || 'Public Portal').slice(0, 100),
    studentPhone: resolvedPhone ? String(resolvedPhone).slice(0, 40) : undefined,
    studentEmail: resolvedEmail ? String(resolvedEmail).slice(0, 120) : undefined,
    metadata: payload.metadata
  });

  try {
    void fetch('/api/activity/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true
    }).catch(() => {});
  } catch {
    // Non-blocking tracker
  }
}
