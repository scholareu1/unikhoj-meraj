import React, { useState, useRef, useEffect } from 'react';
import {
  Camera,
  GraduationCap,
  Award,
  FileCheck2,
  ShieldCheck,
  FileText,
  BookOpen,
  Building2,
  ChevronDown,
  Search,
  Check,
  Upload,
  Eye,
  Trash2,
  X,
  ArrowLeft,
  ArrowRight,
  AlertCircle,
  MapPin,
  Users,
  Wallet
} from 'lucide-react';
import type { University, DocumentUploadItem } from '../../types/index.ts';
import type {
  CompactAdmissionDocItem,
  AdmissionDocIconKey,
  AdmissionFieldErrorKey
} from '../../utils/admissionChecklist.ts';
import { getCompactChecklistSummary } from '../../utils/admissionChecklist.ts';
import {
  sanitizeNepalPhoneInput,
  getNepalPhoneMaxLength
} from '../../utils/phoneValidation.ts';
import { UniversityLogo } from '../UniversityLogo.tsx';

interface CompactAdmissionDrawerProps {
  universities: University[];
  selectedUniId: string;
  selectedCourseId: string;
  onSelectUniversity: (uniId: string) => void;
  onSelectCourse: (courseId: string) => void;
  onViewUniversityProfile: (uni: University) => void;
  studentName: string;
  studentEmail: string;
  studentPhone: string;
  permanentAddress: string;
  currentQualification: string;
  marksPercentage: string;
  onChangeName: (v: string) => void;
  onChangeEmail: (v: string) => void;
  onChangePhone: (v: string) => void;
  onChangeAddress: (v: string) => void;
  onChangeQualification: (v: string) => void;
  onChangeMarks: (v: string) => void;
  fieldErrors: Partial<Record<AdmissionFieldErrorKey, string>>;
  docErrors: Record<string, string>;
  documents: CompactAdmissionDocItem[];
  uploadingDocId: string | null;
  onUploadDocument: (docId: string, file?: File) => void;
  onRemoveDocument: (docId: string) => void;
  onPreviewDocument: (doc: DocumentUploadItem) => void;
  isSubmitting: boolean;
  submitError: string | null;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
  hasExistingApplications: boolean;
}

const DOC_ICON_MAP: Record<AdmissionDocIconKey, React.FC<{ className?: string }>> = {
  class10: FileText,
  class12: GraduationCap,
  citizenship: ShieldCheck,
  photo: Camera,
  character: Award,
  migration: FileCheck2,
  passport: BookOpen
};

