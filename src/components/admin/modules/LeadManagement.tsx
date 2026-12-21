import React, { useMemo, useState } from 'react';
import {
  Search,
  Download,
  Plus,
  RefreshCw,
  MessageCircle,
  Phone,
  ShieldCheck,
  Trash2,
  Eye,
  BarChart3,
  Sparkles,
  CheckSquare,
  Square,
  MousePointerClick,
  Users,
  GraduationCap,
  FileCheck2,
  FileText,
  TrendingUp,
  ChevronDown,
  ChevronUp,
  AlertCircle
} from 'lucide-react';
import { LeadStatus, UserAccount } from '../../../types/index.ts';
import { StudentMasterProfile } from '../../../utils/studentMasterCrm.ts';
import { AdminAdmissionCase } from '../types.ts';
import { getAdminToStudentWhatsAppUrl, getStudentCallUrl } from '../../../config/business.ts';
import {
  INLINE_APPLICATION_STATUSES,
  computeOverallCrmAnalytics,
  getPerLeadLiveInterests,
  type OverallCrmAnalyticsSummary,
  type StudentActivityLogEntry,
  type LeadContactStatus
} from '../../../utils/liveCrmAnalytics.ts';

interface LeadManagementProps {
  leads: StudentMasterProfile[];
  registeredStudents?: UserAccount[];
  admissions?: AdminAdmissionCase[];
  activityEvents?: StudentActivityLogEntry[];
  crmAnalytics?: OverallCrmAnalyticsSummary | null;
  onSelectLead: (lead: StudentMasterProfile) => void;
  onViewAnalytics?: (lead: StudentMasterProfile) => void;
  onInlineUpdateLead: (
    leadId: string,
    patch: {
      leadStatus?: LeadStatus;
      contactStatus?: LeadContactStatus;
      verificationStatus?: 'Unverified' | 'Verified';
    }
  ) => Promise<boolean>;
  onOpenNewLeadModal: () => void;
  onExportCsv: () => void;
  onBulkAction: (action: 'update_status' | 'assign_staff' | 'delete', leadIds: string[], extra?: any) => Promise<boolean>;
  onDeleteSingle: (id: string) => Promise<boolean>;
  canEdit: boolean;
  canDelete: boolean;
  canExport: boolean;
  onRefresh: () => void;
}

const getStatusTone = (status?: string) => {
  switch (status) {
    case 'Admitted':
    case 'Enrolled':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'Verified':
    case 'Applied':
    case 'Offer Letter Issued':
      return 'bg-blue-50 text-blue-800 border-blue-200';
    case 'Contacted':
    case 'Counseling Scheduled':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'Archived':
      return 'bg-slate-100 text-slate-600 border-slate-200';
    default:
      return 'bg-orange-50 text-orange-800 border-orange-200';
  }
};

