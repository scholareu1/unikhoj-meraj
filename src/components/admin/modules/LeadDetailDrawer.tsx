import React, { useMemo, useState } from 'react';
import {
  X,
  Phone,
  Mail,
  MapPin,
  GraduationCap,
  Building2,
  MessageSquare,
  MessageCircle,
  Send,
  FileCheck2,
  Save,
  ShieldCheck,
  Clock,
  CheckCircle2,
  RefreshCw,
  AlertCircle,
  Activity,
  LayoutList
} from 'lucide-react';
import { StudentLead, LeadStatus } from '../../../types/index.ts';
import { StudentMasterProfile } from '../../../utils/studentMasterCrm.ts';
import { getAdminToStudentWhatsAppUrl, getStudentCallUrl } from '../../../config/business.ts';
import { useUniKhoj } from '../../../context/UniKhojContext.tsx';
import {
  INLINE_APPLICATION_STATUSES,
  LEAD_CONTACT_STATUSES,
  formatActivityEventBadge,
  getPerLeadLiveInterests,
  formatVerificationStamp,
  type StudentActivityLogEntry,
  type LeadContactStatus
} from '../../../utils/liveCrmAnalytics.ts';

interface LeadDetailDrawerProps {
  lead: StudentLead | StudentMasterProfile | null;
  activityEvents?: StudentActivityLogEntry[];
  onClose: () => void;
  onUpdateStatus: (
    id: string,
    status: LeadStatus,
    notes?: string,
    staff?: string,
    followUpDate?: string,
    extra?: { contactStatus?: LeadContactStatus; verificationStatus?: 'Unverified' | 'Verified' }
  ) => Promise<boolean>;
  onRetryEmail: (id: string) => Promise<{ success: boolean; message: string }>;
  onConvertToAdmission: (lead: StudentLead) => void;
  canEdit: boolean;
}

