import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import {
  FileText,
  Search,
  ChevronLeft,
  ChevronRight,
  Download,
  X,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  RefreshCw,
  ShieldCheck,
  GraduationCap,
  Calendar,
  ExternalLink,
  BarChart3
} from 'lucide-react';
import {
  DOCUMENT_STATUS_OPTIONS,
  DOCUMENT_TYPE_OPTIONS,
  formatExactDateTime,
  formatRelativeTime,
  getDocumentStatusBadgeClass,
  getDocumentTypeBadgeClass,
  sanitizeAdminRedirectUrl,
  type DateFilterPreset,
  type DocumentSubmissionRecord,
  type DocumentVerificationStatus
} from '../../../utils/adminV2.ts';
import type {
  Scholarship,
  SeniorMentor,
  StudentLead,
  University,
  UserProfile
} from '../../../types/index.ts';
import type { AdminAdmissionCase } from '../types.ts';
import { supabase } from '../../../services/supabaseClient.ts';

const VerificationCenter = lazy(() =>
  import('./VerificationCenter.tsx').then((m) => ({ default: m.VerificationCenter }))
);
const AdmissionAssistanceManagement = lazy(() =>
  import('./AdmissionAssistanceManagement.tsx').then((m) => ({ default: m.AdmissionAssistanceManagement }))
);

interface DocumentVerificationDeskProps {
  adminToken: string | null;
  universities: University[];
  scholarships: Scholarship[];
  mentors: SeniorMentor[];
  leads: StudentLead[];
  students: UserProfile[];
  admissions: AdminAdmissionCase[];
  onUpdateUniversity: (u: University) => void;
  onUpdateScholarship: (s: Scholarship) => void;
  onUpdateAdmission: (id: string, updates: Partial<AdminAdmissionCase>) => Promise<boolean>;
  onCreateAdmission: (admission: Partial<AdminAdmissionCase>) => Promise<boolean>;
  onVerificationSynced: () => void;
  onViewAnalytics?: (studentKey: string) => void;
  onToast: (message: string, type?: 'success' | 'error') => void;
}

type DeskTab = 'documents' | 'entities' | 'admissions';

