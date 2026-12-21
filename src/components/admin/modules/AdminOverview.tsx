import React, { useMemo, useState } from 'react';
import {
  Users,
  Building2,
  Award,
  GraduationCap,
  FileCheck2,
  UserCheck,
  Plus,
  MessageCircle,
  CheckCircle2,
  ShieldCheck,
  TrendingUp,
  Sparkles,
  ArrowUpRight,
  Clock,
  Activity,
  MousePointerClick,
  Eye
} from 'lucide-react';
import {
  StudentLead,
  University,
  Scholarship,
  SeniorMentor,
  UserAccount,
  LeadStatus
} from '../../../types/index.ts';
import { AdminNavTab, AdminAdmissionCase } from '../types.ts';
import { getAdminToStudentWhatsAppUrl } from '../../../config/business.ts';
import type { AdminOverviewStats } from '../../../utils/adminControlCenter.ts';
import {
  INLINE_APPLICATION_STATUSES,
  LEAD_CONTACT_STATUSES,
  type DashboardInquirySourceSummary,
  type LeadContactStatus
} from '../../../utils/liveCrmAnalytics.ts';

export interface AdminOverviewProps {
  liveStats: AdminOverviewStats;
  leads: StudentLead[];
  registeredStudents?: UserAccount[];
  universities: University[];
  scholarships: Scholarship[];
  mentors: SeniorMentor[];
  admissions: AdminAdmissionCase[];
  auditLogs: any[];
  emailLogs: any[];
  emailProviderInfo?: any;
  activitySummary?: DashboardInquirySourceSummary | null;
  onNavigateTab: (tab: AdminNavTab) => void;
  onSelectLead: (lead: StudentLead) => void;
  onInlineUpdateLead: (
    leadId: string,
    patch: {
      leadStatus?: LeadStatus;
      contactStatus?: LeadContactStatus;
      verificationStatus?: 'Unverified' | 'Verified';
    }
  ) => Promise<boolean>;
  onOpenNewLeadModal: () => void;
  onOpenAddUniversity: () => void;
  onOpenAddScholarship: () => void;
  onOpenAddCourse: () => void;
  onOpenAddMentor: () => void;
  onRetryEmail: (leadId: string) => void;
}

