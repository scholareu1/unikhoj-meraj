// Pure, decoupled helpers for UniKhoj Admin Panel V2
// Safe for both browser UI and Node/tsx unit tests

export type AdminV2Section =
  | 'overview'
  | 'content'
  | 'verification'
  | 'leads'
  | 'analytics'
  | 'studio'
  | 'settings';

export type DocumentSubmissionType =
  | '+2 Transcript'
  | 'Citizenship / Passport'
  | 'Passport Photo'
  | 'NOC Document'
  | 'Offer Letter'
  | 'Other';

export type DocumentVerificationStatus =
  | 'Pending Review'
  | 'Verified'
  | 'Needs Re-upload'
  | 'Rejected';

export type NotificationPriority = 'normal' | 'important' | 'urgent';
export type NotificationAudience = 'all' | 'logged_in';

export interface DocumentSubmissionRecord {
  id: string;
  student_id?: string | null;
  student_name: string;
  phone: string;
  email: string;
  university_name: string;
  course_name: string;
  document_type: DocumentSubmissionType;
  file_name: string;
  file_url: string;
  storage_path?: string | null;
  mime_type?: string | null;
  file_size_bytes?: number | null;
  status: DocumentVerificationStatus;
  admin_remarks?: string | null;
  submitted_at: string;
  verified_at?: string | null;
  verified_by?: string | null;
}

