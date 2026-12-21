import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Eye,
  GraduationCap,
  MousePointerClick,
  RefreshCw,
  Search,
  Sparkles,
  Award,
  ChevronLeft,
  ChevronRight,
  Mail,
  Phone,
  UserCheck,
  Globe
} from 'lucide-react';
import {
  formatDwellDuration,
  type BehaviorActivityLog,
  type StudentAnalyticsProfileData,
  type StudentIntentLevel
} from '../../../utils/studentAnalytics.ts';
import { formatExactDateTime, formatRelativeTime } from '../../../utils/adminV2.ts';

interface StudentAnalyticsProfileProps {
  studentKey: string;
  onBack: () => void;
  getAuthHeaders?: () => Record<string, string>;
}

interface ProfileApiResponse {
  success: boolean;
  profile?: StudentAnalyticsProfileData;
  timelinePage?: number;
  timelineTotalPages?: number;
  timelineTotalItems?: number;
  error?: string;
}

const INTENT_BADGE_MAP: Record<StudentIntentLevel, string> = {
  'High Intent': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Warm: 'bg-amber-50 text-amber-700 border-amber-200',
  Exploring: 'bg-slate-100 text-slate-700 border-slate-200'
};

function getEventBadgeStyle(type: BehaviorActivityLog['event_type']): string {
  switch (type) {
    case 'lead_submit':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'click':
      return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    case 'search':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'dwell_time':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

function formatEventLabel(type: BehaviorActivityLog['event_type']): string {
  switch (type) {
    case 'lead_submit':
      return 'Lead Submit';
    case 'click':
      return 'Click';
    case 'search':
      return 'Search';
    case 'dwell_time':
      return 'Dwell Time';
    default:
      return 'Page View';
  }
}

function describeTimelineEvent(ev: BehaviorActivityLog): string {
  if (ev.event_type === 'lead_submit') {
    return `Submitted inquiry: ${ev.entity_name || ev.page_path}`;
  }
  if (ev.event_type === 'search') {
    const q = ev.search_query ? `"${ev.search_query}"` : 'filtered catalog';
    const rawCount = ev.results_count ?? ev.result_count;
    const rc = typeof rawCount === 'number' ? ` · ${rawCount} results` : '';
    return `Searched ${q}${rc}`;
  }
  if (ev.event_type === 'dwell_time') {
    return `Spent ${formatDwellDuration(ev.dwell_seconds || 0)} on ${ev.entity_name || ev.page_path}`;
  }
  if (ev.event_type === 'click') {
    return `Clicked ${ev.entity_name || ev.page_path}`;
  }
  return `Viewed ${ev.entity_name || ev.page_path}`;
}

export const StudentAnalyticsProfile: React.FC<StudentAnalyticsProfileProps> = ({
  studentKey,
  onBack,
  getAuthHeaders
}) => {
  const [profile, setProfile] = useState<StudentAnalyticsProfileData | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadProfile = async (targetPage: number) => {
    setLoading(true);
    setError(null);
    try {
      const headers: Record<string, string> = {
        ...(getAuthHeaders ? getAuthHeaders() : {})
      };
      const res = await fetch(
        `/api/admin/analytics/student/${encodeURIComponent(studentKey)}?page=${targetPage}&limit=20`,
        { credentials: 'include', headers }
      );
      const data: ProfileApiResponse = await res.json();
      if (!res.ok || !data.success || !data.profile) {
        setError(data.error || 'Could not load student analytics profile.');
        setProfile(null);
        return;
      }
      setProfile(data.profile);
      setPage(data.timelinePage || targetPage);
      setTotalPages(data.timelineTotalPages || 1);
      setTotalItems(data.timelineTotalItems || 0);
    } catch {
      setError('Network error while loading student analytics profile.');
      setProfile(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPage(1);
    void loadProfile(1);
  }, [studentKey]);

  const handlePageChange = (nextPage: number) => {
    if (nextPage < 1 || nextPage > totalPages) return;
    void loadProfile(nextPage);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Analytics
        </button>
        <button
          type="button"
          onClick={() => void loadProfile(page)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {loading && !profile ? (
        <div className="space-y-3">
          <div className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="h-44 animate-pulse rounded-xl border border-slate-200 bg-white" />
            <div className="h-44 animate-pulse rounded-xl border border-slate-200 bg-white" />
          </div>
          <div className="h-56 animate-pulse rounded-xl border border-slate-200 bg-white" />
        </div>
      ) : error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-6 text-center text-xs text-rose-700">
          {error}
        </div>
      ) : profile ? (
        <>
          {/* Identity & Interest Score Header */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate text-base font-semibold text-slate-900">
                    {profile.identity.name}
                  </h2>
                  <span
                    className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${INTENT_BADGE_MAP[profile.intentLevel]}`}
                  >
                    {profile.intentLevel}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium capitalize text-slate-600">
                    {profile.identity.source === 'anonymous' ? (
                      <Globe className="h-3 w-3" />
                    ) : (
                      <UserCheck className="h-3 w-3" />
                    )}
                    {profile.identity.source}
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                  {profile.identity.email && (
                    <span className="inline-flex items-center gap-1">
                      <Mail className="h-3 w-3" />
                      {profile.identity.email}
                    </span>
                  )}
                  {profile.identity.phone && (
                    <span className="inline-flex items-center gap-1">
                      <Phone className="h-3 w-3" />
                      {profile.identity.phone}
                    </span>
                  )}
                  <span>
                    {profile.identity.sessionCount} session{profile.identity.sessionCount === 1 ? '' : 's'}
                  </span>
                  {profile.identity.lastActiveAt && (
                    <span>Last active {formatRelativeTime(profile.identity.lastActiveAt)}</span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    Interest Score
                  </p>
                  <p className="text-xl font-bold leading-tight text-slate-900">
                    {profile.interestScore}
                    <span className="text-xs font-medium text-slate-400"> / 100</span>
                  </p>
                </div>
                <div className="h-9 w-2 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={`w-full rounded-full transition-all ${
                      profile.interestScore >= 65
                        ? 'bg-emerald-500'
                        : profile.interestScore >= 30
                        ? 'bg-amber-500'
                        : 'bg-slate-400'
                    }`}
                    style={{ height: `${Math.max(8, profile.interestScore)}%`, marginTop: `${100 - Math.max(8, profile.interestScore)}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
              <div className="rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2">
                <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">Events</p>
                <p className="mt-0.5 text-sm font-semibold text-slate-900">{profile.stats.totalEvents}</p>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2">
                <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">Page Views</p>
                <p className="mt-0.5 text-sm font-semibold text-slate-900">{profile.stats.totalPageViews}</p>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2">
                <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">Clicks</p>
                <p className="mt-0.5 text-sm font-semibold text-slate-900">{profile.stats.totalClicks}</p>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2">
                <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">Searches</p>
                <p className="mt-0.5 text-sm font-semibold text-slate-900">{profile.stats.totalSearches}</p>
              </div>
              <div className="col-span-2 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 sm:col-span-1">
                <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">Active Dwell</p>
                <p className="mt-0.5 text-sm font-semibold text-slate-900">
                  {formatDwellDuration(profile.stats.totalDwellSeconds)}
                </p>
              </div>
            </div>
          </div>

          {/* Detected Student Need Summary */}
          <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-4">
            <div className="mb-3 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-indigo-600" />
              <h3 className="text-xs font-semibold uppercase tracking-wide text-indigo-900">
                Detected Student Need Summary
              </h3>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border border-white bg-white p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  Core Intent
                </p>
                <p className="mt-1 text-xs font-semibold text-slate-900">
                  {profile.needSummary.coreIntent}
                </p>
              </div>
              <div className="rounded-lg border border-white bg-white p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  Preferred Universities
                </p>
                {profile.needSummary.preferredUniversities.length > 0 ? (
                  <p className="mt-1 text-xs text-slate-800">
                    {profile.needSummary.preferredUniversities.join(', ')}
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-slate-400">Not detected yet</p>
                )}
              </div>
              <div className="rounded-lg border border-white bg-white p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  Preferred Courses / Streams
                </p>
                {profile.needSummary.preferredCourses.length > 0 ? (
                  <p className="mt-1 text-xs text-slate-800">
                    {profile.needSummary.preferredCourses.join(', ')}
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-slate-400">Not detected yet</p>
                )}
              </div>
              <div className="rounded-lg border border-white bg-white p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  Scholarship Interest
                </p>
                <div className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium">
                  <Award
                    className={`h-3.5 w-3.5 ${
                      profile.needSummary.scholarshipInterest ? 'text-emerald-600' : 'text-slate-400'
                    }`}
                  />
                  <span className={profile.needSummary.scholarshipInterest ? 'text-emerald-700' : 'text-slate-500'}>
                    {profile.needSummary.scholarshipInterest ? 'Active Scholarship Signal' : 'No strong signal yet'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Breakdown Grid */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Most Clicked */}
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="mb-3 flex items-center gap-2">
                <MousePointerClick className="h-4 w-4 text-slate-600" />
                <h3 className="text-xs font-semibold text-slate-900">What They Clicked Most</h3>
              </div>
              {profile.topClicked.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">No click events recorded yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {profile.topClicked.map((item) => (
                    <li key={item.label} className="flex items-center justify-between py-2 text-xs">
                      <span className="truncate pr-2 font-medium text-slate-800">{item.label}</span>
                      <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                        {item.count}×
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Dwell Time Breakdown */}
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="mb-3 flex items-center gap-2">
                <Clock className="h-4 w-4 text-slate-600" />
                <h3 className="text-xs font-semibold text-slate-900">Dwell Time Breakdown</h3>
              </div>
              {profile.dwellBreakdown.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">No dwell-time samples recorded yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {profile.dwellBreakdown.map((item) => (
                    <li
                      key={`${item.label}-${item.pagePath}`}
                      className="flex items-center justify-between gap-2 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-800">{item.label}</p>
                        <p className="truncate text-[11px] text-slate-400">{item.pagePath}</p>
                      </div>
                      <span className="shrink-0 text-right font-semibold text-emerald-700">
                        {formatDwellDuration(item.totalSeconds)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Viewed Pages */}
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="mb-3 flex items-center gap-2">
                <Eye className="h-4 w-4 text-slate-600" />
                <h3 className="text-xs font-semibold text-slate-900">Viewed Pages</h3>
              </div>
              {profile.viewedPages.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">No page views recorded yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {profile.viewedPages.map((item) => (
                    <li key={item.label} className="flex items-center justify-between py-2 text-xs">
                      <span className="truncate pr-2 text-slate-800">{item.label}</span>
                      <span className="shrink-0 text-[11px] font-medium text-slate-500">
                        {item.count} view{item.count === 1 ? '' : 's'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Search Queries */}
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="mb-3 flex items-center gap-2">
                <Search className="h-4 w-4 text-slate-600" />
                <h3 className="text-xs font-semibold text-slate-900">Search Queries</h3>
              </div>
              {profile.searchQueries.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">No search queries recorded yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {profile.searchQueries.map((item) => (
                    <li key={item.label} className="flex items-center justify-between py-2 text-xs">
                      <span className="truncate pr-2 font-medium text-slate-800">“{item.label}”</span>
                      <span className="shrink-0 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                        {item.count}×
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Chronological Activity Timeline (Paginated 20/page) */}
          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <div className="flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-slate-600" />
                <h3 className="text-xs font-semibold text-slate-900">
                  Chronological Activity Timeline
                </h3>
                <span className="text-[11px] text-slate-400">({totalItems} total)</span>
              </div>
            </div>

            {profile.timeline.length === 0 ? (
              <div className="px-4 py-10 text-center text-xs text-slate-400">
                No tracked behavior events recorded for this student yet.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {profile.timeline.map((ev) => (
                  <li key={ev.id} className="flex flex-col gap-1 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 flex items-center gap-2.5">
                      <span
                        className={`shrink-0 inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold ${getEventBadgeStyle(ev.event_type)}`}
                      >
                        {formatEventLabel(ev.event_type)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-slate-800">
                          {describeTimelineEvent(ev)}
                        </p>
                        <p className="truncate text-[11px] text-slate-400">{ev.page_path}</p>
                      </div>
                    </div>
                    <div className="shrink-0 text-[11px] text-slate-400 sm:text-right">
                      {formatExactDateTime(ev.created_at)}
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2.5 text-xs text-slate-600">
                <span>
                  Page {page} of {totalPages}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={page <= 1 || loading}
                    onClick={() => handlePageChange(page - 1)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] hover:bg-slate-50 disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" /> Prev
                  </button>
                  <button
                    type="button"
                    disabled={page >= totalPages || loading}
                    onClick={() => handlePageChange(page + 1)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] hover:bg-slate-50 disabled:opacity-40"
                  >
                    Next <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
};

export default StudentAnalyticsProfile;