const getStatusSelectTone = (status?: string) => {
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

export const AdminOverview: React.FC<AdminOverviewProps> = ({
  liveStats,
  leads,
  universities,
  scholarships,
  mentors,
  admissions,
  auditLogs,
  activitySummary,
  onNavigateTab,
  onSelectLead,
  onInlineUpdateLead,
  onOpenNewLeadModal,
  onOpenAddUniversity,
  onOpenAddScholarship,
  onOpenAddCourse
}) => {
  const [savingLeadId, setSavingLeadId] = useState<string | null>(null);
  const [recentSavedId, setRecentSavedId] = useState<string | null>(null);
  const [leadFilter, setLeadFilter] = useState<'all' | 'unimatch' | 'admission' | 'unverified'>('all');

  const handleInlinePatch = async (
    leadId: string,
    patch: {
      leadStatus?: LeadStatus;
      contactStatus?: LeadContactStatus;
      verificationStatus?: 'Unverified' | 'Verified';
    }
  ) => {
    setSavingLeadId(leadId);
    const ok = await onInlineUpdateLead(leadId, patch);
    setSavingLeadId(null);
    if (ok) {
      setRecentSavedId(leadId);
      setTimeout(() => setRecentSavedId((prev) => (prev === leadId ? null : prev)), 2000);
    }
  };

  const filteredLeads = useMemo(() => {
    const sorted = [...leads].sort(
      (a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime()
    );
    if (leadFilter === 'unimatch') {
      return sorted.filter((l) => String(l.inquiryCategory || '').toLowerCase().includes('unimatch'));
    }
    if (leadFilter === 'admission') {
      return sorted.filter((l) => String(l.inquiryCategory || '').toLowerCase().includes('admission'));
    }
    if (leadFilter === 'unverified') {
      return sorted.filter((l) => l.verificationStatus !== 'Verified' && l.leadStatus !== 'Verified');
    }
    return sorted;
  }, [leads, leadFilter]);

  const recentLeads = filteredLeads.slice(0, 5);

  const verifiedUniCount = useMemo(
    () => universities.filter((u) => Boolean(u.verifiedStatus || u.verifiedAt)).length,
    [universities]
  );
  const verifiedLeadCount = useMemo(
    () => leads.filter((l) => l.verificationStatus === 'Verified' || l.leadStatus === 'Verified').length,
    [leads]
  );

  const kpiCards = [
    {
      id: 'leads',
      label: 'Active Leads',
      value: leads.length,
      sub: `${verifiedLeadCount} verified · ${Math.max(leads.length, liveStats.totalLeads)} entries`,
      icon: Users,
      accent: 'text-orange-600 bg-orange-50',
      tab: 'leads' as AdminNavTab
    },
    {
      id: 'admissions',
      label: 'Admissions Queue',
      value: liveStats.pendingAdmissions,
      sub: `${admissions.length} total files`,
      icon: FileCheck2,
      accent: 'text-blue-600 bg-blue-50',
      tab: 'admissions' as AdminNavTab
    },
    {
      id: 'universities',
      label: 'Universities',
      value: liveStats.totalUniversities,
      sub: `${verifiedUniCount} verified`,
      icon: Building2,
      accent: 'text-emerald-600 bg-emerald-50',
      tab: 'universities' as AdminNavTab
    },
    {
      id: 'courses',
      label: 'Courses',
      value: liveStats.totalCourses,
      sub: 'Live synced',
      icon: GraduationCap,
      accent: 'text-indigo-600 bg-indigo-50',
      tab: 'courses' as AdminNavTab
    },
    {
      id: 'scholarships',
      label: 'Scholarships',
      value: liveStats.totalScholarships,
      sub: `${scholarships.filter((s) => s.status === 'Open').length} open`,
      icon: Award,
      accent: 'text-amber-600 bg-amber-50',
      tab: 'scholarships' as AdminNavTab
    },
    {
      id: 'mentors',
      label: 'Student Mentors',
      value: liveStats.totalMentors,
      sub: `${mentors.filter((m) => m.isActive !== false).length} active`,
      icon: UserCheck,
      accent: 'text-slate-700 bg-slate-100',
      tab: 'connections' as AdminNavTab
    }
  ];

  const topUnis = activitySummary?.topUniversities || [];
  const topCourses = activitySummary?.topCourses || [];
  const topFeatures = activitySummary?.topFeatures || [];
  const inquirySources = activitySummary?.inquirySources || [];
  const maxUniCount = Math.max(1, ...topUnis.map((u) => u.count));
  const maxSourceCount = Math.max(1, ...inquirySources.map((s) => s.count), ...topFeatures.map((f) => f.count));

  return (
    <div data-testid="admin-overview-root" className="space-y-5">
      {/* Executive Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            UniKhoj Admission Panel Overview
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time student CRM, inline application status updates, live interest analytics, and instant catalog sync.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={onOpenAddUniversity}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/85 hover:bg-white border border-slate-200/90 text-xs font-semibold text-slate-700 shadow-2xs transition-colors whitespace-nowrap shrink-0"
          >
            <Building2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>Universities</span>
          </button>
          <button
            type="button"
            onClick={onOpenAddCourse}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/85 hover:bg-white border border-slate-200/90 text-xs font-semibold text-slate-700 shadow-2xs transition-colors whitespace-nowrap shrink-0"
          >
            <GraduationCap className="w-3.5 h-3.5 text-indigo-600" />
            <span>Courses</span>
          </button>
          <button
            type="button"
            onClick={onOpenAddScholarship}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/85 hover:bg-white border border-slate-200/90 text-xs font-semibold text-slate-700 shadow-2xs transition-colors whitespace-nowrap shrink-0"
          >
            <Award className="w-3.5 h-3.5 text-amber-600" />
            <span>Scholarships</span>
          </button>
          <button
            type="button"
            onClick={onOpenNewLeadModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold shadow-xs transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Lead</span>
          </button>
        </div>
      </div>

      {/* Live DB KPI Row (Compact, Tabular Numerals, Single Elevation) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.id}
              type="button"
              data-testid={`overview-kpi-${card.id}`}
              onClick={() => onNavigateTab(card.tab)}
              className="group text-left bg-white/80 backdrop-blur-xl border border-white/90 hover:border-slate-300/90 rounded-2xl p-3.5 shadow-xs transition-all"
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${card.accent}`}>
                  <Icon className="w-4 h-4" />
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-600 transition-colors" />
              </div>
              <div className="mt-2.5 text-2xl font-extrabold text-slate-900 font-mono tabular-nums leading-none">
                {card.value.toLocaleString()}
              </div>
              <div className="mt-1 text-xs font-semibold text-slate-700 truncate">{card.label}</div>
              <div className="text-[11px] text-slate-500 font-mono tabular-nums truncate">{card.sub}</div>
            </button>
          );
        })}
      </div>

      {/* Live Student Inquiries & Inline CRM Actions */}
      <section
        data-testid="overview-live-leads-table"
        className="bg-white/80 backdrop-blur-xl border border-white/90 rounded-2xl shadow-xs overflow-hidden"
      >
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-orange-600 shrink-0" />
              <span>Live Student Inquiries & Inline Status Control</span>
              <span className="text-[11px] font-mono tabular-nums px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700">
                {filteredLeads.length}
              </span>
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Update application status, contact status, or verification directly — saves instantly to the live database.
            </p>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'unimatch', label: 'UniMatch' },
                { id: 'admission', label: 'Admissions' },
                { id: 'unverified', label: 'Unverified' }
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLeadFilter(tab.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  leadFilter === tab.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                {tab.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onNavigateTab('leads')}
              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-orange-700 bg-orange-50 hover:bg-orange-100 transition-colors whitespace-nowrap shrink-0"
            >
              Full CRM →
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/80 text-slate-500 text-[11px] font-semibold border-b border-slate-200/70">
                <th className="py-2.5 px-4">Student & Source</th>
                <th className="py-2.5 px-3">Course / Preference</th>
                <th className="py-2.5 px-3">Application Status</th>
                <th className="py-2.5 px-3">Contact Status</th>
                <th className="py-2.5 px-3">Verification</th>
                <th className="py-2.5 px-4 text-right">Direct Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentLeads.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500 text-xs">
                    No student inquiries match this filter yet.
                  </td>
                </tr>
              ) : (
                recentLeads.map((lead) => {
                  const isVerified = lead.verificationStatus === 'Verified' || lead.leadStatus === 'Verified';
                  const isSaving = savingLeadId === lead.id;
                  const justSaved = recentSavedId === lead.id;
                  const waUrl = getAdminToStudentWhatsAppUrl({
                    studentPhone: lead.phone,
                    studentName: lead.studentName,
                    targetUniversity: lead.interestedUniversity,
                    targetCourse: lead.course
                  });

                  const statusOptions = Array.from(
                    new Set([...INLINE_APPLICATION_STATUSES, lead.leadStatus || 'New'])
                  );

                  return (
                    <tr
                      key={lead.id}
                      data-testid={`overview-lead-row-${lead.id}`}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-2.5 px-4">
                        <button
                          type="button"
                          onClick={() => onSelectLead(lead)}
                          className="font-bold text-slate-900 hover:text-orange-600 text-left block truncate max-w-[180px]"
                        >
                          {lead.studentName}
                        </button>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5 flex items-center gap-1.5">
                          <span>{lead.phone}</span>
                          <span>·</span>
                          <span className="font-sans text-slate-600 truncate max-w-[130px]">
                            {lead.inquiryCategory || 'Admission'}
                          </span>
                        </div>
                      </td>

                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-800 truncate max-w-[200px]">
                          {lead.interestedUniversity || 'Partner University'}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[200px]">
                          {lead.course || 'Undergraduate'}
                          {lead.academicDetails?.marksPercentage ? ` · ${lead.academicDetails.marksPercentage}%` : ''}
                          {lead.budget ? ` · ${lead.budget}` : ''}
                        </div>
                      </td>

                      <td className="py-2.5 px-3">
                        <select
                          aria-label={`Application status for ${lead.studentName}`}
                          data-testid={`overview-status-select-${lead.id}`}
                          disabled={isSaving}
                          value={lead.leadStatus || 'New'}
                          onChange={(e) =>
                            void handleInlinePatch(lead.id, { leadStatus: e.target.value as LeadStatus })
                          }
                          className={`py-1 px-2 rounded-lg text-[11px] font-semibold border cursor-pointer focus:outline-none focus:ring-2 focus:ring-orange-400/50 ${getStatusSelectTone(
                            lead.leadStatus
                          )}`}
                        >
                          {statusOptions.map((st) => (
                            <option key={st} value={st} className="bg-white text-slate-900">
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="py-2.5 px-3">
                        <select
                          aria-label={`Contact status for ${lead.studentName}`}
                          data-testid={`overview-contact-select-${lead.id}`}
                          disabled={isSaving}
                          value={lead.contactStatus || 'Pending'}
                          onChange={(e) =>
                            void handleInlinePatch(lead.id, {
                              contactStatus: e.target.value as LeadContactStatus
                            })
                          }
                          className="py-1 px-2 rounded-lg text-[11px] font-medium border border-slate-200 bg-white text-slate-700 cursor-pointer focus:outline-none focus:ring-2 focus:ring-orange-400/50"
                        >
                          {LEAD_CONTACT_STATUSES.map((cs) => (
                            <option key={cs} value={cs}>
                              {cs}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="py-2.5 px-3">
                        <button
                          type="button"
                          data-testid={`overview-verify-btn-${lead.id}`}
                          disabled={isSaving}
                          onClick={() =>
                            void handleInlinePatch(lead.id, {
                              verificationStatus: isVerified ? 'Unverified' : 'Verified'
                            })
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                            isVerified
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-white text-slate-600 border-slate-200 hover:border-emerald-300 hover:text-emerald-700'
                          }`}
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>{justSaved ? 'Saved' : isVerified ? 'Verified' : 'Verify'}</span>
                        </button>
                      </td>

                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            data-testid={`overview-wa-btn-${lead.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors whitespace-nowrap shrink-0"
                            title={`Direct WhatsApp ${lead.studentName}`}
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>WhatsApp</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => onSelectLead(lead)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors whitespace-nowrap shrink-0"
                            title="Inspect student profile & live interests"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span className="hidden xl:inline">Inspect</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Live Inquiry Sources & Top Student Interests Widget + Activity Audit */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Aggregated Inquiry Sources & Top Clicked Interests */}
        <section
          data-testid="overview-inquiry-sources-widget"
          className="lg:col-span-2 bg-white/80 backdrop-blur-xl border border-white/90 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200/70">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-blue-600" />
                <span>Live Student Interests & Inquiry Sources</span>
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Aggregated from live student clicks, profile views, UniMatch runs, and submitted inquiries.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 text-[11px] font-mono tabular-nums font-bold">
                <MousePointerClick className="w-3.5 h-3.5" />
                <span>{activitySummary?.totalEvents || 0} tracked clicks</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-mono tabular-nums font-semibold">
                {activitySummary?.uniqueSessions || 0} sessions
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Top Viewed / Clicked Universities */}
            <div className="space-y-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Most Clicked Universities
              </div>
              {topUnis.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400 bg-slate-50/70 rounded-xl border border-slate-100">
                  Clicks on public university profiles appear here in real time.
                </div>
              ) : (
                <div className="space-y-2">
                  {topUnis.slice(0, 5).map((item) => (
                    <div key={item.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="font-semibold text-slate-800 truncate">{item.name}</span>
                        <span className="font-mono tabular-nums font-bold text-slate-900 shrink-0">
                          {item.count}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-400"
                          style={{ width: `${Math.max(10, Math.round((item.count / maxUniCount) * 100))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Top Inquiry Sources & Clicked Features */}
            <div className="space-y-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Top Inquiry Sources & Features
              </div>
              {inquirySources.length === 0 && topFeatures.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400 bg-slate-50/70 rounded-xl border border-slate-100">
                  No tracked feature clicks or inquiry sources recorded yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {(topFeatures.length > 0 ? topFeatures : inquirySources).slice(0, 5).map((item) => (
                    <div key={item.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="font-semibold text-slate-800 truncate">{item.name}</span>
                        <span className="font-mono tabular-nums font-bold text-slate-900 shrink-0">
                          {item.count}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-blue-600 to-indigo-500"
                          style={{ width: `${Math.max(10, Math.round((item.count / maxSourceCount) * 100))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {topCourses.length > 0 && (
                <div className="pt-2 border-t border-slate-100">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Trending Courses
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {topCourses.slice(0, 4).map((c) => (
                      <span
                        key={c.name}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-semibold"
                      >
                        <span className="truncate max-w-[140px]">{c.name}</span>
                        <span className="font-mono tabular-nums text-slate-500">({c.count})</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Verification & Recent Operations */}
        <section className="bg-white/80 backdrop-blur-xl border border-white/90 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-200/70">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Activity className="w-4 h-4 text-emerald-600" />
                <span>Recent CRM Sync Log</span>
              </h2>
              <button
                type="button"
                onClick={() => onNavigateTab('verification')}
                className="text-[11px] font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0"
              >
                Verify Desk →
              </button>
            </div>

            <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
              {(auditLogs || []).slice(0, 6).map((log, idx) => (
                <div
                  key={log.id || idx}
                  className="flex items-start gap-2.5 text-xs pb-2 border-b border-slate-100 last:border-b-0"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-slate-800 truncate">{log.action}</div>
                    <div className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">{log.details}</div>
                    <div className="text-[10px] text-slate-400 font-mono tabular-nums mt-0.5 flex items-center gap-1">
                      <Clock className="w-2.5 h-2.5" />
                      <span>
                        {log.timestamp
                          ? new Date(log.timestamp).toLocaleString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })
                          : 'Just now'}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
              {(!auditLogs || auditLogs.length === 0) && (
                <div className="py-6 text-center text-xs text-slate-400">
                  Live updates will log here automatically.
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('verification')}
            className="w-full py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
          >
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Open 1-Click Verification Center</span>
          </button>
        </section>
      </div>
    </div>
  );
};