export const DocumentVerificationDesk: React.FC<DocumentVerificationDeskProps> = ({
  adminToken,
  universities,
  scholarships,
  mentors,
  leads,
  students,
  admissions,
  onUpdateUniversity,
  onUpdateScholarship,
  onUpdateAdmission,
  onCreateAdmission,
  onVerificationSynced,
  onViewAnalytics,
  onToast
}) => {
  const [deskTab, setDeskTab] = useState<DeskTab>('documents');
  const [documents, setDocuments] = useState<DocumentSubmissionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [counts, setCounts] = useState({ all: 0, pending: 0, verified: 0, reupload: 0, rejected: 0 });

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [typeFilter, setTypeFilter] = useState<string>('All');
  const [datePreset, setDatePreset] = useState<DateFilterPreset>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Preview Drawer
  const [selectedDoc, setSelectedDoc] = useState<DocumentSubmissionRecord | null>(null);
  const [remarksInput, setRemarksInput] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const authHeaders = useCallback((): Record<string, string> => {
    const headers: Record<string, string> = {};
    if (adminToken) headers['x-admin-token'] = adminToken;
    return headers;
  }, [adminToken]);

  const fetchDocuments = useCallback(
    async (opts?: { pageOverride?: number; deepLinkDocId?: string }) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        params.set('page', String(opts?.pageOverride ?? page));
        params.set('limit', '20');
        if (statusFilter !== 'All') params.set('status', statusFilter);
        if (typeFilter !== 'All') params.set('documentType', typeFilter);
        if (datePreset !== 'all') params.set('datePreset', datePreset);
        if (datePreset === 'custom') {
          if (dateFrom) params.set('dateFrom', dateFrom);
          if (dateTo) params.set('dateTo', dateTo);
        }
        if (searchQuery.trim()) params.set('search', searchQuery.trim());
        if (opts?.deepLinkDocId) params.set('doc_id', opts.deepLinkDocId);

        const res = await fetch(`/api/admin/documents?${params.toString()}`, {
          credentials: 'include',
          cache: 'no-store',
          headers: authHeaders()
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.success) {
          const rows: DocumentSubmissionRecord[] = Array.isArray(data.documents) ? data.documents : [];
          if (opts?.deepLinkDocId && rows.length > 0) {
            setSelectedDoc(rows[0]);
            setRemarksInput(rows[0].admin_remarks || '');
          } else if (!opts?.deepLinkDocId) {
            setDocuments(rows);
            setPage(data.page || 1);
            setTotalPages(data.totalPages || 1);
            setTotalItems(data.totalItems || 0);
            if (data.counts) setCounts(data.counts);
          }
        }
      } catch {
        onToast('Could not load document submissions', 'error');
      } finally {
        setLoading(false);
      }
    },
    [adminToken, authHeaders, dateFrom, datePreset, dateTo, onToast, page, searchQuery, statusFilter, typeFilter]
  );

  // Debounce search input
  useEffect(() => {
    const t = window.setTimeout(() => {
      setPage(1);
      setSearchQuery(searchInput);
    }, 280);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    void fetchDocuments();
  }, [fetchDocuments]);

  // Deep-link ?doc_id={id} auto-open
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const deepDocId = params.get('doc_id');
    if (deepDocId) {
      setDeskTab('documents');
      void fetchDocuments({ deepLinkDocId: deepDocId });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Optional Supabase Realtime subscription (safely unsubscribed on unmount)
  useEffect(() => {
    if (!supabase) return;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    try {
      const topic = `admin_doc_submissions_rt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      channel = supabase
        .channel(topic)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'document_submissions' },
          () => {
            void fetchDocuments();
          }
        )
        .subscribe();
    } catch {
      // ignore if realtime unavailable
    }

    return () => {
      if (channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [fetchDocuments]);

  const handleOpenDrawer = (doc: DocumentSubmissionRecord) => {
    setSelectedDoc(doc);
    setRemarksInput(doc.admin_remarks || '');
  };

  const handleUpdateStatus = async (status: DocumentVerificationStatus) => {
    if (!selectedDoc) return;
    setUpdatingStatus(true);
    try {
      const res = await fetch(`/api/admin/documents/${encodeURIComponent(selectedDoc.id)}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders()
        },
        body: JSON.stringify({
          status,
          admin_remarks: remarksInput.trim()
        })
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.document) {
        const updated = data.document as DocumentSubmissionRecord;
        setSelectedDoc(updated);
        setDocuments((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
        onToast(`Document marked "${status}". Alerts queued.`);
        onVerificationSynced();
      } else {
        onToast(data?.error || 'Failed to update status', 'error');
      }
    } catch {
      onToast('Network error while updating status', 'error');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const isPreviewImage = (doc: DocumentSubmissionRecord) =>
    (doc.mime_type || '').startsWith('image/') ||
    /\.(png|jpe?g|webp|gif)(\?|$)/i.test(doc.file_url || doc.file_name || '');

  const isPreviewPdf = (doc: DocumentSubmissionRecord) =>
    doc.mime_type === 'application/pdf' || /\.pdf(\?|$)/i.test(doc.file_url || doc.file_name || '');

  const safeDocUrl = (url?: string | null) => sanitizeAdminRedirectUrl(url || '');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-slate-900">Verification Desk</h2>
          <p className="text-xs text-slate-500">
            Track submitted student documents with exact UTC-to-local timestamps, inline previews, and instant status alerts.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void fetchDocuments()}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {/* Desk Sub-tabs */}
      <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1">
        <button
          type="button"
          onClick={() => setDeskTab('documents')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
            deskTab === 'documents' ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          Student Documents
          {counts.pending > 0 && (
            <span className="ml-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-semibold">
              {counts.pending}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setDeskTab('entities')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
            deskTab === 'entities' ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          Campus & Scholarship Checks
        </button>
        <button
          type="button"
          onClick={() => setDeskTab('admissions')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
            deskTab === 'admissions' ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <GraduationCap className="w-3.5 h-3.5" />
          Admissions Queue ({admissions.length})
        </button>
      </div>

      {deskTab === 'documents' && (
        <div className="space-y-3">
          {/* Compact KPI pills */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { label: 'Pending Review', val: counts.pending, status: 'Pending Review', tone: 'text-amber-700' },
              { label: 'Verified', val: counts.verified, status: 'Verified', tone: 'text-emerald-700' },
              { label: 'Needs Re-upload', val: counts.reupload, status: 'Needs Re-upload', tone: 'text-orange-700' },
              { label: 'Rejected', val: counts.rejected, status: 'Rejected', tone: 'text-rose-700' }
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  setStatusFilter(statusFilter === item.status ? 'All' : item.status);
                  setPage(1);
                }}
                className={`text-left rounded-xl border p-3 bg-white transition cursor-pointer ${
                  statusFilter === item.status ? 'border-slate-900 ring-1 ring-slate-900/10' : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <p className="text-[11px] text-slate-500 font-medium">{item.label}</p>
                <p className={`text-xl font-semibold tabular-nums mt-0.5 ${item.tone}`}>{item.val}</p>
              </button>
            ))}
          </div>

          {/* Filters Row */}
          <div className="rounded-xl border border-slate-200 bg-white p-3 flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search student, email, university, or file..."
                className="w-full h-8 rounded-lg border border-slate-200 pl-8 pr-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
            </div>

            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by document type"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
            >
              <option value="All">All Types</option>
              {DOCUMENT_TYPE_OPTIONS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by verification status"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
            >
              <option value="All">All Statuses</option>
              {DOCUMENT_STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              {([
                { id: 'all', label: 'All' },
                { id: 'today', label: 'Today' },
                { id: '7d', label: '7d' },
                { id: 'custom', label: 'Custom' }
              ] as Array<{ id: DateFilterPreset; label: string }>).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setDatePreset(p.id);
                    setPage(1);
                  }}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium transition cursor-pointer ${
                    datePreset === p.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {datePreset === 'custom' && (
              <div className="flex items-center gap-1.5 text-xs">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => {
                    setDateFrom(e.target.value);
                    setPage(1);
                  }}
                  className="h-8 rounded-lg border border-slate-200 px-2 text-xs"
                />
                <span className="text-slate-400">–</span>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => {
                    setDateTo(e.target.value);
                    setPage(1);
                  }}
                  className="h-8 rounded-lg border border-slate-200 px-2 text-xs"
                />
              </div>
            )}
          </div>

          {/* Data Table (20 rows/page) */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 px-4 font-medium">Student</th>
                    <th className="py-2.5 px-3 font-medium">University / Course</th>
                    <th className="py-2.5 px-3 font-medium">Document Type</th>
                    <th className="py-2.5 px-3 font-medium">Submitted</th>
                    <th className="py-2.5 px-3 font-medium">Status</th>
                    <th className="py-2.5 px-4 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {loading ? (
                    Array.from({ length: 4 }).map((_, i) => (
                      <tr key={i} className="animate-pulse">
                        <td colSpan={6} className="py-3.5 px-4">
                          <div className="h-4 bg-slate-100 rounded w-full" />
                        </td>
                      </tr>
                    ))
                  ) : documents.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 px-4 text-center text-slate-500">
                        <FileText className="w-6 h-6 text-slate-300 mx-auto mb-2" />
                        <p className="font-medium text-slate-700">No document submissions match these filters</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Student uploads appear here automatically in real time with exact timestamps.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    documents.map((doc) => (
                      <tr key={doc.id} className="hover:bg-slate-50/80 transition">
                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-900">{doc.student_name}</p>
                          <p className="text-[11px] text-slate-500">{doc.email || doc.phone || '—'}</p>
                        </td>
                        <td className="py-3 px-3">
                          <p className="text-slate-800 truncate max-w-[180px]">{doc.university_name}</p>
                          <p className="text-[11px] text-slate-500 truncate max-w-[180px]">{doc.course_name}</p>
                        </td>
                        <td className="py-3 px-3">
                          <span className={`inline-flex px-2 py-0.5 rounded-md border text-[11px] font-medium ${getDocumentTypeBadgeClass(doc.document_type)}`}>
                            {doc.document_type}
                          </span>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <p className="text-slate-800 tabular-nums">{formatExactDateTime(doc.submitted_at)}</p>
                          <p className="text-[11px] text-slate-400">{formatRelativeTime(doc.submitted_at)}</p>
                        </td>
                        <td className="py-3 px-3">
                          <span className={`inline-flex px-2 py-0.5 rounded-md border text-[11px] font-medium ${getDocumentStatusBadgeClass(doc.status)}`}>
                            {doc.status}
                          </span>
                          {doc.verified_at && (
                            <p className="text-[10px] text-slate-400 mt-0.5">{formatExactDateTime(doc.verified_at)}</p>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleOpenDrawer(doc)}
                            className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md bg-slate-900 text-white text-[11px] font-medium hover:bg-slate-800 transition cursor-pointer"
                          >
                            Review
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50/60 flex items-center justify-between text-[11px] text-slate-600">
              <span>
                Showing {documents.length} of {totalItems} submissions (20/page)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-1 rounded border border-slate-200 bg-white disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="px-2 tabular-nums">
                  {page} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="p-1 rounded border border-slate-200 bg-white disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {deskTab === 'entities' && (
        <Suspense fallback={<div className="h-64 rounded-xl border border-slate-200 bg-white animate-pulse" />}>
          <VerificationCenter
            universities={universities}
            scholarships={scholarships}
            mentors={mentors}
            leads={leads}
            students={students}
            onUpdateUniversity={onUpdateUniversity}
            onUpdateScholarship={onUpdateScholarship}
            onVerificationSynced={onVerificationSynced}
            canEdit={true}
          />
        </Suspense>
      )}

      {deskTab === 'admissions' && (
        <Suspense fallback={<div className="h-64 rounded-xl border border-slate-200 bg-white animate-pulse" />}>
          <AdmissionAssistanceManagement
            admissions={admissions}
            universities={universities}
            onUpdateAdmission={onUpdateAdmission}
            onCreateAdmission={onCreateAdmission}
            canEdit={true}
          />
        </Suspense>
      )}

      {/* Slide-Over Document Preview Drawer */}
      {selectedDoc && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-[2px]">
          <div className="w-full max-w-xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">{selectedDoc.student_name}</p>
                <p className="text-[11px] text-slate-500 truncate">
                  {selectedDoc.document_type} • {selectedDoc.file_name}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {onViewAnalytics && (selectedDoc.email || selectedDoc.phone) && (
                  <button
                    type="button"
                    onClick={() => {
                      const cleanEmail = String(selectedDoc.email || '').trim().toLowerCase();
                      const digits = String(selectedDoc.phone || '').replace(/\D/g, '');
                      const phone10 = digits.length > 10 ? digits.slice(-10) : digits;
                      const key = phone10 ? `ph:${phone10}` : `em:${cleanEmail}`;
                      onViewAnalytics(key);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                    title="Open Student Analytics Profile"
                  >
                    <BarChart3 className="w-3.5 h-3.5" />
                    <span>View Analytics</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedDoc(null)}
                  aria-label="Close document preview"
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Metadata Grid */}
              <div className="grid grid-cols-2 gap-3 text-xs rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 font-medium">Status</span>
                  <div className="mt-1">
                    <span className={`inline-flex px-2 py-0.5 rounded-md border text-[11px] font-medium ${getDocumentStatusBadgeClass(selectedDoc.status)}`}>
                      {selectedDoc.status}
                    </span>
                  </div>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 font-medium">Submitted At</span>
                  <p className="mt-1 text-slate-800 font-medium tabular-nums">{formatExactDateTime(selectedDoc.submitted_at)}</p>
                  <p className="text-[10px] text-slate-400">{formatRelativeTime(selectedDoc.submitted_at)}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 font-medium">University</span>
                  <p className="mt-0.5 text-slate-800">{selectedDoc.university_name}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 font-medium">Course</span>
                  <p className="mt-0.5 text-slate-800">{selectedDoc.course_name}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 font-medium">Contact</span>
                  <p className="mt-0.5 text-slate-800">{selectedDoc.phone || '—'}</p>
                  <p className="text-[11px] text-slate-500">{selectedDoc.email || '—'}</p>
                </div>
                {selectedDoc.verified_at && (
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-slate-400 font-medium">Verified At</span>
                    <p className="mt-0.5 text-emerald-700 font-medium tabular-nums">{formatExactDateTime(selectedDoc.verified_at)}</p>
                  </div>
                )}
              </div>

              {/* Inline Document Preview */}
              <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-950/5">
                <div className="px-3.5 py-2 border-b border-slate-200 bg-white flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700 truncate">{selectedDoc.file_name}</span>
                  {safeDocUrl(selectedDoc.file_url) && (
                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={safeDocUrl(selectedDoc.file_url)}
                        download={selectedDoc.file_name}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-700 hover:text-slate-950"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download
                      </a>
                      <a
                        href={safeDocUrl(selectedDoc.file_url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:text-indigo-800"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Open
                      </a>
                    </div>
                  )}
                </div>

                <div className="min-h-[280px] flex items-center justify-center p-2">
                  {safeDocUrl(selectedDoc.file_url) ? (
                    isPreviewImage(selectedDoc) ? (
                      <img
                        src={safeDocUrl(selectedDoc.file_url)}
                        alt={selectedDoc.file_name}
                        className="max-h-[420px] w-auto rounded-lg object-contain"
                      />
                    ) : isPreviewPdf(selectedDoc) ? (
                      <iframe
                        src={safeDocUrl(selectedDoc.file_url)}
                        title={selectedDoc.file_name}
                        className="w-full h-[420px] rounded-lg border-0 bg-white"
                      />
                    ) : (
                      <div className="text-center p-6 text-xs text-slate-500">
                        <FileText className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                        <p>Preview unavailable for this file format. Use Download above.</p>
                      </div>
                    )
                  ) : (
                    <p className="text-xs text-rose-600">Invalid document URL.</p>
                  )}
                </div>
              </div>

              {/* Admin Remarks */}
              <div className="space-y-1.5">
                <label htmlFor="doc-admin-remarks" className="block text-xs font-medium text-slate-700">
                  Admin Remarks (included in student email alert)
                </label>
                <textarea
                  id="doc-admin-remarks"
                  rows={3}
                  value={remarksInput}
                  onChange={(e) => setRemarksInput(e.target.value)}
                  placeholder="Optional note, e.g., clearer scan required or verified against original transcript..."
                  className="w-full rounded-xl border border-slate-200 p-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                />
              </div>
            </div>

            {/* Action Buttons */}
            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/70 grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={updatingStatus}
                onClick={() => void handleUpdateStatus('Verified')}
                className="h-9 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                {updatingStatus ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                Verify
              </button>
              <button
                type="button"
                disabled={updatingStatus}
                onClick={() => void handleUpdateStatus('Needs Re-upload')}
                className="h-9 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                Re-upload
              </button>
              <button
                type="button"
                disabled={updatingStatus}
                onClick={() => void handleUpdateStatus('Rejected')}
                className="h-9 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" />
                Reject
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
