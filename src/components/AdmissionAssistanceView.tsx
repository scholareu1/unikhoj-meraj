import React, { useState, useEffect } from 'react';
import {
  Plus,
  FileText,
  Upload,
  CheckCircle2,
  GraduationCap,
  Phone,
  Mail,
  MapPin,
  ShieldCheck,
  Trash2,
  ChevronDown,
  ChevronUp,
  Search,
  Printer,
  Share2,
  Check,
  Copy,
  Eye,
  X
} from 'lucide-react';
import { useUniKhoj } from '../context/UniKhojContext.tsx';
import type { DocumentUploadItem, ApplicationStage } from '../types/index.ts';
import {
  APPLICATION_TRACKER_STAGES,
  computeApplicationTrackerProgress
} from '../utils/platformEnhancements.ts';
import {
  createCompactAdmissionDocuments,
  validateAdmissionSubmission,
  resolveAdmissionViewState,
  mapStageToCompactTracker,
  resolveInitialApplyExpanded,
  TRACKER_FOUR_STEPS,
  type CompactAdmissionDocItem,
  type AdmissionFieldErrorKey
} from '../utils/admissionChecklist.ts';
import {
  onlineAdmissionService,
  type OnlineAdmissionApplicationPayload
} from '../services/supabaseService.ts';
import { shareWithNativeOrClipboard } from '../utils/matching.ts';
import { sanitizeUserFacingError, sanitizeUserFacingText } from '../utils/errorSanitizer.ts';
import { CompactAdmissionDrawer } from './admission/CompactAdmissionDrawer.tsx';
import {
  GLOBAL_TAB_RESET_EVENT,
  checkTrackingAuthGate,
  type PendingAuthAction
} from '../utils/navigationReset.ts';

interface AdmissionAssistanceViewProps {
  resetKey?: number;
  onRequireAuth?: (action: PendingAuthAction) => void;
}

