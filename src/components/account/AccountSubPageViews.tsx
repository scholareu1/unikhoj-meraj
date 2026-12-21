import React, { useRef } from 'react';
import {
  ArrowLeft,
  FileText,
  Bookmark,
  Award,
  FolderCheck,
  Sparkles,
  ExternalLink,
  Trash2,
  Upload,
  Loader2,
  Edit3,
  CheckCircle2
} from 'lucide-react';
import type { AdmissionInquiry, Scholarship, University, UserAccount } from '../../types/index.ts';
import type { AccountSubView } from '../../utils/accountNavigation.ts';
import { evaluateProfileVerification } from '../../utils/profileVerification.ts';
import { StudentStreakCard } from '../StudentStreakCard.tsx';

interface UploadedDocItem {
  id: string;
  name: string;
  fileName?: string;
  status: string;
  universityName: string;
}

interface AccountSubPageViewsProps {
  activeView: Exclude<AccountSubView, 'overview' | 'edit'>;
  currentUser: UserAccount;
  setCurrentUser: React.Dispatch<React.SetStateAction<UserAccount | null>>;
  studentApplications: AdmissionInquiry[];
  savedUniObjects: University[];
  savedSchObjects: Scholarship[];
  allUploadedDocs: UploadedDocItem[];
  selectedDocType: string;
  setSelectedDocType: (val: string) => void;
  isUploadingDoc: boolean;
  onVerificationDocUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onShowToast: (msg: string) => void;
  onBack: () => void;
  onOpenEditProfile: () => void;
  onOpenApplications: () => void;
  onOpenUniMatch: () => void;
  onOpenExploreUniversities: () => void;
  onOpenExploreScholarships: () => void;
  onStartAdmissionInquiry: (uni?: University) => void;
  onOpenOnlineAdmissionTracker: () => void;
  onSelectUniForModal: (uni: University) => void;
  onSelectScholarshipForModal: (sch: Scholarship) => void;
  onToggleSaveUniversity: (uniId: string) => void;
  onToggleSaveScholarship: (schId: string) => void;
}

const VIEW_META: Record<
  Exclude<AccountSubView, 'overview' | 'edit'>,
  { title: string; subtitle: string }
> = {
  applications: {
    title: 'Applications',
    subtitle: 'Track admission stages and university offers'
  },
  bookmarks: {
    title: 'Saved Universities',
    subtitle: 'Compare shortlisted campuses and apply'
  },
  scholarships: {
    title: 'Scholarships',
    subtitle: 'Bookmarked SAARC, ICCR & COMPEX schemes'
  },
  documents: {
    title: 'Documents',
    subtitle: 'Store NEB transcripts, marksheets & IDs'
  },
  profile: {
    title: 'Profile Details',
    subtitle: 'Manage your profile details'
  },
  academic: {
    title: 'Profile Details',
    subtitle: 'Manage your profile details'
  },
  streak: {
    title: 'Daily Streak & Milestones',
    subtitle: 'Check in daily to unlock scholarship guides & admission perks'
  }
};