const formatRelativeLastActive = (iso?: string, daysInactive?: number): string => {
  if (!iso) return 'Recent';
  if (typeof daysInactive === 'number') {
    if (daysInactive === 0) return 'Active today';
    if (daysInactive === 1) return '1d ago';
    return `${daysInactive}d inactive`;
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Recent';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

export const LeadManagement: React.FC<LeadManagementProps> = ({
  leads,
  registeredStudents = [],
  admissions = [],
  activityEvents = [],
  crmAnalytics,
  onSelectLead,
  onViewAnalytics,
  onInlineUpdateLead,
  onOpenNewLeadModal,
  onExportCsv,
  onBulkAction,
  onDeleteSingle,
  canEdit,
  canDelete,
  canExport,
  onRefresh
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceTab, setSourceTab] = useState<'all' | 'unimatch' | 'admission' | 'scholarship' | 'mentor'>('all');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showAnalyticsOverview, setShowAnalyticsOverview] = useState(true);

  const analytics = useMemo<OverallCrmAnalyticsSummary>(() => {
    if (crmAnalytics) return crmAnalytics;
    return computeOverallCrmAnalytics({
      events: activityEvents,
      leads,
      registeredStudents,
      admissions
    });
  }, [crmAnalytics, activityEvents, leads, registeredStudents, admissions]);

  const counts = useMemo(() => {
    const uniMatchLeadCount = leads.filter((l) =>
      String(l.inquiryCategory || l.sourcePage || '').toLowerCase().includes('unimatch')
    ).length;
    const uniMatchEventCount = activityEvents.filter((e) => e.eventType === 'unimatch_submit').length;
    const uniMatch = Math.max(uniMatchLeadCount, uniMatchEventCount);
    const admission = leads.filter((l) =>
      String(l.inquiryCategory || '').toLowerCase().includes('admission')
    ).length;
    const scholarship = leads.filter(
      (l) =>
        String(l.inquiryCategory || '').toLowerCase().includes('scholarship') ||
        String(l.inquiryCategory || '').toLowerCase().includes('compex')
    ).length;
    const verified = leads.filter(
      (l) => l.verificationStatus === 'Verified' || l.leadStatus === 'Verified' || l.isProfileVerified
    ).length;
    return { total: leads.length, uniMatch, admission, scholarship, verified };
  }, [leads, activityEvents]);

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leads.filter((lead) => {
      const cat = String(lead.inquiryCategory || lead.sourcePage || '').toLowerCase();
      if (sourceTab === 'unimatch' && !cat.includes('unimatch')) return false;
      if (sourceTab === 'admission' && !cat.includes('admission')) return false;
      if (sourceTab === 'scholarship' && !cat.includes('scholarship') && !cat.includes('compex')) return false;
      if (sourceTab === 'mentor' && !cat.includes('ambassador') && !cat.includes('mentor')) return false;

      if (statusFilter !== 'All' && lead.leadStatus !== statusFilter) return false;

      if (!q) return true;
      return (
        lead.studentName.toLowerCase().includes(q) ||
        (lead.phone || '').toLowerCase().includes(q) ||
        (lead.email || '').toLowerCase().includes(q) ||
        (lead.interestedUniversity || '').toLowerCase().includes(q) ||
        (lead.course || '').toLowerCase().includes(q) ||
        (lead.cityNepal || '').toLowerCase().includes(q) ||
        lead.id.toLowerCase().includes(q)
      );
    });
  }, [leads, searchQuery, sourceTab, statusFilter]);

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredLeads.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredLeads.map((l) => l.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleRefreshClick = async () => {
    setIsRefreshing(true);
    await onRefresh();
    setTimeout(() => setIsRefreshing(false), 350);
  };

  const handleBulkStatus = async (status: LeadStatus) => {
    if (selectedIds.length === 0) return;
    await onBulkAction('update_status', selectedIds, { newStatus: status });
    setSelectedIds([]);
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    await onBulkAction('delete', selectedIds);
    setSelectedIds([]);
  };

  return (
    <div data-testid="admin-leads-root" className="space-y-4">
      {/* Executive Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Student & Lead CRM
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Deduplicated student profiles, live document & portal tracking, drop-off signals, and 1-click outreach.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowAnalyticsOverview((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 transition-colors whitespace-nowrap shrink-0"
          >
            <TrendingUp className="w-3.5 h-3.5 text-slate-500" />
            <span>Analytics</span>
            {showAnalyticsOverview ? (
              <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            )}
          </button>
          <button
            type="button"
            onClick={handleRefreshClick}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-orange-600' : ''}`} />
            <span>Sync</span>
          </button>
          {canExport && (
            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          )}
          {canEdit && (
            <button
              type="button"
              onClick={onOpenNewLeadModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold shadow-xs transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Lead</span>
            </button>
          )}
        </div>
      </div>

      {/* Compact Structured Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200/80 rounded-xl p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Unique Students</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
            {counts.total}
          </div>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-xl p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>UniMatch Runs</span>
            <Sparkles className="w-4 h-4 text-orange-500" />
          </div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
            {counts.uniMatch}
          </div>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-xl p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Admission Inquiries</span>
            <GraduationCap className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
            {counts.admission}
          </div>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-xl p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Verified Students</span>
            <FileCheck2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
            {counts.verified}
          </div>
        </div>
      </div>

      {/* Overall CRM Analytics Dashboard */}
      {showAnalyticsOverview && (
        <section
          data-testid="crm-analytics-overview"
          className="grid grid-cols-1 lg:grid-cols-3 gap-3"
        >
          {/* 1. TOP STUDENT INTERESTS */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <MousePointerClick className="w-3.5 h-3.5 text-blue-600" />
                <span>Top Student Interests</span>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-slate-400">
                {activityEvents.length} events
              </span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Universities
                </div>
                {analytics.topInterests.universities.length > 0 ? (
                  <div className="space-y-1">
                    {analytics.topInterests.universities.slice(0, 3).map((item) => (
                      <div key={item.name} className="flex items-center justify-between gap-2">
                        <span className="text-slate-700 font-medium truncate">{item.name}</span>
                        <span className="font-mono tabular-nums text-[11px] font-bold text-slate-900 shrink-0">
                          {item.count}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-400">No university views logged yet.</p>
                )}
              </div>

              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Courses / Streams
                </div>
                {analytics.topInterests.courses.length > 0 ? (
                  <div className="space-y-1">
                    {analytics.topInterests.courses.slice(0, 3).map((item) => (
                      <div key={item.name} className="flex items-center justify-between gap-2">
                        <span className="text-slate-700 font-medium truncate">{item.name}</span>
                        <span className="font-mono tabular-nums text-[11px] font-bold text-slate-900 shrink-0">
                          {item.count}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-400">No course interactions logged yet.</p>
                )}
              </div>

              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Top Features
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {analytics.topInterests.features.slice(0, 3).map((feat) => (
                    <span
                      key={feat.name}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200 text-[11px] text-slate-700 font-medium"
                    >
                      <span className="truncate max-w-[120px]">{feat.name}</span>
                      <span className="font-mono tabular-nums text-slate-500">· {feat.count}</span>
                    </span>
                  ))}
                  {analytics.topInterests.features.length === 0 && (
                    <span className="text-[11px] text-slate-400">Tracking active</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* 2. DOCUMENT ANALYTICS */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <FileText className="w-3.5 h-3.5 text-orange-600" />
                <span>Document Analytics</span>
              </div>
              <span className="text-[11px] font-mono tabular-nums font-bold text-slate-900">
                {analytics.documentAnalytics.totalDocumentActions} total
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1.5 text-center">
              <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                <div className="text-sm font-extrabold text-slate-900 font-mono tabular-nums">
                  {analytics.documentAnalytics.totalDocumentsUnlocked}
                </div>
                <div className="text-[10px] text-slate-500 font-medium">Unlocked</div>
              </div>
              <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                <div className="text-sm font-extrabold text-slate-900 font-mono tabular-nums">
                  {analytics.documentAnalytics.totalDocumentsDownloaded}
                </div>
                <div className="text-[10px] text-slate-500 font-medium">Downloaded</div>
              </div>
              <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                <div className="text-sm font-extrabold text-slate-900 font-mono tabular-nums">
                  {analytics.documentAnalytics.totalDocumentsViewed}
                </div>
                <div className="text-[10px] text-slate-500 font-medium">Viewed</div>
              </div>
              <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                <div className="text-sm font-extrabold text-slate-900 font-mono tabular-nums">
                  {analytics.documentAnalytics.totalDocumentsUploaded}
                </div>
                <div className="text-[10px] text-slate-500 font-medium">Uploaded</div>
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-600 font-medium">Drop-off before doc upload</span>
                <span className="font-mono tabular-nums font-bold text-amber-700">
                  {analytics.documentAnalytics.dropOffBeforeDocUploadPercent}%
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full bg-amber-500 rounded-full transition-all"
                  style={{ width: `${analytics.documentAnalytics.dropOffBeforeDocUploadPercent}%` }}
                />
              </div>
            </div>

            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Top Requested Docs
              </div>
              {analytics.documentAnalytics.topRequestedDocuments.length > 0 ? (
                <div className="space-y-1 text-xs">
                  {analytics.documentAnalytics.topRequestedDocuments.slice(0, 2).map((doc) => (
                    <div key={doc.name} className="flex items-center justify-between gap-2">
                      <span className="text-slate-700 truncate">{doc.name}</span>
                      <span className="font-mono tabular-nums text-[11px] font-bold text-slate-900">
                        {doc.count}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-slate-400">No document downloads/uploads recorded yet.</p>
              )}
            </div>
          </div>

          {/* 3. FUNNEL & ENGAGEMENT METRICS */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                <span>Funnel & Engagement</span>
              </div>
              <span className="text-[11px] font-mono tabular-nums font-bold text-emerald-700">
                {analytics.funnelMetrics.profileVerificationRate}% verified
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px] bg-slate-50 border border-slate-100 rounded-lg px-2.5 py-1.5">
              <span>
                <strong className="font-mono tabular-nums text-emerald-700">
                  {analytics.funnelMetrics.activeStudents}
                </strong>{' '}
                <span className="text-slate-600">active (7d)</span>
              </span>
              <span className="text-slate-300">·</span>
              <span>
                <strong className="font-mono tabular-nums text-slate-700">
                  {analytics.funnelMetrics.inactiveStudents}
                </strong>{' '}
                <span className="text-slate-500">inactive</span>
              </span>
            </div>

            <div className="space-y-1.5">
              {analytics.funnelMetrics.stages.map((stage) => (
                <div key={stage.key} className="space-y-0.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-700 font-medium">{stage.label}</span>
                    <span className="font-mono tabular-nums text-slate-600">
                      <strong className="text-slate-900">{stage.count}</strong> ({stage.percent}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-slate-900 rounded-full transition-all"
                      style={{ width: `${stage.percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="flex-1 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student name, phone, email, course, university, or city..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-400/50"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="sm:w-48 py-2 px-3 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 font-semibold"
          >
            <option value="All">All Statuses</option>
            {INLINE_APPLICATION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
            <option value="Enrolled">Enrolled</option>
            <option value="Archived">Archived</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: 'all', label: `All (${counts.total})` },
                { id: 'unimatch', label: `UniMatch (${counts.uniMatch})` },
                { id: 'admission', label: `Admission Inquiries (${counts.admission})` },
                { id: 'scholarship', label: `Scholarships (${counts.scholarship})` },
                { id: 'mentor', label: 'Senior Connect' }
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSourceTab(t.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  sourceTab === t.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {selectedIds.length > 0 && canEdit && (
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-mono font-bold text-slate-600">
                {selectedIds.length} selected
              </span>
              <button
                type="button"
                onClick={() => void handleBulkStatus('Verified')}
                className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 whitespace-nowrap"
              >
                Mark Verified
              </button>
              <button
                type="button"
                onClick={() => void handleBulkStatus('Contacted')}
                className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 whitespace-nowrap"
              >
                Mark Contacted
              </button>
              {canDelete && (
                <button
                  type="button"
                  onClick={() => void handleBulkDelete()}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 whitespace-nowrap"
                >
                  Delete
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Unified Deduplicated Student Table */}
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-[11px] font-semibold border-b border-slate-200/80">
                <th className="py-3 pl-4 pr-2 w-8">
                  <button type="button" onClick={toggleSelectAll} aria-label="Select all leads">
                    {selectedIds.length > 0 && selectedIds.length === filteredLeads.length ? (
                      <CheckSquare className="w-4 h-4 text-orange-600" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400" />
                    )}
                  </button>
                </th>
                <th className="py-3 px-3">Student & Profile</th>
                <th className="py-3 px-3">Marks & Budget</th>
                <th className="py-3 px-3">Course & Universities</th>
                <th className="py-3 px-3">Engagement & Drop-Offs</th>
                <th className="py-3 px-3">Status & Verify</th>
                <th className="py-3 px-4 text-right">Direct Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLeads.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    No student profiles match this filter.
                  </td>
                </tr>
              ) : (
                filteredLeads.map((lead) => {
                  const isSelected = selectedIds.includes(lead.id);
                  const isVerified =
                    lead.verificationStatus === 'Verified' ||
                    lead.leadStatus === 'Verified' ||
                    lead.isProfileVerified;
                  const liveInterests = getPerLeadLiveInterests(lead, activityEvents);
                  const waUrl = getAdminToStudentWhatsAppUrl({
                    studentPhone: lead.phone,
                    studentName: lead.studentName,
                    targetUniversity: lead.interestedUniversity,
                    targetCourse: lead.course
                  });
                  const callUrl = getStudentCallUrl(lead.phone);
                  const statusOptions = Array.from(
                    new Set([...INLINE_APPLICATION_STATUSES, lead.leadStatus || 'New'])
                  );
                  const hasRealLead = lead.allLeadIds && lead.allLeadIds.length > 0;

                  return (
                    <tr
                      key={lead.id}
                      data-testid={`lead-crm-row-${lead.id}`}
                      className={`hover:bg-slate-50/80 transition-colors ${isSelected ? 'bg-orange-50/40' : ''}`}
                    >
                      <td className="py-3 pl-4 pr-2 align-top">
                        <button
                          type="button"
                          onClick={() => toggleSelectOne(lead.id)}
                          aria-label={`Select ${lead.studentName}`}
                          className="mt-0.5"
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-orange-600" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-300" />
                          )}
                        </button>
                      </td>

                      <td className="py-3 px-3 align-top">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => onSelectLead(lead)}
                            data-testid={`lead-open-drawer-${lead.id}`}
                            className="font-bold text-slate-900 hover:text-orange-600 text-left"
                          >
                            {lead.studentName}
                          </button>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums font-semibold ${
                              lead.profileCompletionPct === 100
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {lead.profileCompletionPct}%
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-600 font-mono tabular-nums mt-0.5">
                          {lead.displayPhone || lead.phone}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-slate-500">{lead.inquiryCategory}</span>
                          {lead.additionalInquiriesCount > 0 && (
                            <>
                              <span>·</span>
                              <span className="text-slate-500 font-mono tabular-nums whitespace-nowrap">
                                +{lead.additionalInquiriesCount} more
                              </span>
                            </>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-3 align-top">
                        <div className="font-mono tabular-nums font-bold text-slate-800">
                          {lead.academicDetails?.marksPercentage
                            ? `${lead.academicDetails.marksPercentage}%`
                            : '—'}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[140px]">
                          {lead.academicDetails?.currentQualification || 'Not added'}
                        </div>
                        <div className="text-[11px] font-semibold text-emerald-700 mt-0.5">
                          {lead.budget || 'Standard SAARC'}
                        </div>
                      </td>

                      <td className="py-3 px-3 align-top">
                        <div className="font-semibold text-slate-800 truncate max-w-[190px]">
                          {lead.course || 'Exploring Programs'}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[190px]">
                          {(lead.targetUniversitiesList && lead.targetUniversitiesList.length > 0
                            ? lead.targetUniversitiesList.slice(0, 2).join(', ')
                            : lead.interestedUniversity) || 'Exploring'}
                        </div>
                      </td>

                      <td className="py-3 px-3 align-top">
                        <button
                          type="button"
                          onClick={() => onSelectLead(lead)}
                          className="text-left group space-y-1 min-w-[140px]"
                        >
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 text-[10px] font-bold font-mono tabular-nums whitespace-nowrap">
                              {lead.engagementScore}/100
                            </span>
                            <span className="text-[10px] font-mono tabular-nums text-slate-500 whitespace-nowrap">
                              {lead.documentsInteractedCount} {lead.documentsInteractedCount === 1 ? 'doc' : 'docs'}
                            </span>
                            {liveInterests.totalClicks > 0 && (
                              <span className="text-[10px] font-mono tabular-nums text-blue-700 font-semibold whitespace-nowrap">
                                {liveInterests.totalClicks} {liveInterests.totalClicks === 1 ? 'click' : 'clicks'}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap text-[10px]">
                            <span className={`whitespace-nowrap ${lead.daysInactive >= 7 ? 'text-amber-700 font-semibold' : 'text-slate-400'}`}>
                              {formatRelativeLastActive(lead.lastActiveAt, lead.daysInactive)}
                            </span>
                            {lead.missingActions.length > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-amber-700 font-medium whitespace-nowrap">
                                · <AlertCircle className="w-2.5 h-2.5 shrink-0" /> {lead.missingActions.length} missing
                              </span>
                            )}
                          </div>
                        </button>
                      </td>

                      <td className="py-3 px-3 align-top">
                        <div className="flex flex-col gap-1.5 items-start">
                          <select
                            aria-label={`Lead status for ${lead.studentName}`}
                            disabled={!canEdit || savingId === lead.id}
                            value={lead.leadStatus || 'New'}
                            onChange={async (e) => {
                              setSavingId(lead.id);
                              await onInlineUpdateLead(lead.id, {
                                leadStatus: e.target.value as LeadStatus
                              });
                              setSavingId(null);
                            }}
                            className={`py-1 px-2 rounded-lg text-[11px] font-semibold border cursor-pointer focus:outline-none ${getStatusTone(
                              lead.leadStatus
                            )}`}
                          >
                            {statusOptions.map((st) => (
                              <option key={st} value={st} className="bg-white text-slate-900">
                                {st}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            disabled={!canEdit || savingId === lead.id}
                            onClick={async () => {
                              setSavingId(lead.id);
                              await onInlineUpdateLead(lead.id, {
                                verificationStatus: isVerified ? 'Unverified' : 'Verified'
                              });
                              setSavingId(null);
                            }}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border transition-colors whitespace-nowrap ${
                              isVerified
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-white text-slate-500 border-slate-200 hover:border-emerald-300 hover:text-emerald-700'
                            }`}
                          >
                            <ShieldCheck className="w-3 h-3" />
                            <span>{isVerified ? 'Verified' : 'Verify'}</span>
                          </button>
                        </div>
                      </td>

                      <td className="py-3 px-4 text-right align-top">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            data-testid={`lead-wa-btn-${lead.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors whitespace-nowrap shrink-0"
                            title={`Direct WhatsApp ${lead.studentName}`}
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>WhatsApp</span>
                          </a>
                          <a
                            href={callUrl}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 border border-slate-200 transition-colors"
                            title={`Call ${lead.studentName}`}
                          >
                            <Phone className="w-3.5 h-3.5" />
                          </a>
                          <button
                            type="button"
                            onClick={() => onSelectLead(lead)}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                            title="Inspect Quick Summary & Full Activity Log"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {onViewAnalytics && (
                            <button
                              type="button"
                              onClick={() => onViewAnalytics(lead)}
                              className="p-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/70 transition-colors"
                              title="View Analytics"
                            >
                              <BarChart3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canDelete && hasRealLead && (
                            <button
                              type="button"
                              onClick={() => void onDeleteSingle(lead.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                              title="Delete Lead"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