export interface PlatformNotificationRecord {
  id: string;
  title: string;
  message: string;
  action_url?: string | null;
  priority: NotificationPriority;
  target_audience: NotificationAudience;
  is_active: boolean;
  starts_at: string;
  expires_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface PlatformStoryRecord {
  id: string;
  title: string;
  caption?: string | null;
  media_url: string;
  media_type: 'image' | 'video';
  cta_label?: string | null;
  cta_url?: string | null;
  display_order: number;
  is_active: boolean;
  expires_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface ComparePairConfig {
  id: string;
  label: string;
  leftUniversityId: string;
  rightUniversityId: string;
  isFeatured: boolean;
}

export interface CompareAttributeConfig {
  id: string;
  key: string;
  label: string;
  enabled: boolean;
  weight: number;
}

export interface AdminAlertSettings {
  admin_whatsapp_number: string;
  admin_email: string;
  alerts_enabled: boolean;
  whatsapp_alerts_enabled: boolean;
  email_alerts_enabled: boolean;
  student_email_alerts_enabled: boolean;
  whatsapp_provider: 'meta' | 'twilio' | 'callmebot';
  compare_featured_pairs: ComparePairConfig[];
  compare_attributes: CompareAttributeConfig[];
  updated_at?: string;
}

export interface NotificationDeliveryLog {
  id: string;
  document_id?: string | null;
  event_type: string;
  channel: 'email' | 'whatsapp';
  recipient: string;
  provider: string;
  status: 'sent' | 'failed';
  error_message?: string | null;
  created_at: string;
}

export const DOCUMENT_TYPE_OPTIONS: DocumentSubmissionType[] = [
  '+2 Transcript',
  'Citizenship / Passport',
  'Passport Photo',
  'NOC Document',
  'Offer Letter',
  'Other'
];

export const DOCUMENT_STATUS_OPTIONS: DocumentVerificationStatus[] = [
  'Pending Review',
  'Verified',
  'Needs Re-upload',
  'Rejected'
];

export const ADMIN_PAGE_SIZE = 20;

export const ADMIN_SECTION_ROUTES: Record<AdminV2Section, string> = {
  overview: '/admin/overview',
  content: '/admin/content',
  verification: '/admin/verification',
  leads: '/admin/leads',
  analytics: '/admin/analytics',
  studio: '/admin/studio',
  settings: '/admin/settings'
};

export function parseAdminSectionFromPath(pathname: string): AdminV2Section {
  const clean = (pathname || '').split('?')[0].replace(/\/+$/, '').toLowerCase();
  if (clean === '/admin/content' || clean.startsWith('/admin/content/')) return 'content';
  if (clean === '/admin/verification' || clean.startsWith('/admin/verification/')) return 'verification';
  if (clean === '/admin/leads' || clean.startsWith('/admin/leads/')) return 'leads';
  if (clean === '/admin/analytics' || clean.startsWith('/admin/analytics/')) return 'analytics';
  if (clean === '/admin/studio' || clean.startsWith('/admin/studio/')) return 'studio';
  if (clean === '/admin/settings' || clean.startsWith('/admin/settings/')) return 'settings';
  return 'overview';
}

export function sanitizeAdminRedirectUrl(raw?: string | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function formatExactDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const datePart = d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
  const timePart = d.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
  return `${datePart} • ${timePart}`;
}

export function formatRelativeTime(iso?: string | null, nowMs: number = Date.now()): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const diffSec = Math.floor((nowMs - d.getTime()) / 1000);
  if (diffSec < 0) return 'scheduled';
  if (diffSec < 60) return `${Math.max(1, diffSec)}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

export type DateFilterPreset = 'all' | 'today' | '7d' | 'custom';

export function matchesDateFilter(
  iso: string | null | undefined,
  preset: DateFilterPreset,
  dateFrom?: string,
  dateTo?: string,
  nowMs: number = Date.now()
): boolean {
  if (preset === 'all') return true;
  if (!iso) return false;
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return false;

  if (preset === 'today') {
    const now = new Date(nowMs);
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const endOfToday = startOfToday + 24 * 60 * 60 * 1000 - 1;
    return ts >= startOfToday && ts <= endOfToday;
  }

  if (preset === '7d') {
    const sevenDaysAgo = nowMs - 7 * 24 * 60 * 60 * 1000;
    return ts >= sevenDaysAgo && ts <= nowMs + 60 * 1000;
  }

  // Custom date range (inclusive YYYY-MM-DD)
  if (dateFrom) {
    const start = new Date(`${dateFrom}T00:00:00`).getTime();
    if (!Number.isNaN(start) && ts < start) return false;
  }
  if (dateTo) {
    const end = new Date(`${dateTo}T23:59:59.999`).getTime();
    if (!Number.isNaN(end) && ts > end) return false;
  }
  return true;
}

export function paginateItems<T>(
  items: T[],
  page: number,
  pageSize: number = ADMIN_PAGE_SIZE
): { pageItems: T[]; safePage: number; totalPages: number; totalItems: number } {
  const safeSize = Math.max(1, Math.floor(pageSize));
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const safePage = Math.min(Math.max(1, Math.floor(page)), totalPages);
  const start = (safePage - 1) * safeSize;
  return {
    pageItems: items.slice(start, start + safeSize),
    safePage,
    totalPages,
    totalItems
  };
}

export function isNotificationCurrentlyActive(
  n: Pick<PlatformNotificationRecord, 'is_active' | 'starts_at' | 'expires_at' | 'target_audience'>,
  isLoggedIn: boolean = false,
  nowMs: number = Date.now()
): boolean {
  if (!n.is_active) return false;
  if (n.target_audience === 'logged_in' && !isLoggedIn) return false;
  if (n.starts_at) {
    const starts = new Date(n.starts_at).getTime();
    if (!Number.isNaN(starts) && starts > nowMs) return false;
  }
  if (n.expires_at) {
    const expires = new Date(n.expires_at).getTime();
    if (!Number.isNaN(expires) && expires <= nowMs) return false;
  }
  return true;
}

export function isStoryCurrentlyActive(
  s: Pick<PlatformStoryRecord, 'is_active' | 'expires_at'>,
  nowMs: number = Date.now()
): boolean {
  if (!s.is_active) return false;
  if (s.expires_at) {
    const expires = new Date(s.expires_at).getTime();
    if (!Number.isNaN(expires) && expires <= nowMs) return false;
  }
  return true;
}

export function getDocumentStatusBadgeClass(status: DocumentVerificationStatus): string {
  switch (status) {
    case 'Verified':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Needs Re-upload':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'Rejected':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

export function getDocumentTypeBadgeClass(docType: DocumentSubmissionType): string {
  switch (docType) {
    case '+2 Transcript':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'Citizenship / Passport':
      return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    case 'NOC Document':
      return 'bg-violet-50 text-violet-700 border-violet-200';
    case 'Offer Letter':
      return 'bg-teal-50 text-teal-700 border-teal-200';
    case 'Passport Photo':
      return 'bg-sky-50 text-sky-700 border-sky-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

export function buildSafeWhatsAppHref(rawPhone?: string, prefillText?: string): string {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  const query = prefillText ? `?text=${encodeURIComponent(prefillText)}` : '';
  return `https://wa.me/${digits}${query}`;
}
