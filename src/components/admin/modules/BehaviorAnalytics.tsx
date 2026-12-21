import React, { useEffect, useState, useCallback } from 'react';
import {
  BarChart3,
  Clock,
  Flame,
  RefreshCw,
  Search,
  Users,
  FileCheck2,
  ClipboardList,
  MousePointerClick,
  AlertCircle,
  Filter,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight
} from 'lucide-react';
import {
  formatDwellDuration,
  type AnalyticsDateRange,
  type MacroAnalyticsSummary,
  type RankedItem,
  type StudentDirectoryRow,
  type StudentIntentLevel
} from '../../../utils/studentAnalytics.ts';
import { formatRelativeTime } from '../../../utils/adminV2.ts';
import { StudentAnalyticsProfile } from './StudentAnalyticsProfile.tsx';
import { supabase, isSupabaseConfigured } from '../../../services/supabaseClient.ts';

export type AnalyticsInitialFilter = 'all' | 'high_intent' | 'pending_verification';

interface BehaviorAnalyticsProps {
  initialStudentKey?: string | null;
  initialFilter?: AnalyticsInitialFilter;
  onClearTargetStudent?: () => void;
  onNavigateToLeads?: () => void;
  onNavigateToVerification?: () => void;
  getAuthHeaders?: () => Record<string, string>;
}

const DATE_RANGE_OPTIONS: Array<{ value: AnalyticsDateRange; label: string }> = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: '7 Days' },
  { value: '30d', label: '30 Days' },
  { value: 'all', label: 'All Time' }
];

const INTENT_STYLE_MAP: Record<StudentIntentLevel, string> = {
  'High Intent': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Warm: 'bg-amber-50 text-amber-700 border-amber-200',
  Exploring: 'bg-slate-100 text-slate-600 border-slate-200'
};

