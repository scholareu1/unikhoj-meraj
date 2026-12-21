import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  Building2,
  Award,
  ExternalLink,
  Search,
  Users,
  Link2,
  Clock
} from 'lucide-react';
import { University, Scholarship, SeniorMentor, StudentLead, UserAccount } from '../../../types/index.ts';
import { useUniKhoj } from '../../../context/UniKhojContext.tsx';
import { sanitizeSafeUrl } from '../../../utils/adminControlCenter.ts';
import {
  computeVerificationSummary,
  formatVerificationStamp
} from '../../../utils/liveCrmAnalytics.ts';

interface VerificationCenterProps {
  universities: University[];
  scholarships: Scholarship[];
  mentors: SeniorMentor[];
  leads?: StudentLead[];
  students?: UserAccount[];
  onUpdateUniversity: (uni: University) => void;
  onUpdateScholarship: (sch: Scholarship) => void;
  onVerificationSynced?: () => Promise<void> | void;
  canEdit: boolean;
}

type VerifyTab = 'institutes' | 'links' | 'students' | 'scholarships';

export const VerificationCenter: React.FC<VerificationCenterProps> = ({
  universities,
  scholarships,
  leads = [],
  students = [],
  onUpdateUniversity,
  onUpdateScholarship,
  onVerificationSynced,
  canEdit
}) => {
  const { ensureOwnerSession } = useUniKhoj();
  const [activeTab, setActiveTab] = useState<VerifyTab>('institutes');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const summary = useMemo(
    () =>
      computeVerificationSummary({
        universities,
        scholarships,
        leads,
        students
      }),
    [universities, scholarships, leads, students]
  );

  const callVerifyApi = async (payload: {
    entityType: 'university' | 'official_link' | 'scholarship' | 'student_lead' | 'student_account';
    entityId: string;
    entityName: string;
    officialUrl?: string;
  }) => {
    const token = await ensureOwnerSession();
    if (!token) {
      setStatusBanner({ type: 'error', text: 'Owner session required to sync verifications.' });
      return null;
    }
    const res = await fetch('/api/admin/verify', {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      setStatusBanner({ type: 'error', text: data.error || 'Verification failed.' });
      return null;
    }
    return data;
  };

  const handleVerifyUniversity = async (uni: University, mode: 'university' | 'official_link') => {
    const key = `${mode}:${uni.id}`;
    setBusyKey(key);
    setStatusBanner(null);
    const data = await callVerifyApi({
      entityType: mode,
      entityId: uni.id,
      entityName: uni.name,
      officialUrl: mode === 'official_link' ? uni.officialWebsite : undefined
    });
    if (data) {
      onUpdateUniversity({
        ...uni,
        ...(mode === 'official_link'
          ? {
              officialLinkVerified: true,
              officialLinkVerifiedAt: data.verifiedAt
            }
          : {
              verifiedStatus: true,
              verifiedDate: data.verifiedDate,
              verifiedAt: data.verifiedAt
            })
      });
      await onVerificationSynced?.();
      setStatusBanner({
        type: 'success',
        text:
          mode === 'official_link'
            ? `Official link verified for ${uni.name} and synced live.`
            : `Institute "${uni.name}" verified and synced to public listings.`
      });
    }
    setBusyKey(null);
  };

  const handleVerifyScholarship = async (sch: Scholarship) => {
    const key = `sch:${sch.id}`;
    setBusyKey(key);
    setStatusBanner(null);
    const data = await callVerifyApi({
      entityType: 'scholarship',
      entityId: sch.id,
      entityName: sch.title
    });
    if (data) {
      onUpdateScholarship({
        ...sch,
        verifiedDate: data.verifiedDate,
        verifiedAt: data.verifiedAt,
        officialLinkVerified: true,
        officialLinkVerifiedAt: data.verifiedAt
      });
      await onVerificationSynced?.();
      setStatusBanner({
        type: 'success',
        text: `Scholarship "${sch.title}" verified today and synced live.`
      });
    }
    setBusyKey(null);
  };

  const handleVerifyStudentLead = async (lead: StudentLead) => {
    const key = `lead:${lead.id}`;
    setBusyKey(key);
    setStatusBanner(null);
    const data = await callVerifyApi({
      entityType: 'student_lead',
      entityId: lead.id,
      entityName: lead.studentName
    });
    if (data) {
      await onVerificationSynced?.();
      setStatusBanner({
        type: 'success',
        text: `Student record "${lead.studentName}" verified and saved to CRM.`
      });
    }
    setBusyKey(null);
  };

  const handleVerifyStudentAccount = async (user: UserAccount) => {
    const key = `user:${user.id}`;
    setBusyKey(key);
    setStatusBanner(null);
    const data = await callVerifyApi({
      entityType: 'student_account',
      entityId: user.id,
      entityName: user.name
    });
    if (data) {
      await onVerificationSynced?.();
      setStatusBanner({
        type: 'success',
        text: `Student account "${user.name}" verified.`
      });
    }
    setBusyKey(null);
  };

  const q = searchQuery.trim().toLowerCase();

  const filteredUniversities = useMemo(() => {
    const list = q
      ? universities.filter(
          (u) =>
            u.name.toLowerCase().includes(q) ||
            (u.city || '').toLowerCase().includes(q) ||
            (u.state || '').toLowerCase().includes(q) ||
            (u.officialWebsite || '').toLowerCase().includes(q)
        )
      : universities;
    return list.slice(0, 40);
  }, [universities, q]);

  const filteredScholarships = useMemo(() => {
    return q
      ? scholarships.filter(
          (s) => s.title.toLowerCase().includes(q) || (s.provider || '').toLowerCase().includes(q)
        )
      : scholarships;
  }, [scholarships, q]);

  const filteredLeads = useMemo(() => {
    return q
      ? leads.filter(
          (l) =>
            l.studentName.toLowerCase().includes(q) ||
            (l.phone || '').toLowerCase().includes(q) ||
            (l.interestedUniversity || '').toLowerCase().includes(q)
        )
      : leads;
  }, [leads, q]);

  const filteredStudents = useMemo(() => {
    return q
      ? students.filter(
          (s) =>
            s.name.toLowerCase().includes(q) ||
            (s.email || '').toLowerCase().includes(q) ||
            (s.phone || '').toLowerCase().includes(q)
        )
      : students;
  }, [students, q]);

  return (
    <div data-testid="admin-verification-root" className="space-y-5">
      {/* Executive Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Verification Center (1-Click Sync)
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Verify any institute, official link, scholarship, or student record in one click — timestamps save to DB and reflect immediately on public pages.
          </p>
        </div>
      </div>

      {statusBanner && (
        <div
          data-testid="verification-status-banner"
          className={`px-4 py-2.5 rounded-2xl text-xs font-semibold flex items-center gap-2 border ${
            statusBanner.type === 'success'
              ? 'bg-emerald-50/90 text-emerald-900 border-emerald-200'
              : 'bg-rose-50/90 text-rose-900 border-rose-200'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusBanner.text}</span>
        </div>
      )}

      {/* Compact Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white/80 backdrop-blur-xl border border-white/90 rounded-2xl p-3.5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Verified Institutes</span>
            <Building2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
            {summary.verifiedInstitutes}
            <span className="text-xs font-normal text-slate-400"> / {summary.totalInstitutes}</span>
          </div>
        </div>

        <div className="bg-white/80 backdrop-blur-xl border border-white/90 rounded-2xl p-3.5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Official Links Audited</span>
            <Link2 className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
            {summary.verifiedOfficialLinks}
          </div>
        </div>

        <div className="bg-white/80 backdrop-blur-xl border border-white/90 rounded-2xl p-3.5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Verified Students</span>
            <Users className="w-4 h-4 text-orange-600" />
          </div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
            {summary.verifiedLeads + summary.verifiedStudents}
          </div>
        </div>

        <div className="bg-white/80 backdrop-blur-xl border border-white/90 rounded-2xl p-3.5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Verified Scholarships</span>
            <Award className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
            {summary.verifiedScholarships}
            <span className="text-xs font-normal text-slate-400"> / {summary.totalScholarships}</span>
          </div>
        </div>
      </div>

      {/* Tabs + Search Bar */}
      <div className="bg-white/80 backdrop-blur-xl border border-white/90 rounded-2xl p-3.5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: 'institutes', label: `Institutes (${universities.length})` },
              { id: 'links', label: 'Official Links' },
              { id: 'students', label: `Student Records (${leads.length + students.length})` },
              { id: 'scholarships', label: `Scholarships (${scholarships.length})` }
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-testid={`verify-tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100/90 text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by institute, URL, or student..."
            className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-xl bg-white/90 text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-400/50"
          />
        </div>
      </div>

      {/* Tab 1 & 2: Institutes & Official Links */}
      {(activeTab === 'institutes' || activeTab === 'links') && (
        <div className="bg-white/80 backdrop-blur-xl border border-white/90 rounded-2xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/80 text-slate-500 text-[11px] font-semibold border-b border-slate-200/70">
                  <th className="py-3 px-4">Institute / University</th>
                  <th className="py-3 px-3">Official Link</th>
                  <th className="py-3 px-3">Institute Verified</th>
                  <th className="py-3 px-3">Link Verified</th>
                  <th className="py-3 px-4 text-right">1-Click Sync Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUniversities.map((uni) => {
                  const safeWebsite = sanitizeSafeUrl(uni.officialWebsite);
                  return (
                    <tr
                      key={uni.id}
                      data-testid={`verify-uni-row-${uni.id}`}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{uni.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {uni.city}, {uni.state} · NAAC {uni.naacGrade}
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        {safeWebsite ? (
                          <a
                            href={safeWebsite}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-blue-700 hover:underline font-mono text-[11px] max-w-[200px] truncate"
                          >
                            <span className="truncate">{safeWebsite.replace(/^https?:\/\//, '')}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                        ) : (
                          <span className="text-slate-400 text-[11px]">No valid URL</span>
                        )}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 whitespace-nowrap">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>{formatVerificationStamp(uni.verifiedAt || uni.verifiedDate)}</span>
                        </div>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        {uni.officialLinkVerified ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-semibold whitespace-nowrap">
                            <Link2 className="w-3 h-3 shrink-0" />
                            <span>{formatVerificationStamp(uni.officialLinkVerifiedAt)}</span>
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400 whitespace-nowrap">Pending audit</span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right">
                        {canEdit && (
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              data-testid={`verify-institute-btn-${uni.id}`}
                              disabled={busyKey === `university:${uni.id}`}
                              onClick={() => void handleVerifyUniversity(uni, 'university')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition-colors whitespace-nowrap disabled:opacity-50"
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>
                                {busyKey === `university:${uni.id}` ? 'Syncing...' : 'Verify Institute'}
                              </span>
                            </button>
                            <button
                              type="button"
                              data-testid={`verify-link-btn-${uni.id}`}
                              disabled={busyKey === `official_link:${uni.id}`}
                              onClick={() => void handleVerifyUniversity(uni, 'official_link')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-[11px] font-semibold transition-colors whitespace-nowrap disabled:opacity-50"
                            >
                              <Link2 className="w-3.5 h-3.5" />
                              <span>
                                {busyKey === `official_link:${uni.id}` ? 'Syncing...' : 'Verify Link'}
                              </span>
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {universities.length > 40 && !q && (
            <div className="px-4 py-2.5 bg-slate-50/70 border-t border-slate-100 text-[11px] text-slate-500">
              Showing top 40 of {universities.length} universities. Use search above to verify any institute immediately.
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Student Records (Leads & Accounts) */}
      {activeTab === 'students' && (
        <div className="bg-white/80 backdrop-blur-xl border border-white/90 rounded-2xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/80 text-slate-500 text-[11px] font-semibold border-b border-slate-200/70">
                  <th className="py-3 px-4">Student Name & Contact</th>
                  <th className="py-3 px-3">Record Type & Target</th>
                  <th className="py-3 px-3">Verification Timestamp</th>
                  <th className="py-3 px-4 text-right">1-Click Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLeads.map((lead) => {
                  const isVerified = lead.verificationStatus === 'Verified' || lead.leadStatus === 'Verified';
                  return (
                    <tr
                      key={`lead-${lead.id}`}
                      data-testid={`verify-lead-row-${lead.id}`}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{lead.studentName}</div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                          {lead.phone} {lead.email ? `· ${lead.email}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-800">{lead.inquiryCategory || 'Student Lead'}</div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[200px]">
                          {lead.interestedUniversity} · {lead.course}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        {isVerified ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Verified {lead.verifiedAt ? `· ${formatVerificationStamp(lead.verifiedAt)}` : ''}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] text-amber-700 font-medium">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Awaiting verification</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {canEdit && (
                          <button
                            type="button"
                            data-testid={`verify-student-lead-btn-${lead.id}`}
                            disabled={busyKey === `lead:${lead.id}`}
                            onClick={() => void handleVerifyStudentLead(lead)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition-colors whitespace-nowrap disabled:opacity-50"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>
                              {busyKey === `lead:${lead.id}`
                                ? 'Syncing...'
                                : isVerified
                                ? 'Re-Verify'
                                : 'Verify Student'}
                            </span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}

                {filteredStudents.map((usr) => (
                  <tr key={`usr-${usr.id}`} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{usr.name}</div>
                      <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                        {usr.phone} · {usr.email}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-800">Registered Student Account</div>
                      <div className="text-[11px] text-slate-500">{usr.courseInterest || 'Explorer'}</div>
                    </td>
                    <td className="py-3 px-3">
                      {usr.isVerified ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Verified {usr.verifiedAt ? `· ${formatVerificationStamp(usr.verifiedAt)}` : ''}</span>
                        </span>
                      ) : (
                        <span className="text-[11px] text-amber-700">Unverified</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {canEdit && (
                        <button
                          type="button"
                          disabled={busyKey === `user:${usr.id}`}
                          onClick={() => void handleVerifyStudentAccount(usr)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold transition-colors whitespace-nowrap disabled:opacity-50"
                        >
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                          <span>{busyKey === `user:${usr.id}` ? 'Syncing...' : 'Verify Account'}</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}

                {filteredLeads.length === 0 && filteredStudents.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-slate-500">
                      No student records found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 4: Scholarships */}
      {activeTab === 'scholarships' && (
        <div className="bg-white/80 backdrop-blur-xl border border-white/90 rounded-2xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/80 text-slate-500 text-[11px] font-semibold border-b border-slate-200/70">
                  <th className="py-3 px-4">Scholarship</th>
                  <th className="py-3 px-3">Official Link</th>
                  <th className="py-3 px-3">Verified Date</th>
                  <th className="py-3 px-4 text-right">1-Click Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredScholarships.map((sch) => {
                  const safeLink = sanitizeSafeUrl(sch.officialLink);
                  return (
                    <tr key={sch.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{sch.title}</div>
                        <div className="text-[11px] text-slate-500">{sch.provider}</div>
                      </td>
                      <td className="py-3 px-3">
                        {safeLink ? (
                          <a
                            href={safeLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-blue-700 hover:underline font-mono text-[11px] max-w-[200px] truncate"
                          >
                            <span className="truncate">{safeLink.replace(/^https?:\/\//, '')}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                        ) : (
                          <span className="text-slate-400 text-[11px]">No URL</span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-[11px] text-emerald-700 font-semibold">
                        {formatVerificationStamp(sch.verifiedAt || sch.verifiedDate)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {canEdit && (
                          <button
                            type="button"
                            disabled={busyKey === `sch:${sch.id}`}
                            onClick={() => void handleVerifyScholarship(sch)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition-colors whitespace-nowrap disabled:opacity-50"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>{busyKey === `sch:${sch.id}` ? 'Syncing...' : 'Verify Today'}</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