export const AccountSubPageViews: React.FC<AccountSubPageViewsProps> = ({
  activeView,
  currentUser,
  setCurrentUser,
  studentApplications,
  savedUniObjects,
  savedSchObjects,
  allUploadedDocs,
  selectedDocType,
  setSelectedDocType,
  isUploadingDoc,
  onVerificationDocUpload,
  onShowToast,
  onBack,
  onOpenEditProfile,
  onOpenApplications,
  onOpenUniMatch,
  onOpenExploreUniversities,
  onOpenExploreScholarships,
  onStartAdmissionInquiry,
  onOpenOnlineAdmissionTracker,
  onSelectUniForModal,
  onSelectScholarshipForModal,
  onToggleSaveUniversity,
  onToggleSaveScholarship
}) => {
  const docFileInputRef = useRef<HTMLInputElement | null>(null);
  const meta = VIEW_META[activeView];
  const profileVerification = evaluateProfileVerification(currentUser);

  const badgeCount =
    activeView === 'applications'
      ? studentApplications.length
      : activeView === 'bookmarks'
      ? savedUniObjects.length
      : activeView === 'scholarships'
      ? savedSchObjects.length
      : activeView === 'documents'
      ? allUploadedDocs.length
      : null;

  const resolvedScore =
    typeof currentUser.marksPercentage === 'number'
      ? `${currentUser.marksPercentage}%`
      : typeof currentUser.savedMatchProfile?.percentage === 'number'
      ? `${currentUser.savedMatchProfile.percentage}%`
      : '—';

  return (
    <div data-testid={`account-subpage-${activeView}`} className="space-y-3 animate-fadeIn">
      {/* Consistent Compact Header with Strict Single-Step Back */}
      <div className="bg-white border border-slate-200/90 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            data-testid="account-subpage-back-btn"
            onClick={onBack}
            aria-label="Back to Account"
            className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="text-sm font-semibold text-slate-900 tracking-tight truncate">
                {meta.title}
              </h1>
              {badgeCount !== null && (
                <span className="px-1.5 py-0.5 rounded-md text-[10.5px] font-semibold bg-slate-100 text-slate-700 border border-slate-200/80 tabular-nums shrink-0">
                  {badgeCount}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 leading-tight truncate">{meta.subtitle}</p>
          </div>
        </div>

        {(activeView === 'profile' || activeView === 'academic') && (
          <button
            type="button"
            data-testid="subpage-edit-profile-btn"
            onClick={onOpenEditProfile}
            className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
          >
            <Edit3 className="w-3.5 h-3.5 text-slate-500" />
            <span>Edit</span>
          </button>
        )}
      </div>

      {/* DEDICATED STREAK & MILESTONES SUB-PAGE */}
      {activeView === 'streak' && (
        <div data-testid="account-streak-subpage-content" className="space-y-3">
          <StudentStreakCard
            currentUser={currentUser}
            setCurrentUser={setCurrentUser}
            onShowToast={onShowToast}
            onClaimPriorityCounseling={onOpenApplications}
            defaultExpandedMilestones={true}
          />
        </div>
      )}

      {/* 1. MY APPLICATIONS SUB-PAGE */}
      {activeView === 'applications' && (
        <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 space-y-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          {studentApplications.length === 0 ? (
            <div className="py-6 text-center space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center mx-auto">
                <FileText className="w-5 h-5" />
              </div>
              <p className="text-xs font-semibold text-slate-800">No active applications yet</p>
              <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
                Start a free application to track document verification and university offers live.
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onStartAdmissionInquiry()}
                  className="h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium cursor-pointer"
                >
                  + Start Application
                </button>
                <button
                  type="button"
                  onClick={onOpenOnlineAdmissionTracker}
                  className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium cursor-pointer"
                >
                  Open Full Tracker
                </button>
              </div>
            </div>
          ) : (
            <>
              {studentApplications.map((app) => (
                <div
                  key={app.id}
                  className="bg-slate-50/70 p-3 rounded-lg border border-slate-200/80 flex items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-mono font-semibold text-slate-700 bg-white border border-slate-200 px-1.5 py-0.5 rounded">
                        {app.id}
                      </span>
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                        {app.status}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-slate-900 truncate mt-1">
                      {app.selectedUniversityName}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">{app.selectedCourseName}</p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenOnlineAdmissionTracker}
                    className="h-7 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-medium shrink-0 cursor-pointer"
                  >
                    Track →
                  </button>
                </div>
              ))}
              <div className="pt-2 flex items-center justify-between gap-2 border-t border-slate-200/70">
                <button
                  type="button"
                  onClick={() => onStartAdmissionInquiry()}
                  className="text-xs font-medium text-slate-700 hover:text-slate-900 underline-offset-2 hover:underline cursor-pointer"
                >
                  + Apply to Another University
                </button>
                <button
                  type="button"
                  onClick={onOpenOnlineAdmissionTracker}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Full Tracker →
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* 2. SAVED UNIVERSITIES / BOOKMARKS SUB-PAGE */}
      {activeView === 'bookmarks' && (
        <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 space-y-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          {savedUniObjects.length === 0 ? (
            <div className="py-6 text-center space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center mx-auto">
                <Bookmark className="w-5 h-5" />
              </div>
              <p className="text-xs font-semibold text-slate-800">No saved universities yet</p>
              <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
                Bookmark top Indian campuses to compare SAARC fees and apply anytime.
              </p>
              <button
                type="button"
                onClick={onOpenExploreUniversities}
                className="h-8 px-3.5 rounded-lg bg-slate-900 text-white text-xs font-medium cursor-pointer"
              >
                Explore Universities
              </button>
            </div>
          ) : (
            savedUniObjects.map((uni) => (
              <div
                key={uni.id}
                className="bg-slate-50/70 p-3 rounded-lg border border-slate-200/80 flex items-center justify-between gap-2.5"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 truncate">{uni.name}</p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {uni.city}, {uni.state} · NAAC {uni.naacGrade}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onSelectUniForModal(uni)}
                    className="h-7 px-2.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-medium cursor-pointer"
                  >
                    View
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartAdmissionInquiry(uni)}
                    className="h-7 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-medium cursor-pointer"
                  >
                    Apply
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleSaveUniversity(uni.id)}
                    aria-label={`Remove ${uni.name} bookmark`}
                    className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 3. SCHOLARSHIPS SUB-PAGE */}
      {activeView === 'scholarships' && (
        <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 space-y-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          {savedSchObjects.length === 0 ? (
            <div className="py-6 text-center space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center mx-auto">
                <Award className="w-5 h-5" />
              </div>
              <p className="text-xs font-semibold text-slate-800">No scholarships bookmarked yet</p>
              <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
                Save COMPEX, ICCR, and SAARC merit tuition waivers to track deadlines.
              </p>
              <button
                type="button"
                onClick={onOpenExploreScholarships}
                className="h-8 px-3.5 rounded-lg bg-slate-900 text-white text-xs font-medium cursor-pointer"
              >
                Browse Scholarships
              </button>
            </div>
          ) : (
            savedSchObjects.map((sch) => (
              <div
                key={sch.id}
                className="bg-slate-50/70 p-3 rounded-lg border border-slate-200/80 flex items-center justify-between gap-2.5"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 truncate">{sch.title}</p>
                  <p className="text-[11px] text-emerald-700 font-medium truncate">{sch.coverage}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onSelectScholarshipForModal(sch)}
                    className="h-7 px-2.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-medium cursor-pointer"
                  >
                    Details
                  </button>
                  <a
                    href={sch.officialLink}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Open ${sch.title} official link`}
                    className="p-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => onToggleSaveScholarship(sch.id)}
                    aria-label={`Remove ${sch.title}`}
                    className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 4. DOCUMENT VAULT SUB-PAGE */}
      {activeView === 'documents' && (
        <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="bg-slate-50/70 p-2.5 rounded-lg border border-slate-200/80 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <select
              value={selectedDocType}
              onChange={(e) => setSelectedDocType(e.target.value)}
              className="flex-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-800"
            >
              <option value="Class 12 / NEB Transcript">Class 12 / NEB Transcript</option>
              <option value="Class 10 / SEE Marksheet">Class 10 / SEE Marksheet</option>
              <option value="Nepali Citizenship / Passport">Nepali Citizenship / Passport</option>
              <option value="Migration / Character Certificate">Migration / Character Certificate</option>
            </select>
            <input
              ref={docFileInputRef}
              type="file"
              accept=".pdf,image/jpeg,image/png,image/webp"
              data-testid="account-doc-file-input"
              onChange={onVerificationDocUpload}
              className="hidden"
            />
            <button
              type="button"
              data-testid="account-upload-doc-btn"
              disabled={isUploadingDoc}
              onClick={() => docFileInputRef.current?.click()}
              className="h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
            >
              {isUploadingDoc ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              <span>{isUploadingDoc ? 'Uploading...' : 'Upload Document'}</span>
            </button>
          </div>

          {allUploadedDocs.length === 0 ? (
            <div className="py-5 text-center space-y-1.5">
              <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center mx-auto">
                <FolderCheck className="w-5 h-5" />
              </div>
              <p className="text-xs font-semibold text-slate-800">No documents uploaded yet</p>
              <p className="text-[11px] text-slate-500">
                Upload NEB transcripts or citizenship scans once for faster admission reviews.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {allUploadedDocs.map((doc, idx) => (
                <div
                  key={`${doc.id}-${idx}`}
                  className="bg-slate-50/70 p-3 rounded-lg border border-slate-200/80 flex items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">{doc.name}</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {doc.fileName || 'Document attached'} · {doc.universityName}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-medium shrink-0 ${
                      doc.status === 'Verified'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-white text-slate-700 border border-slate-200'
                    }`}
                  >
                    {doc.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 5. PROFILE DETAILS SUB-PAGE (CLEAN, MINIMAL & FOCUSED ON EDIT PROFILE) */}
      {(activeView === 'profile' || activeView === 'academic') && (
        <div
          data-testid="account-profile-details-card"
          className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
        >
          {/* Minimal Completion Summary (no duplicate Verified badge or redundant details block) */}
          <div className="px-4 py-3.5 bg-slate-50/70 border-b border-slate-200/80 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  Profile Completion
                </span>
                <span className="text-xs font-semibold text-slate-700 tabular-nums">
                  {profileVerification.completionPercentage}%
                </span>
              </div>
              {!profileVerification.isVerified && (
                <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                  Missing fields: {profileVerification.missingFields.join(', ')}
                </p>
              )}
            </div>
            <span className="text-[11px] font-mono text-slate-500 tabular-nums shrink-0">
              {profileVerification.completedCount}/{profileVerification.totalRequiredCount} fields
            </span>
          </div>

          <div className="px-4 py-3.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenEditProfile}
              className="flex-1 sm:flex-none h-9 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit Profile</span>
            </button>
            <button
              type="button"
              onClick={onOpenUniMatch}
              className="flex-1 sm:flex-none h-9 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-teal-600" />
              <span>Run UniMatch</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