function RankedListCard({
  title,
  items,
  emptyText,
  accentClass = 'bg-indigo-500'
}: {
  title: string;
  items: RankedItem[];
  emptyText: string;
  accentClass?: string;
}) {
  const maxCount = Math.max(1, ...items.map((i) => i.count));
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3.5">
      <h4 className="mb-2.5 text-xs font-semibold text-slate-900">{title}</h4>
      {items.length === 0 ? (
        <p className="py-4 text-center text-[11px] text-slate-400">{emptyText}</p>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => (
            <li key={item.label} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-medium text-slate-700">{item.label}</span>
                <span className="shrink-0 tabular-nums text-[11px] font-semibold text-slate-900">
                  {item.count}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full ${accentClass}`}
                  style={{ width: `${Math.max(8, Math.round((item.count / maxCount) * 100))}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export const BehaviorAnalytics: React.FC<BehaviorAnalyticsProps> = ({
  initialStudentKey = null,
  initialFilter = 'all',
  onClearTargetStudent,
  onNavigateToLeads,
  onNavigateToVerification,
  getAuthHeaders
}) => {
  const [selectedStudentKey, setSelectedStudentKey] = useState<string | null>(initialStudentKey);
  const [range, setRange] = useState<AnalyticsDateRange>('30d');
  const [macro, setMacro] = useState<MacroAnalyticsSummary | null>(null);
  const [macroLoading, setMacroLoading] = useState(true);
  const [macroError, setMacroError] = useState<string | null>(null);

  const [students, setStudents] = useState<StudentDirectoryRow[]>([]);
  const [studentsLoading, setStudentsLoading] = useState(true);
  const [studentsError, setStudentsError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [intentFilter, setIntentFilter] = useState<'All' | StudentIntentLevel>(
    initialFilter === 'high_intent' ? 'High Intent' : 'All'
  );
  const [pendingOnly, setPendingOnly] = useState<boolean>(initialFilter === 'pending_verification');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  const directoryRef = React.useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialStudentKey) setSelectedStudentKey(initialStudentKey);
  }, [initialStudentKey]);

  useEffect(() => {
    if (initialFilter === 'high_intent') {
      setIntentFilter('High Intent');
      setPendingOnly(false);
    } else if (initialFilter === 'pending_verification') {
      setIntentFilter('All');
      setPendingOnly(true);
    }
  }, [initialFilter]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 280);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const fetchMacro = useCallback(async () => {
    setMacroLoading(true);
    setMacroError(null);
    try {
      const headers: Record<string, string> = { ...(getAuthHeaders ? getAuthHeaders() : {}) };
      const res = await fetch(`/api/admin/analytics/macro?range=${range}`, {
        credentials: 'include',
        headers
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.macro) {
        setMacroError(data.error || 'Failed to load macro analytics.');
        return;
      }
      setMacro(data.macro);
    } catch {
      setMacroError('Network error loading analytics overview.');
    } finally {
      setMacroLoading(false);
    }
  }, [range, getAuthHeaders]);

  const fetchStudents = useCallback(async () => {
    setStudentsLoading(true);
    setStudentsError(null);
    try {
      const headers: Record<string, string> = { ...(getAuthHeaders ? getAuthHeaders() : {}) };
      const qs = new URLSearchParams({
        range,
        page: String(page),
        limit: '20',
        intent: intentFilter,
        pendingOnly: pendingOnly ? 'true' : 'false'
      });
      if (debouncedSearch) qs.set('search', debouncedSearch);
      const res = await fetch(`/api/admin/analytics/students?${qs.toString()}`, {
        credentials: 'include',
        headers
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setStudentsError(data.error || 'Failed to load student directory.');
        return;
      }
      setStudents(Array.isArray(data.students) ? data.students : []);
      setTotalPages(data.totalPages || 1);
      setTotalItems(data.totalItems || 0);
    } catch {
      setStudentsError('Network error loading student insights directory.');
    } finally {
      setStudentsLoading(false);
    }
  }, [range, page, intentFilter, pendingOnly, debouncedSearch, getAuthHeaders]);

  useEffect(() => {
    if (selectedStudentKey) return;
    void fetchMacro();
  }, [fetchMacro, selectedStudentKey]);

  useEffect(() => {
    if (selectedStudentKey) return;
    void fetchStudents();
  }, [fetchStudents, selectedStudentKey]);

  // Throttled Supabase Realtime listener on public.student_activity_logs (max 1 refresh per 5s)
  useEffect(() => {
    if (selectedStudentKey) return;
    if (!isSupabaseConfigured() || !supabase) return;

    const topic = `admin_activity_rt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    let throttleTimer: number | null = null;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    try {
      channel = supabase
        .channel(topic)
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'student_activity_logs' },
          () => {
            if (throttleTimer !== null) return;
            throttleTimer = window.setTimeout(() => {
              throttleTimer = null;
              void fetchMacro();
              void fetchStudents();
            }, 5000);
          }
        )
        .subscribe();
    } catch {
      // Non-blocking fallback when Realtime is unavailable
    }

    return () => {
      if (throttleTimer !== null) {
        window.clearTimeout(throttleTimer);
        throttleTimer = null;
      }
      if (channel && supabase) {
        try {
          void supabase.removeChannel(channel);
        } catch {
          // ignore cleanup errors
        }
      }
    };
  }, [selectedStudentKey, fetchMacro, fetchStudents]);

  const scrollToDirectory = () => {
    directoryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  if (selectedStudentKey) {
    return (
      <StudentAnalyticsProfile
        studentKey={selectedStudentKey}
        getAuthHeaders={getAuthHeaders}
        onBack={() => {
          setSelectedStudentKey(null);
          onClearTargetStudent?.();
        }}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Header & Date Range Selector */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <BarChart3 className="h-4 w-4 text-indigo-600" />
            Product &amp; Student Analytics
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Real-time behavior tracking, demand intelligence, and 360° per-student intent profiles.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            {DATE_RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  setRange(opt.value);
                  setPage(1);
                }}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  range === opt.value
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              void fetchMacro();
              void fetchStudents();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${macroLoading || studentsLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {macroError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          {macroError}
        </div>
      )}

      {/* Clickable KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => {
            setIntentFilter('All');
            setPendingOnly(false);
            setPage(1);
            scrollToDirectory();
          }}
          className="group rounded-xl border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-indigo-300"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-medium">Total Tracked Students</span>
            <Users className="h-3.5 w-3.5 text-indigo-600" />
          </div>
          <p className="mt-1.5 text-xl font-semibold tabular-nums text-slate-900">
            {macroLoading ? '—' : macro?.kpis.totalTrackedStudents ?? 0}
          </p>
          <p className="mt-1 text-[10px] text-slate-400">
            {macro ? `${macro.kpis.totalEvents} events · ${formatDwellDuration(macro.kpis.totalDwellSeconds)}` : 'Click to inspect directory'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateToLeads?.()}
          className="group rounded-xl border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-indigo-300"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-medium">Total Leads</span>
            <ClipboardList className="h-3.5 w-3.5 text-sky-600" />
          </div>
          <p className="mt-1.5 text-xl font-semibold tabular-nums text-slate-900">
            {macroLoading ? '—' : macro?.kpis.totalLeads ?? 0}
          </p>
          <p className="mt-1 inline-flex items-center gap-0.5 text-[10px] text-sky-600">
            Open Leads &amp; Inquiries <ArrowUpRight className="h-3 w-3" />
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            if (onNavigateToVerification) onNavigateToVerification();
            else {
              setPendingOnly(true);
              setIntentFilter('All');
              setPage(1);
              scrollToDirectory();
            }
          }}
          className="group rounded-xl border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-amber-300"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-medium">Pending Verifications</span>
            <FileCheck2 className="h-3.5 w-3.5 text-amber-600" />
          </div>
          <p className="mt-1.5 text-xl font-semibold tabular-nums text-slate-900">
            {macroLoading ? '—' : macro?.kpis.pendingVerifications ?? 0}
          </p>
          <p className="mt-1 inline-flex items-center gap-0.5 text-[10px] text-amber-600">
            Review Verification Desk <ArrowUpRight className="h-3 w-3" />
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setIntentFilter('High Intent');
            setPendingOnly(false);
            setPage(1);
            scrollToDirectory();
          }}
          className="group rounded-xl border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-emerald-300"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-medium">High-Intent Students</span>
            <Flame className="h-3.5 w-3.5 text-emerald-600" />
          </div>
          <p className="mt-1.5 text-xl font-semibold tabular-nums text-slate-900">
            {macroLoading ? '—' : macro?.kpis.highIntentStudents ?? 0}
          </p>
          <p className="mt-1 text-[10px] text-emerald-600">Score 65+ · Click to filter</p>
        </button>
      </div>

      {/* Macro View: Most Clicked Across Platform */}
      <section className="space-y-2.5">
        <div className="flex items-center gap-2">
          <MousePointerClick className="h-4 w-4 text-slate-600" />
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Most Clicked Across Platform
          </h3>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <RankedListCard
            title="Universities"
            items={macro?.mostClicked.universities || []}
            emptyText="No university clicks yet"
            accentClass="bg-indigo-500"
          />
          <RankedListCard
            title="Courses"
            items={macro?.mostClicked.courses || []}
            emptyText="No course clicks yet"
            accentClass="bg-sky-500"
          />
          <RankedListCard
            title="Scholarships"
            items={macro?.mostClicked.scholarships || []}
            emptyText="No scholarship clicks yet"
            accentClass="bg-emerald-500"
          />
          <RankedListCard
            title="CTAs & Actions"
            items={macro?.mostClicked.ctas || []}
            emptyText="No CTA clicks yet"
            accentClass="bg-slate-700"
          />
        </div>
      </section>

      {/* Macro View: Top Searches, Applied Filters & Zero-Result Queries */}
      <section className="space-y-2.5">
        <div className="flex items-center gap-2">
          <Search className="h-4 w-4 text-slate-600" />
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Top Student Searches &amp; Demand
          </h3>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <RankedListCard
            title="Top Keywords"
            items={macro?.searches.topKeywords || []}
            emptyText="No search queries yet"
            accentClass="bg-amber-500"
          />
          <RankedListCard
            title="Most Applied Filters"
            items={macro?.searches.topFilters || []}
            emptyText="No filter selections yet"
            accentClass="bg-violet-500"
          />
          <div className="rounded-xl border border-rose-200/80 bg-white p-3.5">
            <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-rose-700">
              <AlertCircle className="h-3.5 w-3.5" />
              Zero-Result Queries
            </h4>
            {(macro?.searches.zeroResultQueries || []).length === 0 ? (
              <p className="py-4 text-center text-[11px] text-slate-400">
                No unmatched queries in this range
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {macro!.searches.zeroResultQueries.map((q) => (
                  <li key={q.label} className="flex items-center justify-between py-1.5 text-xs">
                    <span className="truncate font-medium text-slate-800">“{q.label}”</span>
                    <span className="shrink-0 rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                      {q.count}×
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Macro View: Dwell-Time Hotspots */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3">
          <Clock className="h-4 w-4 text-slate-600" />
          <h3 className="text-xs font-semibold text-slate-900">
            Highest Interest &amp; Dwell-Time Hotspots
          </h3>
        </div>
        {(macro?.dwellHotspots || []).length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-slate-400">
            No dwell-time hotspots recorded yet. Time spent on public pages will appear automatically.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2">Page / Entity</th>
                  <th className="px-4 py-2">Path</th>
                  <th className="px-4 py-2 text-right">Total Time</th>
                  <th className="px-4 py-2 text-right">Avg Time</th>
                  <th className="px-4 py-2 text-right">Repeat Samples</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {macro!.dwellHotspots.map((spot) => (
                  <tr key={`${spot.label}-${spot.pagePath}`} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2 font-medium text-slate-800">{spot.label}</td>
                    <td className="px-4 py-2 text-slate-500">{spot.pagePath}</td>
                    <td className="px-4 py-2 text-right font-semibold text-emerald-700">
                      {formatDwellDuration(spot.totalSeconds)}
                    </td>
                    <td className="px-4 py-2 text-right text-slate-700">
                      {formatDwellDuration(spot.avgSeconds)}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums text-slate-600">{spot.visits}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Micro View Entry: Searchable & Paginated Student Insights Directory */}
      <section ref={directoryRef} className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-xs font-semibold text-slate-900">
              Student Insights Directory
            </h3>
            <p className="text-[11px] text-slate-500">
              {totalItems} student{totalItems === 1 ? '' : 's'} tracked — click any row to open their 360° profile.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search name, email, phone..."
                className="w-52 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none"
              />
            </div>
            <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs">
              <Filter className="h-3 w-3 text-slate-400" />
              <select
                value={intentFilter}
                onChange={(e) => {
                  setIntentFilter(e.target.value as 'All' | StudentIntentLevel);
                  setPage(1);
                }}
                className="bg-transparent text-xs text-slate-700 focus:outline-none"
              >
                <option value="All">All Intent</option>
                <option value="High Intent">High Intent</option>
                <option value="Warm">Warm</option>
                <option value="Exploring">Exploring</option>
              </select>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-medium text-slate-700">
              <input
                type="checkbox"
                checked={pendingOnly}
                onChange={(e) => {
                  setPendingOnly(e.target.checked);
                  setPage(1);
                }}
                className="h-3 w-3 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              Pending Docs
            </label>
          </div>
        </div>

        {studentsError ? (
          <div className="px-4 py-6 text-center text-xs text-rose-600">{studentsError}</div>
        ) : studentsLoading ? (
          <div className="space-y-2 p-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-100" />
            ))}
          </div>
        ) : students.length === 0 ? (
          <div className="px-4 py-10 text-center text-xs text-slate-400">
            No students match the current filter. Activity appears automatically as visitors browse UniKhoj.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2">Student</th>
                  <th className="px-4 py-2">Intent</th>
                  <th className="px-4 py-2 text-right">Score</th>
                  <th className="px-4 py-2">Top Interest</th>
                  <th className="px-4 py-2 text-right">Events</th>
                  <th className="px-4 py-2 text-right">Dwell</th>
                  <th className="px-4 py-2 text-right">Last Active</th>
                  <th className="px-4 py-2 text-right">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((row) => (
                  <tr
                    key={row.studentKey}
                    onClick={() => setSelectedStudentKey(row.studentKey)}
                    className="cursor-pointer hover:bg-slate-50/90"
                  >
                    <td className="px-4 py-2.5">
                      <p className="font-medium text-slate-900">{row.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {row.email || row.phone || row.source}
                      </p>
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-semibold ${INTENT_STYLE_MAP[row.intentLevel]}`}
                      >
                        {row.intentLevel}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-slate-900">
                      {row.interestScore}
                    </td>
                    <td className="max-w-[200px] truncate px-4 py-2.5 text-slate-700">
                      {row.topInterest}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-slate-600">
                      {row.totalEvents}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-slate-700">
                      {formatDwellDuration(row.totalDwellSeconds)}
                    </td>
                    <td className="px-4 py-2.5 text-right text-[11px] text-slate-500">
                      {row.lastActiveAt ? formatRelativeTime(row.lastActiveAt) : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedStudentKey(row.studentKey);
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-50"
                      >
                        View
                        <ArrowUpRight className="h-3 w-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2.5 text-xs text-slate-600">
            <span>
              Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1 || studentsLoading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </button>
              <button
                type="button"
                disabled={page >= totalPages || studentsLoading}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] hover:bg-slate-50 disabled:opacity-40"
              >
                Next <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

export default BehaviorAnalytics;