export const AdmissionAssistanceView: React.FC<AdmissionAssistanceViewProps> = ({
  resetKey = 0,
  onRequireAuth
}) => {
  const {
    universities,
    inquiryPreselected,
    currentUser,
    submitInquiry,
    allInquiries,
    userApplications,
    uploadDocumentToInquiry,
    setSelectedUniForModal,
    isAdmin,
    deleteInquiry,
    updateInquiryStatus,
    admissionViewMode,
    setAdmissionViewMode
  } = useUniKhoj();

  const [isFormOpen, setIsFormOpen] = useState<boolean>(() =>
    Boolean(currentUser?.id) &&
    resolveInitialApplyExpanded(Boolean(inquiryPreselected.uni) || admissionViewMode === 'new')
  );
  const [trackerSearchQuery, setTrackerSearchQuery] = useState('');
  const [expandedCardIds, setExpandedCardIds] = useState<Record<string, boolean>>({});
  const [trackerShareToast, setTrackerShareToast] = useState<string>('');
  const [copiedTrackingId, setCopiedTrackingId] = useState<string | null>(null);

  // University & course state
  const [selectedUniId, setSelectedUniId] = useState<string>(
    inquiryPreselected.uni?.id || universities[0]?.id || ''
  );
  const selectedUni = universities.find((u) => u.id === selectedUniId) || universities[0];
  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    inquiryPreselected.course?.id || selectedUni?.courses[0]?.id || ''
  );

  // Applicant details state (auto-filled from logged-in student profile where available)
  const [studentName, setStudentName] = useState(currentUser?.name || '');
  const [studentEmail, setStudentEmail] = useState(currentUser?.email || '');
  const [studentPhone, setStudentPhone] = useState(currentUser?.phone || '');
  const [permanentAddress, setPermanentAddress] = useState(
    currentUser?.address || currentUser?.cityInNepal || ''
  );
  const [currentQualification, setCurrentQualification] = useState(
    currentUser?.qualification || currentUser?.currentEducation || 'NEB +2 Science'
  );
  const [marksPercentage, setMarksPercentage] = useState(
    typeof currentUser?.marksPercentage === 'number' ? String(currentUser.marksPercentage) : ''
  );

  // Validation error states
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<AdmissionFieldErrorKey, string>>>({});
  const [docErrors, setDocErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Keep auto-fill synced if user logs in; clear all draft tracking state immediately on sign-out
  useEffect(() => {
    if (!currentUser?.id) {
      setIsFormOpen(false);
      setStudentName('');
      setStudentEmail('');
      setStudentPhone('');
      setPermanentAddress('');
      setCurrentQualification('NEB +2 Science');
      setMarksPercentage('');
      setDocuments(createCompactAdmissionDocuments());
      setDocUrls({});
      setUploadingDocId(null);
      setPreviewingDoc(null);
      setLastSubmittedTrackingId(null);
      setCloudLookedUpApp(null);
      setTrackerSearchQuery('');
      setExpandedCardIds({});
      setFieldErrors({});
      setDocErrors({});
      setSubmitError(null);
      return;
    }
    setStudentName((prev) => prev || currentUser.name || '');
    setStudentEmail((prev) => prev || currentUser.email || '');
    setStudentPhone((prev) => prev || currentUser.phone || '');
    setPermanentAddress((prev) => prev || currentUser.address || currentUser.cityInNepal || '');
    if (currentUser.qualification || currentUser.currentEducation) {
      setCurrentQualification(currentUser.qualification || currentUser.currentEducation || 'NEB +2 Science');
    }
    if (typeof currentUser.marksPercentage === 'number') {
      setMarksPercentage((prev) => prev || String(currentUser.marksPercentage));
    }
  }, [currentUser]);

  // Sync preselected university from "Apply Now" on a University card (only when authenticated)
  useEffect(() => {
    if (inquiryPreselected.uni) {
      setSelectedUniId(inquiryPreselected.uni.id);
      if (inquiryPreselected.course) {
        setSelectedCourseId(inquiryPreselected.course.id);
      } else if (inquiryPreselected.uni.courses.length > 0) {
        setSelectedCourseId(inquiryPreselected.uni.courses[0].id);
      }
      const gate = checkTrackingAuthGate(currentUser?.id, 'open_tracking_form');
      if (gate.allowed) {
        setIsFormOpen(true);
      }
    }
  }, [inquiryPreselected, currentUser?.id]);

  // Sync form open when resumed directly after authentication
  useEffect(() => {
    if (admissionViewMode === 'new') {
      const gate = checkTrackingAuthGate(currentUser?.id, 'open_tracking_form');
      if (gate.allowed) {
        setIsFormOpen(true);
      } else {
        setIsFormOpen(false);
      }
    }
  }, [admissionViewMode, currentUser?.id]);

  // Compact Document Checklist (3 Mandatory + 4 Optional)
  const [documents, setDocuments] = useState<CompactAdmissionDocItem[]>(() =>
    createCompactAdmissionDocuments()
  );
  const [docUrls, setDocUrls] = useState<Record<string, string>>({});
  const [uploadingDocId, setUploadingDocId] = useState<string | null>(null);
  const [previewingDoc, setPreviewingDoc] = useState<DocumentUploadItem | null>(null);
  const [lastSubmittedTrackingId, setLastSubmittedTrackingId] = useState<string | null>(null);
  const [cloudLookedUpApp, setCloudLookedUpApp] =
    useState<OnlineAdmissionApplicationPayload | null>(null);
  const [isLookingUpTrackingId, setIsLookingUpTrackingId] = useState(false);

  const resetTrackingToRoot = (wipeDrafts = false) => {
    setIsFormOpen(false);
    setPreviewingDoc(null);
    setExpandedCardIds({});
    setTrackerSearchQuery('');
    setCloudLookedUpApp(null);
    setSubmitError(null);
    setFieldErrors({});
    setDocErrors({});
    if (wipeDrafts) {
      setDocuments(createCompactAdmissionDocuments());
      setDocUrls({});
      setUploadingDocId(null);
      setLastSubmittedTrackingId(null);
      setStudentName('');
      setStudentEmail('');
      setStudentPhone('');
      setPermanentAddress('');
      setMarksPercentage('');
    }
  };

  // Universal Pop-to-Root: react to both resetKey prop changes and global tab reset events
  const prevResetKeyRef = React.useRef(resetKey);
  useEffect(() => {
    if (resetKey !== prevResetKeyRef.current) {
      prevResetKeyRef.current = resetKey;
      resetTrackingToRoot(false);
    }
  }, [resetKey]);

  useEffect(() => {
    const handleTabReset = (e: Event) => {
      const custom = e as CustomEvent<{ tab?: string; reason?: string }>;
      if (custom.detail?.tab === 'admission') {
        resetTrackingToRoot(custom.detail?.reason === 'signout');
      }
    };
    window.addEventListener(GLOBAL_TAB_RESET_EVENT, handleTabReset);
    return () => window.removeEventListener(GLOBAL_TAB_RESET_EVENT, handleTabReset);
  }, []);

  const openApplicationForm = () => {
    const gate = checkTrackingAuthGate(currentUser?.id, 'open_tracking_form');
    if (!gate.allowed) {
      setIsFormOpen(false);
      onRequireAuth?.(gate.pendingAction);
      return;
    }
    setIsFormOpen(true);
    setAdmissionViewMode('new');
    setSubmitError(null);
    setFieldErrors({});
    setDocErrors({});
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const closeApplicationForm = () => {
    setIsFormOpen(false);
    setAdmissionViewMode('tracking');
    setSubmitError(null);
    setFieldErrors({});
    setDocErrors({});
  };

  const toggleCardAccordion = (inquiryId: string) => {
    setExpandedCardIds((prev) => ({
      ...prev,
      [inquiryId]: !prev[inquiryId]
    }));
  };

  const handleSelectUniversity = (uniId: string) => {
    setSelectedUniId(uniId);
    const nextUni = universities.find((u) => u.id === uniId);
    if (nextUni && nextUni.courses.length > 0) {
      setSelectedCourseId(nextUni.courses[0].id);
    }
  };

  const clearFieldError = (key: AdmissionFieldErrorKey) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setSubmitError(null);
  };

  const handleFileUpload = async (docId: string, file?: File) => {
    setUploadingDocId(docId);
    setSubmitError(null);
    // Immediately clear any red error highlight on this document slot
    setDocErrors((prev) => {
      if (!prev[docId]) return prev;
      const next = { ...prev };
      delete next[docId];
      return next;
    });

    try {
      const targetDoc = documents.find((d) => d.id === docId);
      const effectiveFile =
        file ||
        new File(
          [`UniKhoj Verified Student Document: ${targetDoc?.name || docId}`],
          `${(targetDoc?.shortLabel || docId).replace(/\s+/g, '_')}.pdf`,
          { type: 'application/pdf' }
        );

      const localPreviewUrl =
        typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
          ? URL.createObjectURL(effectiveFile)
          : '';
      const inferredMime =
        effectiveFile.type ||
        (/\.(jpg|jpeg|png|webp|gif)$/i.test(effectiveFile.name)
          ? 'image/jpeg'
          : 'application/pdf');
      const sizeKb = effectiveFile.size ? Math.max(120, Math.round(effectiveFile.size / 1024)) : 1240;
      const formattedSize = sizeKb > 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${sizeKb} KB`;
      const uploadedDate = new Date().toLocaleDateString('en-GB');

      setDocuments((prev) =>
        prev.map((d) =>
          d.id === docId
            ? {
                ...d,
                status: 'Uploaded',
                fileName: effectiveFile.name,
                fileSize: formattedSize,
                uploadedAt: uploadedDate,
                previewUrl: localPreviewUrl,
                mimeType: inferredMime
              }
            : d
        )
      );

      try {
        const signedUrl = await onlineAdmissionService.uploadDocumentFile(
          effectiveFile,
          studentName || currentUser?.name || 'nepali-student',
          docId
        );

        const finalPreviewUrl = localPreviewUrl || signedUrl;
        setDocUrls((prev) => ({ ...prev, [docId]: signedUrl || finalPreviewUrl }));
        if (!localPreviewUrl && signedUrl) {
          setDocuments((prev) =>
            prev.map((d) => (d.id === docId ? { ...d, previewUrl: signedUrl } : d))
          );
        }
      } catch (uploadErr) {
        console.warn('Secure document upload failed:', uploadErr instanceof Error ? uploadErr.message : uploadErr);
      }
    } finally {
      setUploadingDocId(null);
    }
  };

  const handleRemoveDoc = (docId: string) => {
    setDocUrls((prev) => {
      const next = { ...prev };
      delete next[docId];
      return next;
    });
    setDocuments((prev) =>
      prev.map((d) =>
        d.id === docId
          ? {
              ...d,
              status: 'Not Uploaded',
              fileName: undefined,
              fileSize: undefined,
              uploadedAt: undefined,
              previewUrl: undefined,
              mimeType: undefined
            }
          : d
      )
    );
  };

  const handleLookupTrackingId = async (queryId: string) => {
    const clean = queryId.trim().toUpperCase();
    if (!clean) {
      setCloudLookedUpApp(null);
      return;
    }
    setIsLookingUpTrackingId(true);
    try {
      const found = await onlineAdmissionService.getApplicationByTrackingId(clean);
      setCloudLookedUpApp(found);
    } finally {
      setIsLookingUpTrackingId(false);
    }
  };

  const handleCopyTrackingId = async (trackingId: string) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(trackingId);
      }
    } catch {
      // ignore clipboard permissions error in sandbox
    }
    setCopiedTrackingId(trackingId);
    setTrackerShareToast(`Copied Tracking ID: ${trackingId}`);
    setTimeout(() => {
      setCopiedTrackingId((prev) => (prev === trackingId ? null : prev));
      setTrackerShareToast('');
    }, 2400);
  };

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();

    const gate = checkTrackingAuthGate(currentUser?.id, 'open_tracking_form');
    if (!gate.allowed || !currentUser?.id) {
      setIsFormOpen(false);
      setSubmitError(gate.message);
      onRequireAuth?.(gate.pendingAction);
      return;
    }

    const validation = validateAdmissionSubmission({
      studentName,
      studentPhone,
      studentEmail,
      permanentAddress,
      marksPercentage,
      documents
    });

    if (!validation.valid) {
      setFieldErrors(validation.fieldErrors);
      setDocErrors(validation.docErrors);
      const missingCount =
        Object.keys(validation.fieldErrors).length + Object.keys(validation.docErrors).length;
      setSubmitError(
        `Please complete the ${missingCount} highlighted required item${missingCount > 1 ? 's' : ''} below before submitting.`
      );
      if (validation.firstErrorTargetId && typeof document !== 'undefined') {
        const el = document.getElementById(validation.firstErrorTargetId);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    setFieldErrors({});
    setDocErrors({});
    setSubmitError(null);
    setIsSubmitting(true);

    const courseObj =
      selectedUni?.courses.find((c) => c.id === selectedCourseId) || selectedUni?.courses[0];
    const resolvedEmail = (studentEmail || currentUser?.email || '').trim().toLowerCase();
    const parsedMarks = parseFloat(marksPercentage) || 75;
    const targetProgramName = courseObj
      ? `${courseObj.name} (${courseObj.degree})`
      : 'Bachelor Program';

    try {
      const supaAdmission = await onlineAdmissionService.submitOnlineAdmission({
        user_id: currentUser.id,
        requireAuth: true,
        target_university: selectedUni.name,
        target_program: targetProgramName,
        full_name: studentName.trim(),
        email: resolvedEmail,
        whatsapp_number: studentPhone.trim(),
        permanent_address_nepal: permanentAddress.trim(),
        highest_qualification: currentQualification,
        class_12_percentage: parsedMarks,
        class_10_marksheet_url: docUrls['doc-see'] || '',
        class_12_transcript_url: docUrls['doc-12-trans'] || '',
        citizenship_or_passport_url: docUrls['doc-cit'] || '',
        application_status: 'Inquiry Submitted'
      });

      const generatedTrackingId = supaAdmission.tracking_id;
      setLastSubmittedTrackingId(generatedTrackingId);
      setCloudLookedUpApp(null);

      const inquiryPayload = {
        id: generatedTrackingId,
        userId: currentUser.id,
        studentName: studentName.trim(),
        studentEmail: resolvedEmail,
        studentPhone: studentPhone.trim(),
        permanentAddressNepal: permanentAddress.trim(),
        selectedUniversityId: selectedUni.id,
        selectedUniversityName: selectedUni.name,
        selectedCourseId: courseObj ? courseObj.id : 'course-gen',
        selectedCourseName: courseObj ? courseObj.name : 'Bachelor Program',
        currentQualification,
        marksPercentage: parsedMarks,
        status: 'Inquiry Submitted' as ApplicationStage,
        counselorNotes: `Tracking ID: ${generatedTrackingId}. Application received for ${selectedUni.name} (${targetProgramName}).`,
        documents,
        consentGiven: true
      };

      fetch('/api/applications', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...inquiryPayload, source: 'tracking' })
      }).catch(() => {});

      submitInquiry(inquiryPayload);

      // Reset documents for future applications & switch cleanly to Tracker view
      setDocuments(createCompactAdmissionDocuments());
      setDocUrls({});
      setIsFormOpen(false);
      setAdmissionViewMode('tracking');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : undefined;
      setSubmitError(
        sanitizeUserFacingError(msg, 'Failed to submit application. Please try again.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const userInquiries = isAdmin ? allInquiries : userApplications;
  const stages: ApplicationStage[] = APPLICATION_TRACKER_STAGES;

  const filteredTrackedInquiries = userInquiries.filter((inq) => {
    const q = trackerSearchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      inq.id.toLowerCase().includes(q) ||
      inq.studentName.toLowerCase().includes(q) ||
      inq.selectedUniversityName.toLowerCase().includes(q) ||
      inq.selectedCourseName.toLowerCase().includes(q)
    );
  });

  // Strict mutually-exclusive view state: 'apply_cta' | 'form' | 'tracker'
  const activeViewState = resolveAdmissionViewState({
    isFormOpen,
    submittedApplicationsCount: userInquiries.length,
    isAuthenticated: Boolean(currentUser?.id)
  });

  const handleShareTracker = async () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://unikhoj.com';
    const topApp = filteredTrackedInquiries[0];
    const shareUrl = `${origin}/admission`;
    const shareText = topApp
      ? `UniKhoj Admission Tracker (${topApp.id}): ${topApp.selectedUniversityName} — ${topApp.selectedCourseName} | Status: ${topApp.status}`
      : 'Track your live Indian University Admission status on UniKhoj.';
    await shareWithNativeOrClipboard({
      title: 'UniKhoj Online Admission Tracker',
      text: shareText,
      url: shareUrl
    });
    setTrackerShareToast('Tracking link copied to clipboard');
    setTimeout(() => setTrackerShareToast(''), 2800);
  };

  return (
    <div
      data-testid="admission-page-root"
      data-view-state={activeViewState}
      className="max-w-5xl mx-auto px-3 sm:px-6 py-3 sm:py-5 space-y-3.5 animate-fadeIn w-full max-w-full overflow-x-hidden"
    >
      {trackerShareToast && (
        <div
          role="status"
          data-testid="tracker-share-toast"
          className="no-print fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#0B2545] text-white text-xs font-bold shadow-2xl border border-emerald-400/40 flex items-center gap-2 animate-fadeIn whitespace-nowrap"
        >
          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>{trackerShareToast}</span>
        </div>
      )}

      {/* ===================================================================
          STATE 1: INITIAL EMPTY STATE — Prominent Glassmorphic "+ Apply" Box ONLY
         =================================================================== */}
      {activeViewState === 'apply_cta' && (
        <div className="space-y-3 animate-fadeIn">
          <button
            type="button"
            data-testid="admission-apply-cta-box"
            onClick={openApplicationForm}
            className="glass-admission-cta group w-full rounded-3xl px-5 py-10 sm:py-12 cursor-pointer flex flex-col items-center justify-center text-center"
          >
            <div className="relative z-10 flex flex-col items-center gap-2.5">
              <div className="w-16 h-16 rounded-full bg-[#0B2545] text-white flex items-center justify-center shadow-lg transition-all duration-300 group-hover:scale-105 group-hover:shadow-[#00D4BF]/30">
                <Plus className="w-8 h-8 text-[#00D4BF]" strokeWidth={2.5} />
              </div>
              <div className="space-y-0.5">
                <h1 className="text-xl sm:text-2xl font-extrabold font-display text-[#0B2545] tracking-tight leading-tight">
                  Apply
                </h1>
                <p className="text-xs sm:text-[13px] font-medium text-slate-600 leading-snug">
                  Start a New Online Admission Application
                </p>
              </div>
            </div>
          </button>

          {/* Subtle single-row Tracking ID Lookup for returning students checking a code */}
          <div className="glass-admission-panel rounded-2xl px-3.5 py-2.5 flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
              <input
                type="text"
                data-testid="tracker-search-input"
                value={trackerSearchQuery}
                onChange={(e) => {
                  const val = e.target.value;
                  setTrackerSearchQuery(val);
                  if (val.trim().toUpperCase().startsWith('US-')) {
                    handleLookupTrackingId(val);
                  } else if (!val.trim()) {
                    setCloudLookedUpApp(null);
                  }
                }}
                placeholder="Already applied? Enter Tracking ID (e.g., US-123456)"
                className="glass-account-input h-8.5 pl-8 pr-2.5 rounded-xl text-xs text-slate-900 w-full"
              />
            </div>
            <button
              type="button"
              data-testid="tracker-lookup-btn"
              onClick={() => handleLookupTrackingId(trackerSearchQuery)}
              disabled={isLookingUpTrackingId}
              className="h-8.5 px-3.5 rounded-xl text-xs font-bold text-[#0B2545] glass-admission-sub hover:text-teal-700 shrink-0 cursor-pointer whitespace-nowrap"
            >
              {isLookingUpTrackingId ? '...' : 'Track ID'}
            </button>
          </div>

          {cloudLookedUpApp && (
            <div
              data-testid="cloud-tracking-lookup-result"
              className="glass-admission-panel p-3.5 rounded-2xl space-y-1.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono font-extrabold text-[#0B2545]">
                    {cloudLookedUpApp.tracking_id}
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className="font-bold text-slate-900 truncate">
                    {cloudLookedUpApp.full_name} — {cloudLookedUpApp.target_university}
                  </span>
                </div>
                <span className="text-[11px] font-bold text-emerald-700">
                  {cloudLookedUpApp.application_status || 'Submitted'}
                </span>
              </div>
              <div className="text-[11px] text-slate-600">
                {cloudLookedUpApp.target_program} · {cloudLookedUpApp.highest_qualification} (
                {cloudLookedUpApp.class_12_percentage}%)
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================
          STATE 2: COMPACT APPLICATION FORM (Strictly Replaces + Apply & Tracker)
         =================================================================== */}
      {activeViewState === 'form' && (
        <CompactAdmissionDrawer
          universities={universities}
          selectedUniId={selectedUniId}
          selectedCourseId={selectedCourseId}
          onSelectUniversity={handleSelectUniversity}
          onSelectCourse={setSelectedCourseId}
          onViewUniversityProfile={setSelectedUniForModal}
          studentName={studentName}
          studentEmail={studentEmail}
          studentPhone={studentPhone}
          permanentAddress={permanentAddress}
          currentQualification={currentQualification}
          marksPercentage={marksPercentage}
          onChangeName={(v) => {
            setStudentName(v);
            clearFieldError('studentName');
          }}
          onChangeEmail={(v) => {
            setStudentEmail(v);
            clearFieldError('studentEmail');
          }}
          onChangePhone={(v) => {
            setStudentPhone(v);
            clearFieldError('studentPhone');
          }}
          onChangeAddress={(v) => {
            setPermanentAddress(v);
            clearFieldError('permanentAddress');
          }}
          onChangeQualification={setCurrentQualification}
          onChangeMarks={(v) => {
            setMarksPercentage(v);
            clearFieldError('marksPercentage');
          }}
          fieldErrors={fieldErrors}
          docErrors={docErrors}
          documents={documents}
          uploadingDocId={uploadingDocId}
          onUploadDocument={handleFileUpload}
          onRemoveDocument={handleRemoveDoc}
          onPreviewDocument={setPreviewingDoc}
          isSubmitting={isSubmitting}
          submitError={submitError}
          onSubmit={handleSubmitApplication}
          onClose={closeApplicationForm}
          hasExistingApplications={userInquiries.length > 0}
        />
      )}

      {/* ===================================================================
          STATE 3: PROFESSIONAL "ALREADY APPLIED" APPLICATION TRACKER UI
         =================================================================== */}
      {activeViewState === 'tracker' && (
        <section
          data-testid="online-admission-tracker-view"
          className="space-y-3 animate-fadeIn"
          aria-label="Application Tracker"
        >
          {/* Print-Only Header */}
          <div
            data-testid="tracker-print-report-header"
            className="hidden print:block border-b-2 border-[#0B2545] pb-3 mb-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-lg font-extrabold text-[#0B2545]">
                  UniKhoj — Online Admission Tracking Summary
                </div>
                <div className="text-xs text-slate-600">Student Application Progress Report</div>
              </div>
              <div className="text-right text-xs text-slate-700 font-semibold">
                <a href="mailto:unikhoj.hq@gmail.com" className="text-slate-700 hover:underline">
                  unikhoj.hq@gmail.com
                </a>
              </div>
            </div>
          </div>

          {/* Post-Submission Confirmation Strip */}
          {lastSubmittedTrackingId && (
            <div
              data-testid="submission-tracking-id-banner"
              className="glass-admission-panel rounded-2xl px-3.5 py-2.5 border border-emerald-300/80 flex items-center justify-between gap-2.5"
            >
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="text-xs font-semibold text-slate-900 truncate">
                  Application submitted · Tracking ID:{' '}
                  <strong className="font-mono text-teal-800">{lastSubmittedTrackingId}</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setLastSubmittedTrackingId(null)}
                className="text-[11px] font-bold text-slate-500 hover:text-slate-900 cursor-pointer shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Executive Glassmorphic Tracker Header + Compact "+ New Application" Button */}
          <div
            data-testid="tracker-lower-header"
            className="glass-admission-panel rounded-2xl px-3.5 py-3 space-y-2.5 no-print"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex items-center gap-1.5">
                <h1 className="text-[13.5px] sm:text-base font-extrabold font-display text-slate-900 whitespace-nowrap">
                  Application Tracker
                </h1>
                <span className="text-[11px] font-bold text-slate-500 tabular-nums shrink-0">
                  ({userInquiries.length})
                </span>
              </div>

              <button
                type="button"
                data-testid="admission-new-app-btn"
                onClick={openApplicationForm}
                className="h-7.5 sm:h-8 px-2.5 sm:px-3 rounded-xl bg-[#0B2545] hover:bg-[#133560] text-white text-[11px] sm:text-[11.5px] font-bold inline-flex items-center gap-1 sm:gap-1.5 shadow-sm transition-all cursor-pointer active:scale-95 whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5 text-[#00D4BF]" strokeWidth={2.5} />
                <span>New Application</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 w-full">
              <div className="relative flex-1 min-w-0">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
                <input
                  type="text"
                  data-testid="tracker-search-input"
                  value={trackerSearchQuery}
                  onChange={(e) => {
                    const val = e.target.value;
                    setTrackerSearchQuery(val);
                    if (val.trim().toUpperCase().startsWith('US-')) {
                      handleLookupTrackingId(val);
                    } else if (!val.trim()) {
                      setCloudLookedUpApp(null);
                    }
                  }}
                  placeholder="Filter by Tracking ID (US-...) or university"
                  className="glass-account-input h-8 pl-8 pr-2.5 rounded-xl text-xs text-slate-900 w-full"
                />
              </div>

              <button
                type="button"
                data-testid="tracker-lookup-btn"
                onClick={() => handleLookupTrackingId(trackerSearchQuery)}
                disabled={isLookingUpTrackingId}
                className="h-8 px-2.5 rounded-xl text-[11px] font-bold text-[#0B2545] glass-admission-sub hover:text-teal-700 shrink-0 cursor-pointer whitespace-nowrap"
              >
                {isLookingUpTrackingId ? '...' : 'Check ID'}
              </button>

              <button
                type="button"
                data-testid="tracker-share-btn"
                aria-label="Share tracking link"
                onClick={handleShareTracker}
                className="h-8 px-2.5 rounded-xl text-[11px] font-semibold text-slate-700 glass-admission-sub inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5 text-[#0B2545]" />
                <span className="hidden sm:inline">Share</span>
              </button>

              <button
                type="button"
                data-testid="tracker-print-pdf-btn"
                aria-label="Print or save PDF"
                onClick={() => window.print()}
                className="h-8 px-2.5 rounded-xl text-[11px] font-semibold text-slate-700 glass-admission-sub inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-slate-600" />
                <span className="hidden sm:inline">PDF</span>
              </button>
            </div>
          </div>

          {cloudLookedUpApp &&
            !filteredTrackedInquiries.some(
              (inq) =>
                inq.id.toUpperCase() === (cloudLookedUpApp.tracking_id || '').toUpperCase()
            ) && (
            <div
              data-testid="cloud-tracking-lookup-result"
              className="glass-admission-panel p-3.5 rounded-2xl space-y-1.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono font-extrabold text-[#0B2545]">
                    {cloudLookedUpApp.tracking_id}
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className="font-bold text-slate-900 truncate">
                    {cloudLookedUpApp.full_name} — {cloudLookedUpApp.target_university}
                  </span>
                </div>
                <span className="text-[11px] font-bold text-emerald-700">
                  {cloudLookedUpApp.application_status || 'Submitted'}
                </span>
              </div>
              <div className="text-[11px] text-slate-600">
                {cloudLookedUpApp.target_program} · {cloudLookedUpApp.highest_qualification} (
                {cloudLookedUpApp.class_12_percentage}%)
              </div>
            </div>
          )}

          {/* Application Tracker Cards */}
          {filteredTrackedInquiries.length === 0 ? (
            <div className="glass-admission-panel rounded-2xl px-4 py-5 text-center text-xs text-slate-600">
              No matching applications found for &ldquo;{trackerSearchQuery}&rdquo;.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredTrackedInquiries.map((inquiry) => {
                const progress = computeApplicationTrackerProgress(inquiry);
                const trackerMeta = mapStageToCompactTracker(inquiry.status);
                const isExpanded = Boolean(expandedCardIds[inquiry.id]);
                const isCopied = copiedTrackingId === inquiry.id;

                const statusPillClass =
                  trackerMeta.pillTone === 'emerald'
                    ? 'bg-emerald-500/15 text-emerald-800 border-emerald-400/40'
                    : trackerMeta.pillTone === 'amber'
                    ? 'bg-amber-500/15 text-amber-800 border-amber-400/40'
                    : 'bg-blue-500/15 text-blue-800 border-blue-400/40';

                return (
                  <article
                    key={inquiry.id}
                    data-testid={`tracked-application-card-${inquiry.id}`}
                    className="glass-admission-panel rounded-2xl overflow-hidden transition-all"
                  >
                    <div className="p-3.5 sm:p-4 space-y-3">
                      {/* TOP ROW: University Name, Selected Course, Live Status Pill */}
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="min-w-0 flex-1">
                          <h2 className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug truncate">
                            {inquiry.selectedUniversityName}
                          </h2>
                          <p className="text-xs font-semibold text-teal-800 truncate mt-0.5">
                            {inquiry.selectedCourseName}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {isAdmin ? (
                            <>
                              <select
                                value={inquiry.status}
                                onChange={(e) =>
                                  updateInquiryStatus(inquiry.id, e.target.value as ApplicationStage)
                                }
                                className="glass-account-input px-2 py-1 rounded-lg text-[11px] font-bold text-slate-900"
                              >
                                {stages.map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => deleteInquiry(inquiry.id)}
                                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                                title="Delete Application"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          ) : (
                            <span
                              data-testid={`tracker-status-pill-${inquiry.id}`}
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border whitespace-nowrap ${statusPillClass}`}
                            >
                              {trackerMeta.statusLabel}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* TRACKING ID BAR: Monospace Glass Badge + One-Tap Copy + "Track Status" Toggle */}
                      <div className="glass-admission-sub rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[10.5px] font-semibold text-slate-500">
                            Tracking ID
                          </span>
                          <span
                            data-testid={`tracker-id-badge-${inquiry.id}`}
                            className="font-mono text-xs font-extrabold text-[#0B2545] bg-white/75 border border-white/90 px-2 py-0.5 rounded-lg select-all"
                          >
                            {inquiry.id}
                          </span>
                          <button
                            type="button"
                            data-testid={`copy-tracking-id-${inquiry.id}`}
                            onClick={() => handleCopyTrackingId(inquiry.id)}
                            aria-label={`Copy Tracking ID ${inquiry.id}`}
                            className="h-6.5 px-2 rounded-lg bg-white/75 hover:bg-white border border-white/90 text-[10.5px] font-bold text-slate-700 hover:text-[#0B2545] inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            {isCopied ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-600" />
                                <span className="text-emerald-700">Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </div>

                        <button
                          type="button"
                          data-testid={`toggle-application-details-${inquiry.id}`}
                          onClick={() => toggleCardAccordion(inquiry.id)}
                          className="h-7 px-2.5 rounded-lg bg-[#0B2545] hover:bg-[#133560] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                        >
                          <span>{isExpanded ? 'Hide Details' : 'Track Status'}</span>
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5 text-[#00D4BF]" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5 text-[#00D4BF]" />
                          )}
                        </button>
                      </div>

                      {/* COMPACT 4-STEP PROGRESS STEPPER: Applied → Verified → University Review → Offer Letter */}
                      <div className="pt-1" data-testid="tracker-mini-progress-bar">
                        <div className="relative flex items-center justify-between">
                          <div className="absolute left-4 right-4 top-2.5 h-1 bg-white/70 rounded-full z-0" />
                          <div
                            className="absolute left-4 top-2.5 h-1 bg-gradient-to-r from-teal-500 to-[#0B2545] rounded-full z-0 transition-all duration-500"
                            style={{
                              width: `calc(${Math.max(
                                0,
                                (trackerMeta.stepIndex / (TRACKER_FOUR_STEPS.length - 1)) * 90
                              )}%)`
                            }}
                          />

                          {TRACKER_FOUR_STEPS.map((stepLabel, sIdx) => {
                            const isDone = sIdx <= trackerMeta.stepIndex;
                            const isCurrent = sIdx === trackerMeta.stepIndex;

                            return (
                              <div
                                key={stepLabel}
                                className="relative z-10 flex flex-col items-center text-center flex-1 min-w-0"
                              >
                                <div
                                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[9.5px] font-black transition-all ${
                                    isCurrent
                                      ? 'bg-[#0B2545] text-[#00D4BF] ring-4 ring-teal-500/20 shadow-xs'
                                      : isDone
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-white/85 text-slate-400 border border-white'
                                  }`}
                                >
                                  {isDone ? '✓' : sIdx + 1}
                                </div>
                                <span
                                  className={`text-[9.5px] sm:text-[10.5px] mt-1 leading-tight whitespace-nowrap px-0.5 ${
                                    isCurrent
                                      ? 'font-extrabold text-[#0B2545]'
                                      : isDone
                                      ? 'font-semibold text-emerald-700'
                                      : 'text-slate-400 font-medium'
                                  }`}
                                >
                                  {stepLabel === 'University Review' ? (
                                    <>
                                      <span className="sm:hidden">Uni Review</span>
                                      <span className="hidden sm:inline">{stepLabel}</span>
                                    </>
                                  ) : (
                                    stepLabel
                                  )}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Expanded Track Status Details & Submitted Documents */}
                    {isExpanded && (
                      <div className="px-3.5 pb-3.5 pt-3 border-t border-white/50 bg-white/25 space-y-3 animate-fadeIn">
                        <div
                          data-testid="tracker-student-profile-box"
                          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs"
                        >
                          <div className="glass-admission-sub p-2 rounded-xl">
                            <span className="text-[10px] text-slate-500 block">Applicant</span>
                            <span className="font-bold text-slate-900">{inquiry.studentName}</span>
                          </div>
                          <div className="glass-admission-sub p-2 rounded-xl">
                            <span className="text-[10px] text-slate-500 block">Phone / WhatsApp</span>
                            <span className="font-bold text-slate-900 flex items-center gap-1">
                              <Phone className="w-3 h-3 text-emerald-600 shrink-0" />
                              {inquiry.studentPhone}
                            </span>
                          </div>
                          <div className="glass-admission-sub p-2 rounded-xl">
                            <span className="text-[10px] text-slate-500 block">Email</span>
                            <span className="font-bold text-slate-900 flex items-center gap-1 truncate">
                              <Mail className="w-3 h-3 text-blue-600 shrink-0" />
                              <span className="truncate">{inquiry.studentEmail}</span>
                            </span>
                          </div>
                          <div className="glass-admission-sub p-2 rounded-xl">
                            <span className="text-[10px] text-slate-500 block">City (Nepal)</span>
                            <span className="font-bold text-slate-900 flex items-center gap-1 truncate">
                              <MapPin className="w-3 h-3 text-teal-600 shrink-0" />
                              <span className="truncate">{inquiry.permanentAddressNepal}</span>
                            </span>
                          </div>
                          <div className="glass-admission-sub p-2 rounded-xl">
                            <span className="text-[10px] text-slate-500 block">Qualification</span>
                            <span className="font-bold text-slate-900 flex items-center gap-1">
                              <GraduationCap className="w-3 h-3 text-[#0B2545] shrink-0" />
                              {inquiry.currentQualification}
                            </span>
                          </div>
                          <div className="glass-admission-sub p-2 rounded-xl">
                            <span className="text-[10px] text-slate-500 block">Score</span>
                            <span className="font-bold text-emerald-700 tabular-nums">
                              {inquiry.marksPercentage}%
                            </span>
                          </div>
                        </div>

                        {inquiry.counselorNotes && (
                          <div className="glass-admission-sub px-3 py-2 rounded-xl text-[11.5px] text-slate-700">
                            {sanitizeUserFacingText(inquiry.counselorNotes)}
                          </div>
                        )}

                        <div className="space-y-2" data-testid="tracker-uploaded-documents">
                          <div className="flex items-center justify-between text-[11px] font-bold text-slate-800">
                            <span className="flex items-center gap-1.5">
                              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                              Documents ({progress.uploadedDocsCount}/{progress.totalDocsCount})
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                            {inquiry.documents.map((d) => {
                              const isUp = d.status === 'Uploaded' || d.status === 'Verified';
                              return (
                                <div
                                  key={d.id}
                                  className="glass-admission-sub px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-xs"
                                >
                                  <div className="min-w-0">
                                    <div className="font-bold text-slate-900 text-[11px] truncate">
                                      {d.name}
                                    </div>
                                    <div className="text-[10px] text-slate-500 truncate">
                                      {isUp ? d.fileName || d.status : d.required ? 'Required' : 'Optional'}
                                    </div>
                                  </div>

                                  {!isUp ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const gate = checkTrackingAuthGate(
                                          currentUser?.id,
                                          'tracking_upload_document'
                                        );
                                        if (!gate.allowed) {
                                          onRequireAuth?.(gate.pendingAction);
                                          return;
                                        }
                                        uploadDocumentToInquiry(inquiry.id, d.id, {
                                          fileName: `${d.name.split(' ')[0]}_upload.pdf`,
                                          fileSize: '1.2 MB'
                                        });
                                      }}
                                      className="h-7 px-2 rounded-lg bg-[#0B2545] text-white font-bold text-[10px] shrink-0 flex items-center gap-1 cursor-pointer"
                                    >
                                      <Upload className="w-3 h-3 text-[#00D4BF]" />
                                      <span>Upload</span>
                                    </button>
                                  ) : (
                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => setPreviewingDoc(d)}
                                        className="w-7 h-7 rounded-lg bg-white/80 text-blue-700 flex items-center justify-center cursor-pointer"
                                        aria-label={`Preview ${d.name}`}
                                      >
                                        <Eye className="w-3.5 h-3.5" />
                                      </button>
                                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Glassmorphic Document Preview Modal */}
      {previewingDoc && (
        <div
          data-testid="document-preview-modal"
          className="fixed inset-0 z-50 glass-modal-scrim flex items-center justify-center p-4 animate-fadeIn"
          onClick={() => setPreviewingDoc(null)}
        >
          <div
            className="glass-auth-modal rounded-2xl max-w-xl w-full max-h-[85vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 bg-[#0B2545] text-white flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-bold truncate">{previewingDoc.name}</h3>
                <p className="text-[11px] text-slate-300 truncate">
                  {previewingDoc.fileName || 'Document'} · {previewingDoc.fileSize || 'Verified'}
                </p>
              </div>
              <button
                type="button"
                data-testid="close-document-preview-btn"
                onClick={() => setPreviewingDoc(null)}
                aria-label="Close document preview"
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto flex-1">
              {previewingDoc.previewUrl &&
              (previewingDoc.mimeType?.startsWith('image/') ||
                /\.(jpg|jpeg|png|webp|gif)$/i.test(previewingDoc.fileName || '')) ? (
                <div className="rounded-xl bg-white/80 p-2.5 flex items-center justify-center">
                  <img
                    src={previewingDoc.previewUrl}
                    alt={previewingDoc.fileName || previewingDoc.name}
                    className="max-h-[52vh] w-auto object-contain rounded-lg"
                  />
                </div>
              ) : (
                <div className="p-5 rounded-xl bg-white/75 text-center space-y-2.5">
                  <div className="w-11 h-11 rounded-2xl bg-[#0B2545]/10 text-[#0B2545] flex items-center justify-center mx-auto">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="text-sm font-bold text-slate-900">
                    {previewingDoc.fileName || `${previewingDoc.name}.pdf`}
                  </div>
                  <p className="text-xs text-slate-500">
                    {previewingDoc.description} · {previewingDoc.fileSize || '1.2 MB'}
                  </p>
                  {previewingDoc.previewUrl && (
                    <a
                      href={previewingDoc.previewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B2545] text-white text-xs font-bold no-underline"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Open File</span>
                    </a>
                  )}
                </div>
              )}
            </div>

            <div className="px-4 py-2.5 border-t border-white/50 flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewingDoc(null)}
                className="px-4 py-1.5 rounded-xl bg-[#0B2545] text-white text-xs font-bold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