export const LeadDetailDrawer: React.FC<LeadDetailDrawerProps> = ({
  lead,
  activityEvents = [],
  onClose,
  onUpdateStatus,
  onRetryEmail,
  onConvertToAdmission,
  canEdit
}) => {
  const { ensureOwnerSession } = useUniKhoj();
  const [activeDrawerTab, setActiveDrawerTab] = useState<'summary' | 'activity'>('summary');
  const [status, setStatus] = useState<LeadStatus>(lead?.leadStatus || 'New');
  const [contactStatus, setContactStatus] = useState<LeadContactStatus>(
    lead?.contactStatus || 'Pending'
  );
  const [verificationStatus, setVerificationStatus] = useState<'Unverified' | 'Verified'>(
    lead?.verificationStatus === 'Verified' || lead?.leadStatus === 'Verified' ? 'Verified' : 'Unverified'
  );
  const [assignedStaff, setAssignedStaff] = useState(lead?.assignedStaff || 'UniKhoj Owner');
  const [followUpDate, setFollowUpDate] = useState(lead?.followUpDate || '');
  const [newNoteText, setNewNoteText] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isAddingNote, setIsAddingNote] = useState(false);
  const [isRetryingEmail, setIsRetryingEmail] = useState(false);
  const [localNotes, setLocalNotes] = useState<any[]>((lead as any)?.internalNotes || []);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  React.useEffect(() => {
    if (!lead) return;
    setActiveDrawerTab('summary');
    setStatus(lead.leadStatus || 'New');
    setContactStatus(lead.contactStatus || 'Pending');
    setVerificationStatus(
      lead.verificationStatus === 'Verified' || lead.leadStatus === 'Verified' ? 'Verified' : 'Unverified'
    );
    setAssignedStaff(lead.assignedStaff || 'UniKhoj Owner');
    setFollowUpDate(lead.followUpDate || '');
    setLocalNotes((lead as any)?.internalNotes || []);
    setFeedback(null);
  }, [lead]);

  const masterLead = lead as StudentMasterProfile | null;

  const liveInterests = useMemo(() => {
    if (!lead) return null;
    return getPerLeadLiveInterests(lead as StudentMasterProfile, activityEvents);
  }, [lead, activityEvents]);

  const unifiedActivityLog = useMemo(() => {
    if (!lead) return [];
    const seen = new Set<string>();
    const combined: Array<{
      id: string;
      timestamp: string;
      badge: string;
      title: string;
      subtitle: string;
      isMilestone?: boolean;
    }> = [];

    const backendEvents =
      (masterLead?.fullActivityLog && masterLead.fullActivityLog.length > 0
        ? masterLead.fullActivityLog
        : liveInterests?.recentEvents) || [];

    for (const ev of backendEvents) {
      if (!ev || seen.has(ev.id)) continue;
      seen.add(ev.id);
      const metaEntries = Object.entries(ev.metadata || {})
        .filter(([, val]) => val !== undefined && val !== '')
        .slice(0, 3)
        .map(([k, val]) => `${k}: ${String(val)}`);
      combined.push({
        id: ev.id,
        timestamp: ev.timestamp,
        badge: formatActivityEventBadge(ev.eventType),
        title: ev.targetName || 'Portal Activity',
        subtitle: [ev.sourcePage, ...metaEntries].filter(Boolean).join(' · ')
      });
    }

    for (const ms of masterLead?.activityTimeline || []) {
      if (!ms || seen.has(ms.id)) continue;
      seen.add(ms.id);
      combined.push({
        id: ms.id,
        timestamp: ms.timestamp,
        badge: ms.badgeLabel,
        title: ms.title,
        subtitle: ms.subtitle,
        isMilestone: true
      });
    }

    return combined.sort(
      (a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime()
    );
  }, [lead, masterLead, liveInterests]);

  if (!lead) return null;

  const waUrl = getAdminToStudentWhatsAppUrl({
    studentPhone: lead.phone,
    studentName: lead.studentName,
    targetUniversity: lead.interestedUniversity,
    targetCourse: lead.course
  });
  const callUrl = getStudentCallUrl(lead.phone);

  const statusOptions = Array.from(
    new Set([
      ...INLINE_APPLICATION_STATUSES,
      'Qualified',
      'Counseling Scheduled',
      'Documents Received',
      'Offer Letter Issued',
      'Enrolled',
      'Archived',
      lead.leadStatus || 'New'
    ])
  ) as LeadStatus[];

  const profilePct =
    typeof masterLead?.profileCompletionPct === 'number' ? masterLead.profileCompletionPct : 0;
  const isProfileVerified = Boolean(
    masterLead?.isProfileVerified ||
      lead.verificationStatus === 'Verified' ||
      lead.leadStatus === 'Verified'
  );
  const docsCount =
    typeof masterLead?.documentsInteractedCount === 'number'
      ? masterLead.documentsInteractedCount
      : liveInterests?.documentsInteractedCount || 0;
  const engagementScore =
    typeof masterLead?.engagementScore === 'number' ? masterLead.engagementScore : 50;
  const lastActiveIso = masterLead?.lastActiveAt || lead.timestamp;
  const missingActions = masterLead?.missingActions || [];

  const handleSave = async () => {
    setIsSaving(true);
    setFeedback(null);
    const ok = await onUpdateStatus(
      lead.id,
      status,
      lead.followUpNotes,
      assignedStaff,
      followUpDate,
      { contactStatus, verificationStatus }
    );
    setIsSaving(false);
    setFeedback(
      ok
        ? { type: 'success', text: 'Saved application status, contact status, and verification to DB.' }
        : { type: 'error', text: 'Could not save changes. Please retry.' }
    );
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteText.trim()) return;
    setIsAddingNote(true);
    setFeedback(null);
    try {
      const token = await ensureOwnerSession();
      if (!token) {
        setFeedback({ type: 'error', text: 'Owner session unavailable.' });
        return;
      }
      const res = await fetch(`/api/admin/leads/${encodeURIComponent(lead.id)}/notes`, {
        method: 'POST',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          note: newNoteText.trim(),
          author: 'UniKhoj Owner'
        })
      });
      const data = await res.json();
      if (data.success && data.note) {
        setLocalNotes((prev) => [data.note, ...prev]);
        setNewNoteText('');
        setFeedback({ type: 'success', text: 'Counselor note saved.' });
      } else {
        setFeedback({ type: 'error', text: data.error || 'Failed to add note.' });
      }
    } catch {
      setFeedback({ type: 'error', text: 'Network error saving note.' });
    } finally {
      setIsAddingNote(false);
    }
  };

  const handleRetryEmailClick = async () => {
    setIsRetryingEmail(true);
    const result = await onRetryEmail(lead.id);
    setIsRetryingEmail(false);
    setFeedback({ type: result.success ? 'success' : 'error', text: result.message });
  };

  return (
    <div
      data-testid="lead-detail-drawer"
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-xs"
    >
      <div className="w-full max-w-xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col overflow-hidden">
        {/* Top Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-slate-500 flex-wrap">
              <span>{lead.id}</span>
              <span>·</span>
              <span>{lead.inquiryCategory}</span>
              {isProfileVerified && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-sans font-semibold text-[10px]">
                  <ShieldCheck className="w-3 h-3" />
                  Verified
                </span>
              )}
            </div>
            <h2 className="text-lg font-extrabold text-slate-900 mt-0.5 truncate">{lead.studentName}</h2>
            <div className="flex items-center gap-3 text-xs text-slate-600 mt-1 flex-wrap">
              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                <Phone className="w-3.5 h-3.5 text-slate-400" />
                {lead.phone}
              </span>
              {lead.email && (
                <span className="inline-flex items-center gap-1 truncate max-w-[200px]">
                  <Mail className="w-3.5 h-3.5 text-slate-400" />
                  {lead.email}
                </span>
              )}
              {lead.cityNepal && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  {lead.cityNepal}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close lead details"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Direct 1-Click Action Bar */}
        <div className="px-4 sm:px-5 py-2.5 border-b border-slate-200 bg-white flex items-center gap-2 flex-wrap">
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="drawer-wa-btn"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>Direct WhatsApp</span>
          </a>
          <a
            href={callUrl}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Phone className="w-3.5 h-3.5" />
            <span>Call</span>
          </a>
          {canEdit && (
            <button
              type="button"
              onClick={() => onConvertToAdmission(lead)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-xs font-semibold transition-colors whitespace-nowrap sm:ml-auto"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>Move to Admissions</span>
            </button>
          )}
        </div>

        {/* Two Clear Tabs: Tab A (Quick Summary) & Tab B (Full Activity Log) */}
        <div className="px-4 sm:px-5 pt-2.5 pb-0 border-b border-slate-200 bg-white flex items-center gap-4">
          <button
            type="button"
            data-testid="drawer-tab-summary"
            onClick={() => setActiveDrawerTab('summary')}
            className={`pb-2.5 text-xs font-bold border-b-2 inline-flex items-center gap-1.5 transition-colors ${
              activeDrawerTab === 'summary'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <LayoutList className="w-3.5 h-3.5" />
            <span>Quick Summary</span>
          </button>
          <button
            type="button"
            data-testid="drawer-tab-activity"
            onClick={() => setActiveDrawerTab('activity')}
            className={`pb-2.5 text-xs font-bold border-b-2 inline-flex items-center gap-1.5 transition-colors ${
              activeDrawerTab === 'activity'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Full Activity Log</span>
            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono tabular-nums text-[10px]">
              {unifiedActivityLog.length}
            </span>
          </button>
        </div>

        {feedback && (
          <div
            className={`px-5 py-2 text-xs font-semibold ${
              feedback.type === 'success' ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs">
          {activeDrawerTab === 'summary' ? (
            <>
              {/* 4-Metric Student Quick Summary Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Profile
                  </div>
                  <div className="font-mono tabular-nums font-extrabold text-sm text-slate-900 mt-0.5">
                    {profilePct}%
                  </div>
                  <div className="h-1 rounded-full bg-slate-200 mt-1 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${profilePct === 100 ? 'bg-emerald-600' : 'bg-slate-800'}`}
                      style={{ width: `${profilePct}%` }}
                    />
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Engagement
                  </div>
                  <div className="font-mono tabular-nums font-extrabold text-sm text-slate-900 mt-0.5">
                    {engagementScore}/100
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5 truncate">
                    {masterLead?.analytics?.interestTier || 'Active'}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Documents
                  </div>
                  <div className="font-mono tabular-nums font-extrabold text-sm text-slate-900 mt-0.5">
                    {docsCount}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">interacted</div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Last Active
                  </div>
                  <div className="font-mono tabular-nums font-bold text-slate-900 mt-0.5 truncate">
                    {lastActiveIso
                      ? new Date(lastActiveIso).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric'
                        })
                      : 'Today'}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    {masterLead?.daysInactive ? `${masterLead.daysInactive}d ago` : 'Recent'}
                  </div>
                </div>
              </div>

              {/* Missing Actions / Drop-Offs Checklist */}
              <section
                data-testid="drawer-missing-actions"
                className={`rounded-xl border p-3.5 space-y-2 ${
                  missingActions.length > 0
                    ? 'border-amber-200 bg-amber-50/60'
                    : 'border-emerald-200 bg-emerald-50/60'
                }`}
              >
                <div className="font-bold text-slate-900 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5">
                    {missingActions.length > 0 ? (
                      <AlertCircle className="w-4 h-4 text-amber-600" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    )}
                    <span>Missing Actions / Drop-Offs</span>
                  </span>
                  <span className="text-[10px] font-mono tabular-nums text-slate-500">
                    {missingActions.length} pending
                  </span>
                </div>

                {missingActions.length > 0 ? (
                  <ul className="space-y-1.5">
                    {missingActions.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-[11px] text-amber-950">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[11px] text-emerald-900">
                    All key profile, document, UniMatch, and application steps are complete.
                  </p>
                )}
              </section>

              {/* Top Interested Universities & Courses */}
              <section
                data-testid="drawer-live-interests"
                className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5"
              >
                <div className="font-bold text-slate-900 flex items-center justify-between">
                  <span>Top Interested Universities & Courses</span>
                  <span className="text-[10px] font-mono tabular-nums text-slate-500">
                    {liveInterests?.totalClicks || 0} {(liveInterests?.totalClicks || 0) === 1 ? 'tracked click' : 'tracked clicks'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Target Course
                    </div>
                    <div className="font-bold text-slate-900 mt-0.5 flex items-center gap-1">
                      <GraduationCap className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                      <span className="truncate">{lead.course || 'Exploring'}</span>
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Primary University
                    </div>
                    <div className="font-bold text-slate-900 mt-0.5 flex items-center gap-1">
                      <Building2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      <span className="truncate">{lead.interestedUniversity || 'Partner University'}</span>
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Marks / Qualification
                    </div>
                    <div className="font-mono tabular-nums font-bold text-slate-800 mt-0.5">
                      {lead.academicDetails?.marksPercentage ? `${lead.academicDetails.marksPercentage}% · ` : ''}
                      {lead.academicDetails?.currentQualification || 'Not added'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Annual Budget
                    </div>
                    <div className="font-bold text-emerald-700 mt-0.5">{lead.budget || 'Standard SAARC'}</div>
                  </div>
                </div>

                {liveInterests && liveInterests.topUniversities.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {liveInterests.topUniversities.map((u) => (
                      <span
                        key={u.name}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200/70 text-blue-900 font-semibold text-[11px]"
                      >
                        <span>{u.name}</span>
                        <span className="font-mono tabular-nums text-blue-700">×{u.count}</span>
                      </span>
                    ))}
                  </div>
                )}

                {liveInterests && liveInterests.topCourses.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {liveInterests.topCourses.map((c) => (
                      <span
                        key={c.name}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-800 border border-indigo-200/70 font-semibold text-[11px]"
                      >
                        <span>{c.name}</span>
                        <span className="font-mono tabular-nums">×{c.count}</span>
                      </span>
                    ))}
                  </div>
                )}
              </section>

              {/* Inline CRM Status, Contact & Verification Editor */}
              <section className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="font-bold text-slate-900">CRM Status & Verification</div>
                  {lead.verifiedAt && (
                    <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                      Verified {formatVerificationStamp(lead.verifiedAt)}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                      Application Status
                    </label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as LeadStatus)}
                      disabled={!canEdit}
                      className="w-full py-1.5 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900"
                    >
                      {statusOptions.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                      Contact Status
                    </label>
                    <select
                      value={contactStatus}
                      onChange={(e) => setContactStatus(e.target.value as LeadContactStatus)}
                      disabled={!canEdit}
                      className="w-full py-1.5 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900"
                    >
                      {LEAD_CONTACT_STATUSES.map((cs) => (
                        <option key={cs} value={cs}>
                          {cs}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                      Verification
                    </label>
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() =>
                        setVerificationStatus((v) => (v === 'Verified' ? 'Unverified' : 'Verified'))
                      }
                      className={`w-full py-1.5 px-2.5 rounded-lg border text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors ${
                        verificationStatus === 'Verified'
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                          : 'bg-white border-slate-300 text-slate-700 hover:border-emerald-300'
                      }`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>{verificationStatus}</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                      Follow-up Date
                    </label>
                    <input
                      type="date"
                      value={followUpDate}
                      onChange={(e) => setFollowUpDate(e.target.value)}
                      disabled={!canEdit}
                      className="w-full py-1.5 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-mono text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                      Owner / Desk
                    </label>
                    <input
                      type="text"
                      value={assignedStaff}
                      onChange={(e) => setAssignedStaff(e.target.value)}
                      disabled={!canEdit}
                      className="w-full py-1.5 px-2.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-900"
                    />
                  </div>
                </div>

                {canEdit && (
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={handleRetryEmailClick}
                      disabled={isRetryingEmail || lead.id.startsWith('REG-')}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800 disabled:opacity-40"
                    >
                      <RefreshCw className={`w-3 h-3 ${isRetryingEmail ? 'animate-spin' : ''}`} />
                      <span>Retry Alert Email</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSave}
                      disabled={isSaving}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold disabled:opacity-50"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{isSaving ? 'Saving...' : 'Save CRM Update'}</span>
                    </button>
                  </div>
                )}
              </section>

              {/* Counselor Notes */}
              <section className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-3">
                <div className="font-bold text-slate-900 flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4 text-slate-500" />
                  <span>Counselor Notes</span>
                </div>

                {canEdit && (
                  <form onSubmit={handleAddNote} className="flex gap-2">
                    <input
                      type="text"
                      value={newNoteText}
                      onChange={(e) => setNewNoteText(e.target.value)}
                      placeholder="Add follow-up note or scholarship eligibility update..."
                      className="flex-1 py-1.5 px-3 rounded-lg border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-400/50"
                    />
                    <button
                      type="submit"
                      disabled={isAddingNote || !newNoteText.trim()}
                      className="px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold disabled:opacity-50 inline-flex items-center gap-1"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Add</span>
                    </button>
                  </form>
                )}

                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {localNotes.length === 0 ? (
                    <div className="text-[11px] text-slate-400 italic">
                      {lead.followUpNotes || 'No notes logged yet.'}
                    </div>
                  ) : (
                    localNotes.map((n: any) => (
                      <div key={n.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                        <div className="text-slate-800">{n.text}</div>
                        <div className="text-[10px] text-slate-400 mt-1 flex items-center gap-1.5 font-mono">
                          <span>{n.author}</span>
                          <span>·</span>
                          <Clock className="w-2.5 h-2.5" />
                          <span>{n.timestamp ? new Date(n.timestamp).toLocaleString() : 'Just now'}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </>
          ) : (
            /* TAB B — FULL ACTIVITY LOG */
            <section data-testid="drawer-full-activity-log" className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Activity Feed
                </div>
                <span className="text-[11px] font-mono tabular-nums text-slate-400">
                  {unifiedActivityLog.length} total {unifiedActivityLog.length === 1 ? 'action' : 'actions'}
                </span>
              </div>

              {unifiedActivityLog.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-slate-500 text-xs">
                  No activity events recorded for this student yet. Views, saves, downloads, uploads, and profile updates will appear here automatically.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl bg-white overflow-hidden">
                  {unifiedActivityLog.map((item) => (
                    <div key={item.id} className="p-3 hover:bg-slate-50/70 transition-colors space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${
                            item.isMilestone
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200/70'
                              : 'bg-slate-100 text-slate-800'
                          }`}
                        >
                          {item.badge}
                        </span>
                        <span className="text-[10px] font-mono tabular-nums text-slate-400 shrink-0">
                          {item.timestamp
                            ? new Date(item.timestamp).toLocaleString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit'
                              })
                            : 'Recent'}
                        </span>
                      </div>
                      <div className="font-semibold text-slate-900">{item.title}</div>
                      {item.subtitle && (
                        <div className="text-[11px] text-slate-500 leading-snug">{item.subtitle}</div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