export const CompactAdmissionDrawer: React.FC<CompactAdmissionDrawerProps> = ({
  universities,
  selectedUniId,
  selectedCourseId,
  onSelectUniversity,
  onSelectCourse,
  onViewUniversityProfile,
  studentName,
  studentEmail,
  studentPhone,
  permanentAddress,
  currentQualification,
  marksPercentage,
  onChangeName,
  onChangeEmail,
  onChangePhone,
  onChangeAddress,
  onChangeQualification,
  onChangeMarks,
  fieldErrors,
  docErrors,
  documents,
  uploadingDocId,
  onUploadDocument,
  onRemoveDocument,
  onPreviewDocument,
  isSubmitting,
  submitError,
  onSubmit,
  onClose,
  hasExistingApplications
}) => {
  const [isUniDropdownOpen, setIsUniDropdownOpen] = useState(false);
  const [uniDropdownSearch, setUniDropdownSearch] = useState('');
  const [isCourseDropdownOpen, setIsCourseDropdownOpen] = useState(false);

  const uniDropdownRef = useRef<HTMLDivElement | null>(null);
  const courseDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (uniDropdownRef.current && !uniDropdownRef.current.contains(event.target as Node)) {
        setIsUniDropdownOpen(false);
      }
      if (courseDropdownRef.current && !courseDropdownRef.current.contains(event.target as Node)) {
        setIsCourseDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectedUni = universities.find((u) => u.id === selectedUniId) || universities[0];
  const selectedCourse =
    selectedUni?.courses.find((c) => c.id === selectedCourseId) || selectedUni?.courses[0];

  const filteredUniversities = universities.filter((u) => {
    const q = uniDropdownSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.name.toLowerCase().includes(q) ||
      u.shortName.toLowerCase().includes(q) ||
      u.city.toLowerCase().includes(q) ||
      u.state.toLowerCase().includes(q)
    );
  });

  const mandatoryDocs = documents.filter((d) => d.required);
  const optionalDocs = documents.filter((d) => !d.required);
  const checklistSummary = getCompactChecklistSummary(documents);

  const renderDocCard = (doc: CompactAdmissionDocItem) => {
    const IconComponent = DOC_ICON_MAP[doc.iconKey] || FileCheck2;
    const isUploaded = doc.status === 'Uploaded' || doc.status === 'Verified';
    const isUploading = uploadingDocId === doc.id;
    const errorText = docErrors[doc.id];

    return (
      <div
        key={doc.id}
        id={`admission-doc-${doc.id}`}
        data-testid={`checklist-item-${doc.id}`}
        className="space-y-1"
      >
        <div
          className={`glass-admission-sub rounded-xl px-2.5 py-2 flex items-center justify-between gap-2 transition-all ${
            errorText
              ? '!border-red-500 !bg-red-50/45 ring-2 ring-red-500/20'
              : isUploaded
              ? '!border-emerald-400/80 !bg-emerald-50/45'
              : ''
          }`}
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <div
              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                errorText
                  ? 'bg-red-500/15 text-red-600'
                  : isUploaded
                  ? 'bg-emerald-600 text-white'
                  : 'bg-[#0B2545]/8 text-[#0B2545]'
              }`}
            >
              {isUploaded ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <IconComponent className="w-3.5 h-3.5" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11.5px] font-bold text-slate-900 leading-tight">
                  {doc.name}
                  {doc.required && (
                    <span className="text-red-600 ml-0.5" aria-hidden="true">
                      *
                    </span>
                  )}
                </span>
                {doc.required ? (
                  <span className="text-[9.5px] font-bold text-red-600 bg-red-50/90 border border-red-200/80 px-1.5 py-0.2 rounded">
                    Required
                  </span>
                ) : (
                  <span className="text-[9.5px] font-medium text-slate-500">Optional</span>
                )}
              </div>
              <div className="text-[10px] text-slate-500 leading-tight truncate mt-0.5">
                {isUploaded ? doc.fileName || 'Uploaded' : doc.hint}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {isUploaded ? (
              <>
                <button
                  type="button"
                  data-testid={`preview-doc-btn-${doc.id}`}
                  onClick={() => onPreviewDocument(doc)}
                  aria-label={`Preview ${doc.shortLabel}`}
                  className="w-7 h-7 rounded-lg bg-white/80 hover:bg-white text-blue-700 border border-white/80 flex items-center justify-center cursor-pointer transition-colors"
                >
                  <Eye className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveDocument(doc.id)}
                  aria-label={`Remove ${doc.shortLabel}`}
                  className="w-7 h-7 rounded-lg bg-white/70 hover:bg-rose-50 text-rose-600 border border-white/70 flex items-center justify-center cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <label
                data-testid={`upload-doc-label-${doc.id}`}
                className={`h-7 px-2.5 rounded-lg text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap active:scale-95 ${
                  errorText
                    ? 'bg-red-600 hover:bg-red-700 text-white'
                    : 'bg-[#0B2545] hover:bg-[#133560] text-white'
                }`}
              >
                <Upload className={`w-3 h-3 ${errorText ? 'text-white' : 'text-[#00D4BF]'}`} />
                <span>{isUploading ? '...' : 'Upload'}</span>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  data-testid={`upload-doc-input-${doc.id}`}
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onUploadDocument(doc.id, file);
                  }}
                />
              </label>
            )}
          </div>
        </div>

        {errorText && (
          <p
            data-testid={`admission-doc-error-${doc.id}`}
            role="alert"
            className="text-[11px] font-semibold text-red-600 flex items-center gap-1 pl-1"
          >
            <AlertCircle className="w-3 h-3 shrink-0" />
            <span>{errorText}</span>
          </p>
        )}
      </div>
    );
  };

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      data-testid="admission-expanded-panel"
      className="glass-admission-panel admission-panel-reveal rounded-2xl p-3.5 sm:p-5 space-y-3.5 w-full max-w-full"
    >
      {/* Top Bar: Clean Title + Minimal Back / Close Corner Icon */}
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/50">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#0B2545] text-[#00D4BF] flex items-center justify-center shrink-0 shadow-xs">
            <Building2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-extrabold font-display text-slate-900 leading-tight truncate">
              Online Admission Application
            </h1>
            <p className="text-[11px] text-slate-600 leading-tight truncate">
              Select university, course, fill details &amp; upload mandatory documents
            </p>
          </div>
        </div>

        <button
          type="button"
          data-testid="admission-close-drawer-btn"
          onClick={onClose}
          aria-label={hasExistingApplications ? 'Back to Tracked Applications' : 'Close application form'}
          className="glass-admission-sub h-8 px-2.5 rounded-xl flex items-center gap-1 text-xs font-bold text-slate-700 hover:text-slate-900 cursor-pointer shrink-0"
        >
          {hasExistingApplications ? (
            <>
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Back</span>
            </>
          ) : (
            <X className="w-4 h-4" />
          )}
        </button>
      </div>

      {submitError && (
        <div
          data-testid="admission-submit-error"
          role="alert"
          className="px-3 py-2 rounded-xl bg-red-50/95 border border-red-300 text-red-700 text-[11.5px] font-semibold flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <span>{submitError}</span>
        </div>
      )}

      {/* STEP 1 & 2: University + Course Selector + Live University Snapshot */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {/* University Selector */}
          <div ref={uniDropdownRef} className="relative min-w-0">
            <label className="block text-[10.5px] font-bold text-slate-700 mb-1">
              1. Select University <span className="text-red-600">*</span>
            </label>
            <button
              type="button"
              data-testid="select-university-dropdown-btn"
              aria-expanded={isUniDropdownOpen}
              onClick={() => {
                setIsUniDropdownOpen((prev) => !prev);
                setIsCourseDropdownOpen(false);
              }}
              className="glass-account-input w-full h-9 px-2.5 rounded-xl text-xs text-left flex items-center justify-between gap-1.5 cursor-pointer"
            >
              <span className="truncate font-semibold text-slate-900 flex-1 min-w-0">
                {selectedUni ? selectedUni.name : 'Choose university'}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-500 shrink-0 transition-transform duration-200 ${
                  isUniDropdownOpen ? 'rotate-180 text-[#0B2545]' : ''
                }`}
              />
            </button>

            {isUniDropdownOpen && (
              <div
                data-testid="select-university-dropdown-menu"
                className="absolute left-0 right-0 top-full mt-1.5 w-full bg-white/95 backdrop-blur-xl border border-white/80 rounded-xl shadow-2xl z-40 overflow-hidden"
              >
                <div className="p-1.5 border-b border-slate-100 bg-slate-50/80">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      data-testid="university-dropdown-search"
                      value={uniDropdownSearch}
                      onChange={(e) => setUniDropdownSearch(e.target.value)}
                      placeholder="Search university or city..."
                      className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white focus:border-teal-600 focus:outline-hidden"
                    />
                  </div>
                </div>
                <div className="max-h-52 overflow-y-auto divide-y divide-slate-100">
                  {filteredUniversities.length === 0 ? (
                    <div className="px-3 py-3 text-center text-xs text-slate-400">
                      No matching universities
                    </div>
                  ) : (
                    filteredUniversities.map((u) => {
                      const isSelected = u.id === selectedUniId;
                      return (
                        <button
                          key={u.id}
                          type="button"
                          data-testid={`uni-option-${u.id}`}
                          onClick={() => {
                            onSelectUniversity(u.id);
                            setIsUniDropdownOpen(false);
                            setUniDropdownSearch('');
                          }}
                          className={`w-full px-2.5 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-teal-50/90 text-[#0B2545] font-bold'
                              : 'hover:bg-slate-50 text-slate-800'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold truncate">{u.name}</div>
                            <div className="text-[10.5px] text-slate-500 truncate">
                              {u.city}, {u.state} · NAAC {u.naacGrade}
                            </div>
                          </div>
                          {isSelected && <Check className="w-3.5 h-3.5 text-teal-600 shrink-0" />}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Course / Program Selector (dynamically filtered by selected university) */}
          <div ref={courseDropdownRef} className="relative min-w-0">
            <label className="block text-[10.5px] font-bold text-slate-700 mb-1">
              2. Select Course <span className="text-red-600">*</span>
            </label>
            <button
              type="button"
              data-testid="select-program-dropdown-btn"
              aria-expanded={isCourseDropdownOpen}
              onClick={() => {
                setIsCourseDropdownOpen((prev) => !prev);
                setIsUniDropdownOpen(false);
              }}
              className="glass-account-input w-full h-9 px-2.5 rounded-xl text-xs text-left flex items-center justify-between gap-1.5 cursor-pointer"
            >
              <span className="truncate font-semibold text-slate-900 flex-1 min-w-0">
                {selectedCourse
                  ? `${selectedCourse.name} (${selectedCourse.degree})`
                  : 'Choose course'}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-500 shrink-0 transition-transform duration-200 ${
                  isCourseDropdownOpen ? 'rotate-180 text-[#0B2545]' : ''
                }`}
              />
            </button>

            {isCourseDropdownOpen && (
              <div
                data-testid="select-program-dropdown-menu"
                className="absolute left-0 right-0 top-full mt-1.5 w-full bg-white/95 backdrop-blur-xl border border-white/80 rounded-xl shadow-2xl z-40 overflow-hidden"
              >
                <div className="max-h-52 overflow-y-auto divide-y divide-slate-100">
                  {(selectedUni?.courses || []).map((c) => {
                    const isSelected = c.id === selectedCourseId;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          onSelectCourse(c.id);
                          setIsCourseDropdownOpen(false);
                        }}
                        className={`w-full px-2.5 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-teal-50/90 text-[#0B2545] font-bold'
                            : 'hover:bg-slate-50 text-slate-800'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold truncate">
                            {c.name} ({c.degree})
                          </div>
                          <div className="text-[10.5px] text-emerald-700 font-medium tabular-nums">
                            ₹{c.annualTuitionINR.toLocaleString()}/yr · {c.duration}
                          </div>
                        </div>
                        {isSelected && <Check className="w-3.5 h-3.5 text-teal-600 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Selected University Compact Summary */}
        {selectedUni && (
          <div
            data-testid="selected-university-compact-card"
            className="lg:col-span-5 glass-admission-sub rounded-xl px-3 py-2 flex items-center justify-between gap-2.5"
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <UniversityLogo university={selectedUni} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-extrabold text-slate-900 truncate leading-tight">
                  {selectedUni.name}
                </div>
                <div className="flex flex-wrap items-center gap-x-2 text-[10.5px] text-slate-600 mt-0.5">
                  <span className="inline-flex items-center gap-0.5 truncate">
                    <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                    {selectedUni.city}, {selectedUni.state}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-slate-700">NAAC {selectedUni.naacGrade}</span>
                </div>
                <div className="flex flex-wrap items-center gap-x-2.5 text-[10.5px] text-slate-600 mt-0.5 tabular-nums">
                  {selectedCourse && (
                    <span className="inline-flex items-center gap-0.5 font-bold text-emerald-700">
                      <Wallet className="w-3 h-3 shrink-0" />
                      ₹{selectedCourse.annualTuitionINR.toLocaleString()}/yr
                    </span>
                  )}
                  <span className="inline-flex items-center gap-0.5">
                    <Users className="w-3 h-3 text-slate-400 shrink-0" />
                    {selectedUni.nepalSupport.nepaliStudentCount}+ Nepali
                  </span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onViewUniversityProfile(selectedUni)}
              className="text-[11px] font-bold text-[#0B2545] hover:text-teal-700 whitespace-nowrap shrink-0 cursor-pointer px-2 py-1 rounded-lg hover:bg-white/60 transition-colors"
            >
              Details →
            </button>
          </div>
        )}
      </div>

      {/* STEP 3: Student Details (Auto-filled from profile where available) */}
      <div className="pt-2 border-t border-white/45 space-y-2">
        <div className="text-[11px] font-extrabold text-slate-800">3. Student Details</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {/* Full Name */}
          <div id="admission-field-studentName">
            <label className="block text-[10.5px] font-bold text-slate-700 mb-1">
              Full Name <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              data-testid="admission-input-name"
              value={studentName}
              onChange={(e) => onChangeName(e.target.value)}
              placeholder="Your full name"
              className={`glass-account-input w-full h-9 px-2.5 rounded-xl text-xs text-slate-900 ${
                fieldErrors.studentName
                  ? '!border-red-500 !bg-red-50/45 ring-2 ring-red-500/20'
                  : ''
              }`}
            />
            {fieldErrors.studentName && (
              <p
                data-testid="admission-error-studentName"
                role="alert"
                className="text-[10.5px] font-semibold text-red-600 mt-1"
              >
                {fieldErrors.studentName}
              </p>
            )}
          </div>

          {/* WhatsApp / Phone */}
          <div id="admission-field-studentPhone">
            <label className="block text-[10.5px] font-bold text-slate-700 mb-1">
              WhatsApp / Phone <span className="text-red-600">*</span>
            </label>
            <input
              type="tel"
              inputMode="tel"
              data-testid="admission-input-phone"
              maxLength={getNepalPhoneMaxLength(studentPhone)}
              value={studentPhone}
              onChange={(e) => onChangePhone(sanitizeNepalPhoneInput(e.target.value))}
              placeholder="98XXXXXXXX or +97798XXXXXXXX"
              className={`glass-account-input w-full h-9 px-2.5 rounded-xl text-xs text-slate-900 ${
                fieldErrors.studentPhone
                  ? '!border-red-500 !bg-red-50/45 ring-2 ring-red-500/20'
                  : ''
              }`}
            />
            {fieldErrors.studentPhone && (
              <p
                data-testid="admission-error-studentPhone"
                role="alert"
                className="text-[10.5px] font-semibold text-red-600 mt-1"
              >
                {fieldErrors.studentPhone}
              </p>
            )}
          </div>

          {/* Email */}
          <div id="admission-field-studentEmail">
            <label className="block text-[10.5px] font-bold text-slate-700 mb-1">
              Email Address <span className="text-red-600">*</span>
            </label>
            <input
              type="email"
              data-testid="admission-input-email"
              value={studentEmail}
              onChange={(e) => onChangeEmail(e.target.value)}
              placeholder="name@email.com"
              className={`glass-account-input w-full h-9 px-2.5 rounded-xl text-xs text-slate-900 ${
                fieldErrors.studentEmail
                  ? '!border-red-500 !bg-red-50/45 ring-2 ring-red-500/20'
                  : ''
              }`}
            />
            {fieldErrors.studentEmail && (
              <p
                data-testid="admission-error-studentEmail"
                role="alert"
                className="text-[10.5px] font-semibold text-red-600 mt-1"
              >
                {fieldErrors.studentEmail}
              </p>
            )}
          </div>

          {/* City in Nepal */}
          <div id="admission-field-permanentAddress">
            <label className="block text-[10.5px] font-bold text-slate-700 mb-1">
              City in Nepal <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              data-testid="admission-input-city"
              value={permanentAddress}
              onChange={(e) => onChangeAddress(e.target.value)}
              placeholder="e.g., Kathmandu"
              className={`glass-account-input w-full h-9 px-2.5 rounded-xl text-xs text-slate-900 ${
                fieldErrors.permanentAddress
                  ? '!border-red-500 !bg-red-50/45 ring-2 ring-red-500/20'
                  : ''
              }`}
            />
            {fieldErrors.permanentAddress && (
              <p
                data-testid="admission-error-permanentAddress"
                role="alert"
                className="text-[10.5px] font-semibold text-red-600 mt-1"
              >
                {fieldErrors.permanentAddress}
              </p>
            )}
          </div>

          {/* Qualification */}
          <div>
            <label className="block text-[10.5px] font-bold text-slate-700 mb-1">
              Qualification
            </label>
            <select
              data-testid="admission-input-qualification"
              value={currentQualification}
              onChange={(e) => onChangeQualification(e.target.value)}
              className="glass-account-input w-full h-9 px-2.5 pr-7 rounded-xl text-xs text-slate-900 cursor-pointer"
            >
              <option value="NEB +2 Science">NEB +2 Science (PCM/PCB)</option>
              <option value="NEB +2 Management">NEB +2 Management</option>
              <option value="NEB +2 Humanities">NEB +2 Humanities</option>
              <option value="CBSE 12th">CBSE Class 12</option>
              <option value="A-Levels">A-Levels</option>
              <option value="Diploma / CTEVT">Diploma / CTEVT</option>
            </select>
          </div>

          {/* Class 12 Marks */}
          <div id="admission-field-marksPercentage">
            <label className="block text-[10.5px] font-bold text-slate-700 mb-1">
              Class 12 Marks (%) <span className="text-red-600">*</span>
            </label>
            <div className="relative">
              <input
                type="text"
                inputMode="decimal"
                data-testid="admission-input-marks"
                value={marksPercentage}
                onChange={(e) => onChangeMarks(e.target.value.replace(/[^0-9.]/g, ''))}
                placeholder="e.g., 78.5"
                className={`glass-account-input w-full h-9 pl-2.5 pr-7 rounded-xl text-xs text-slate-900 tabular-nums ${
                  fieldErrors.marksPercentage
                    ? '!border-red-500 !bg-red-50/45 ring-2 ring-red-500/20'
                    : ''
                }`}
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500 pointer-events-none">
                %
              </span>
            </div>
            {fieldErrors.marksPercentage && (
              <p
                data-testid="admission-error-marksPercentage"
                role="alert"
                className="text-[10.5px] font-semibold text-red-600 mt-1"
              >
                {fieldErrors.marksPercentage}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* STEP 4: Mandatory Documents (3 Required) + Separated Optional Documents */}
      <div
        data-testid="document-checklist-card"
        className="pt-2.5 border-t border-white/45 space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-xs font-extrabold text-slate-900 leading-tight">
              4. Mandatory Documents <span className="text-red-600">*</span>
            </h2>
            <p className="text-[10.5px] text-slate-600 leading-tight">
              All 3 documents below are required to submit (PDF, JPG, or PNG)
            </p>
          </div>
          <span
            data-testid="required-docs-counter"
            className={`text-[11px] font-bold tabular-nums shrink-0 ${
              checklistSummary.isReadyToSubmit ? 'text-emerald-700' : 'text-red-600'
            }`}
          >
            {checklistSummary.requiredUploadedCount}/{checklistSummary.requiredTotalCount} required
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {mandatoryDocs.map(renderDocCard)}
        </div>

        {/* Cleanly Separated Optional Documents */}
        <div className="pt-1.5 space-y-1.5">
          <div className="text-[10.5px] font-bold text-slate-500">
            Optional Supporting Documents (Can be uploaded now or later)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {optionalDocs.map(renderDocCard)}
          </div>
        </div>
      </div>

      {/* Bottom Submit Action Row */}
      <div className="pt-2.5 border-t border-white/45 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <span className="text-[11px] text-slate-600">
          {checklistSummary.isReadyToSubmit
            ? 'All 3 mandatory documents uploaded. Ready to submit.'
            : `${checklistSummary.requiredTotalCount - checklistSummary.requiredUploadedCount} mandatory document(s) remaining.`}
        </span>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-3.5 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-white/60 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            data-testid="submit-online-admission-btn"
            disabled={isSubmitting}
            className="h-9 px-5 rounded-xl bg-[#0B2545] hover:bg-[#133560] text-white text-xs font-bold shadow-md flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-95 disabled:opacity-60 whitespace-nowrap"
          >
            <span>{isSubmitting ? 'Submitting...' : 'Submit Application'}</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#00D4BF]" />
          </button>
        </div>
      </div>
    </form>
  );
};
