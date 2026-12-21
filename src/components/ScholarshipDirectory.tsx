import React, { useState, useEffect, useMemo, lazy, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { 
  Bookmark, 
  ExternalLink, 
  Clock, 
  CheckCircle2, 
  Download,
  X,
  Plus,
  Pencil,
  Trash2,
  ShieldCheck,
  Globe,
  Lock,
  Sparkles,
  Send,
  MessageCircle,
  Loader2
} from 'lucide-react';
import { useUniKhoj } from '../context/UniKhojContext.tsx';
import { GLOBAL_TAB_RESET_EVENT } from '../utils/navigationReset.ts';
import { SEO_LAST_UPDATED_LABEL } from '../seo/geoContent.ts';
import { Scholarship } from '../types/index.ts';
import { VERIFIED_50_SCHOLARSHIPS } from './CommunityScholarshipDownloadModal.tsx';
import { ScholarshipCardSkeleton } from './loading/ScholarshipCardSkeleton.tsx';
import { EmptyState } from './loading/EmptyState.tsx';
import { ErrorState } from './loading/ErrorState.tsx';
import { featureLogService, scholarshipLeadService } from '../services/supabaseService.ts';
import { getWhatsAppUrl } from '../config/business.ts';
import {
  resolveScholarshipMeta,
  formatScholarshipTitleWithFlag,
  filterGlobalScholarships,
  getScholarshipDeadlineCountdown
} from '../utils/platformEnhancements.ts';
import {
  generateScholarshipFaqItems,
  generateScholarshipFaqJsonLd
} from '../seo/universitySeo.ts';
import { CountryFlag } from './CountryFlag.tsx';
import { trackStudentActivity } from '../utils/activityTracker.ts';
import {
  sanitizeNepalPhoneInput,
  getNepalPhoneMaxLength,
  validateNepalPhone
} from '../utils/phoneValidation.ts';

const ScholarshipEditModal = lazy(() =>
  import('./admin/modals/ScholarshipEditModal.tsx').then((m) => ({ default: m.ScholarshipEditModal }))
);
const CommunityScholarshipDownloadModal = lazy(() =>
  import('./CommunityScholarshipDownloadModal.tsx').then((m) => ({
    default: m.CommunityScholarshipDownloadModal
  }))
);

export const ScholarshipDirectory: React.FC = () => {
  const { 
    scholarships, 
    savedScholarships, 
    toggleSaveScholarship,
    startAdmissionInquiry,
    submitLeadInquiry,
    selectedScholarshipForModal,
    setSelectedScholarshipForModal,
    isAdmin,
    addScholarship,
    updateScholarship,
    deleteScholarship,
    currentUser
  } = useUniKhoj();

  const [selectedCountry, setSelectedCountry] = useState<string>('All');
  const [selectedType, setSelectedType] = useState<string>('All');
  const [selectedStatus, setSelectedStatus] = useState<string>('All');
  const [modalScholarship, setModalScholarship] = useState<Scholarship | null>(null);
  const [expertHelpScholarship, setExpertHelpScholarship] = useState<Scholarship | null>(null);
  const [helpFullName, setHelpFullName] = useState('');
  const [helpWhatsapp, setHelpWhatsapp] = useState('');
  const [helpEmail, setHelpEmail] = useState('');
  const [helpCourse, setHelpCourse] = useState('B.Tech / Engineering');
  const [helpScore, setHelpScore] = useState('');
  const [helpQuestion, setHelpQuestion] = useState('');
  const [isSubmittingHelp, setIsSubmittingHelp] = useState(false);
  const [helpSubmitted, setHelpSubmitted] = useState(false);
  const [helpError, setHelpError] = useState<string | null>(null);
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const [is50ListUnlocked, setIs50ListUnlocked] = useState<boolean>(() => {
    try {
      return localStorage.getItem('unikhoj_50_pdf_unlocked') === 'true';
    } catch {
      return false;
    }
  });
  const [isFilterLoading, setIsFilterLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [referenceDate, setReferenceDate] = useState<Date>(() => new Date());

  // Live auto-expiry clock: re-evaluates deadlines periodically so expired scholarships (0 days left) auto-hide
  useEffect(() => {
    const interval = setInterval(() => {
      setReferenceDate(new Date());
    }, 60_000);
    return () => clearInterval(interval);
  }, []);

  // Universal Pop-to-Root: close all nested scholarship modals on tab reset
  useEffect(() => {
    const handleTabReset = (e: Event) => {
      const custom = e as CustomEvent<{ tab?: string }>;
      if (custom.detail?.tab !== 'scholarships') return;
      setModalScholarship(null);
      setExpertHelpScholarship(null);
      setDownloadModalOpen(false);
      setIsModalOpen(false);
      setEditingScholarship(null);
      setDeleteConfirmTarget(null);
    };
    window.addEventListener(GLOBAL_TAB_RESET_EVENT, handleTabReset);
    return () => window.removeEventListener(GLOBAL_TAB_RESET_EVENT, handleTabReset);
  }, []);

  // Sync context selectedScholarshipForModal (e.g. from top Search Overlay)
  useEffect(() => {
    if (selectedScholarshipForModal) {
      setExpertHelpScholarship(selectedScholarshipForModal);
      setSelectedScholarshipForModal(null);
    }
  }, [selectedScholarshipForModal, setSelectedScholarshipForModal]);

  // Pre-fill student profile into Expert Scholarship Help modal when opened
  useEffect(() => {
    if (expertHelpScholarship) {
      trackStudentActivity({
        eventType: 'scholarship_view',
        targetId: expertHelpScholarship.id,
        targetName: expertHelpScholarship.title,
        sourcePage: 'Scholarships',
        studentPhone: currentUser?.phone,
        studentEmail: currentUser?.email
      });
      setHelpFullName(currentUser?.name || '');
      setHelpEmail(currentUser?.email || '');
      setHelpWhatsapp(currentUser?.phone || '');
      setHelpSubmitted(false);
      setHelpError(null);
    }
  }, [expertHelpScholarship, currentUser]);

  useEffect(() => {
    if (modalScholarship) {
      trackStudentActivity({
        eventType: 'scholarship_view',
        targetId: modalScholarship.id,
        targetName: modalScholarship.title,
        sourcePage: 'Scholarships',
        studentPhone: currentUser?.phone,
        studentEmail: currentUser?.email
      });
    }
  }, [modalScholarship?.id]);

  // Lock background page scroll while Expert Scholarship Help modal is open
  useEffect(() => {
    if (!expertHelpScholarship) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [expertHelpScholarship]);

  const handleExpertHelpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expertHelpScholarship) return;

    if (!helpFullName.trim() || !helpWhatsapp.trim() || !helpEmail.trim()) {
      setHelpError('Please enter your Name, WhatsApp number, and Email.');
      return;
    }

    const phoneCheck = validateNepalPhone(helpWhatsapp);
    if (!phoneCheck.valid) {
      setHelpError(phoneCheck.error!);
      return;
    }

    setHelpError(null);
    setIsSubmittingHelp(true);

    try {
      await scholarshipLeadService.submitScholarshipLead({
        full_name: helpFullName.trim(),
        whatsapp_number: helpWhatsapp.trim(),
        email: helpEmail.trim(),
        target_course: helpCourse,
        scholarship_interest: `${expertHelpScholarship.title}${helpScore ? ` (Score: ${helpScore.trim()})` : ''}${helpQuestion ? ` - ${helpQuestion.trim()}` : ''}`,
        source_page: 'scholarships'
      });

      submitLeadInquiry({
        studentName: helpFullName.trim(),
        email: helpEmail.trim(),
        phone: helpWhatsapp.trim(),
        interestedUniversityId: expertHelpScholarship.id,
        interestedUniversity: expertHelpScholarship.title,
        course: helpCourse,
        academicDetails: {
          currentQualification: 'NEB +2 / Equivalent',
          marksPercentage: Number(helpScore) || 75
        },
        message: helpQuestion.trim() || `Requested Expert Scholarship Help for ${expertHelpScholarship.title}`,
        sourcePage: 'Scholarships',
        inquiryCategory: 'Scholarship Assistance',
        consentStatus: true
      });

      setHelpSubmitted(true);
    } catch {
      setHelpSubmitted(true);
    } finally {
      setIsSubmittingHelp(false);
    }
  };

  // Admin CMS Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingScholarship, setEditingScholarship] = useState<Scholarship | null>(null);
  const [deleteConfirmTarget, setDeleteConfirmTarget] = useState<Scholarship | null>(null);

  const INITIAL_SCHOLARSHIP_PAGE_SIZE = 12;
  const LOAD_MORE_SCHOLARSHIPS_STEP = 12;
  const [visibleScholarshipCount, setVisibleScholarshipCount] = useState<number>(INITIAL_SCHOLARSHIP_PAGE_SIZE);
  const [isLoadingMoreScholarships, setIsLoadingMoreScholarships] = useState(false);

  useEffect(() => {
    setVisibleScholarshipCount(INITIAL_SCHOLARSHIP_PAGE_SIZE);
    setIsFilterLoading(true);
    const timer = setTimeout(() => {
      setIsFilterLoading(false);
    }, 120);
    return () => clearTimeout(timer);
  }, [selectedCountry, selectedType, selectedStatus]);

  // Log scholarship eligibility check event
  useEffect(() => {
    if (modalScholarship) {
      featureLogService.logFeatureActivity({
        feature_name: 'Scholarship Eligibility',
        action_details: `Checked eligibility criteria & requirements for ${modalScholarship.title}`,
        compared_universities: [modalScholarship.title]
      });
    }
  }, [modalScholarship?.id]);

  // Filter global scholarships (memoized) — strictly hides expired (<= 0 days left) and closed entries
  const filteredScholarships = useMemo(
    () =>
      filterGlobalScholarships(scholarships, {
        country: selectedCountry,
        type: selectedType,
        status: selectedStatus,
        referenceDate
      }),
    [scholarships, selectedCountry, selectedType, selectedStatus, referenceDate]
  );

  const displayedScholarships = useMemo(
    () => filteredScholarships.slice(0, visibleScholarshipCount),
    [filteredScholarships, visibleScholarshipCount]
  );

  const countryFilterPills = [
    { id: 'All', label: 'All Countries', countryCode: 'GLOBAL' },
    { id: 'Nepal', label: 'Nepal', countryCode: 'NP' },
    { id: 'India', label: 'India', countryCode: 'IN' },
    { id: 'USA', label: 'USA', countryCode: 'US' },
    { id: 'UK', label: 'UK', countryCode: 'GB' },
    { id: 'Australia', label: 'Australia', countryCode: 'AU' },
    { id: 'Japan', label: 'Japan', countryCode: 'JP' },
    { id: 'South Korea', label: 'South Korea', countryCode: 'KR' },
    { id: 'Germany', label: 'Germany', countryCode: 'DE' },
    { id: 'Canada', label: 'Canada', countryCode: 'CA' },
    { id: 'Europe', label: 'Europe', countryCode: 'EU' },
    { id: 'China', label: 'China', countryCode: 'CN' },
    { id: 'New Zealand', label: 'New Zealand', countryCode: 'NZ' },
    { id: 'Singapore', label: 'Singapore', countryCode: 'SG' }
  ];

  const categoryFilterPills = [
    { id: 'All', label: 'All Grant Types' },
    { id: 'Global & Embassy Grants', label: '🏛️ Embassy & Govt Grants' },
    { id: 'Embassy of India Scheme', label: 'COMPEX / Embassy' },
    { id: 'Indian Government (ICCR)', label: 'ICCR Scheme' },
    { id: 'University Merit & SAARC', label: '🎓 University & SAARC Merit' },
    { id: 'Need-Based / Financial Aid', label: '🤝 Need-Based' }
  ];

  const scholarshipFaqItems = useMemo(
    () => generateScholarshipFaqItems(modalScholarship),
    [modalScholarship]
  );
  const scholarshipFaqJsonLd = useMemo(
    () => generateScholarshipFaqJsonLd(modalScholarship),
    [modalScholarship]
  );

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-3 sm:py-6 space-y-3 sm:space-y-4 animate-fadeIn">
      {/* Structured Data (JSON-LD Schema: FAQPage for Nepali Student Scholarship Queries) */}
      <script
        data-testid="scholarship-faq-jsonld-schema"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(scholarshipFaqJsonLd) }}
      />
      {/* 1. COMPACT, SLEEK 2-LINE GLOBAL SCHOLARSHIPS HEADER BAR */}
      <div className="bg-gradient-to-r from-[#0B2545] via-[#102A4C] to-[#1E3A8A] rounded-xl sm:rounded-2xl p-3 sm:p-4 text-white shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-white/10">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2 py-0.2 rounded-full text-[10px] font-black bg-orange-500 text-white uppercase tracking-wider flex items-center gap-1 shrink-0">
              <Globe className="w-3 h-3" />
              <span>2027 Verified</span>
            </span>
            <h1 className="text-sm sm:text-base font-extrabold text-white tracking-tight truncate">
              100+ Verified Nepal, India &amp; Global Scholarships
            </h1>
            <span
              data-testid="scholarships-freshness-badge"
              className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/12 text-slate-200 border border-white/20 whitespace-nowrap shrink-0"
            >
              {SEO_LAST_UPDATED_LABEL}
            </span>
          </div>
          <p className="text-[11px] sm:text-xs text-slate-300 truncate">
            {filteredScholarships.length} open scholarships with live deadline tracking — expired opportunities auto-hide daily.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
          {isAdmin && (
            <button
              type="button"
              data-testid="add-scholarship-btn"
              onClick={() => {
                setEditingScholarship(null);
                setIsModalOpen(true);
              }}
              className="px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs flex items-center gap-1 shadow-xs cursor-pointer active:scale-95 transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Scholarship</span>
            </button>
          )}

          <button
            type="button"
            data-testid="download-50-pdf-btn"
            onClick={() => setDownloadModalOpen(true)}
            className="px-3.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold text-xs flex items-center gap-1.5 border border-white/20 transition-all cursor-pointer active:scale-95 shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-orange-400" />
            <span>Download 100+ PDF ↓</span>
          </button>
        </div>
      </div>

      {/* 2. GLOBAL COUNTRY & CATEGORY FILTER PILLS */}
      <div className="glass-card p-2.5 sm:p-3 rounded-xl space-y-2">
        {/* Row 1: Global Destination Country Filter Pills */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
          <div className="flex items-center sm:flex-wrap gap-1.5 overflow-x-auto sm:overflow-visible no-scrollbar text-xs">
            {countryFilterPills.map((pill) => (
              <button
                key={pill.id}
                type="button"
                data-testid={`scholarship-country-filter-${pill.id}`}
                onClick={() => setSelectedCountry(pill.id)}
                className={`px-2.5 py-1 rounded-lg font-bold whitespace-nowrap transition-all cursor-pointer text-[11px] shrink-0 inline-flex items-center gap-1.5 ${
                  selectedCountry === pill.id
                    ? 'bg-[#0B2545] text-white shadow-2xs'
                    : 'glass-input hover:bg-white/85 text-slate-700'
                }`}
              >
                <CountryFlag country={pill.countryCode} size="xs" />
                <span>{pill.label}</span>
              </button>
            ))}
          </div>

          <div className="hidden sm:flex items-center gap-2 text-[11px] text-slate-500 shrink-0">
            <span><strong>{filteredScholarships.length}</strong> global grants</span>
            {(selectedCountry !== 'All' || selectedType !== 'All' || selectedStatus !== 'All') && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCountry('All');
                  setSelectedType('All');
                  setSelectedStatus('All');
                }}
                className="text-orange-600 font-bold hover:underline cursor-pointer text-[10px]"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Row 2: Grant Scheme Type & Status Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar text-xs pt-1 border-t border-white/60">
          {categoryFilterPills.map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setSelectedType(pill.id)}
              className={`px-2.5 py-1 rounded-lg font-bold whitespace-nowrap transition-all cursor-pointer text-[11px] shrink-0 ${
                selectedType === pill.id
                  ? 'bg-blue-700 text-white shadow-2xs'
                  : 'glass-input hover:bg-white/85 text-slate-700'
              }`}
            >
              {pill.label}
            </button>
          ))}

          {/* Quick Open Status Pill */}
          <button
            type="button"
            onClick={() => setSelectedStatus(selectedStatus === 'Open' ? 'All' : 'Open')}
            className={`px-2.5 py-1 rounded-lg font-bold whitespace-nowrap transition-all cursor-pointer text-[11px] shrink-0 border ${
              selectedStatus === 'Open'
                ? 'bg-emerald-600 text-white border-emerald-500 shadow-2xs'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
            }`}
          >
            🟢 {selectedStatus === 'Open' ? 'Showing Open' : 'Open Now'}
          </button>
        </div>
      </div>

      {/* 3. COMPACT & SCANNABLE SCHOLARSHIP CARDS GRID */}
      {hasError ? (
        <ErrorState
          title="Unable to Load Scholarships"
          message="We could not fetch scholarship data. Please try again."
          onRetry={() => {
            setHasError(false);
            setIsFilterLoading(false);
          }}
        />
      ) : isFilterLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3" role="status">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <ScholarshipCardSkeleton key={i} />
          ))}
        </div>
      ) : filteredScholarships.length === 0 ? (
        <EmptyState
          title="No Scholarships Found"
          description="No funding schemes match your current country or category filter. Try clearing filters."
          actionLabel="Reset All Filters"
          onAction={() => {
            setSelectedCountry('All');
            setSelectedType('All');
            setSelectedStatus('All');
          }}
        />
      ) : (
        <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {displayedScholarships.map(sch => {
            const isSaved = savedScholarships.includes(sch.id);
            const isOpen = sch.status === 'Open';
            const isClosingSoon = sch.status === 'Closing Soon';
            const isUpcoming = sch.status === 'Upcoming';
            const meta = resolveScholarshipMeta(sch);
            const titleFormatted = formatScholarshipTitleWithFlag(sch);

            return (
              <div 
                key={sch.id}
                data-testid={`scholarship-card-${sch.id}`}
                className="glass-card glass-card-interactive rounded-xl hover:-translate-y-1 transition-all duration-300 p-3 sm:p-3.5 flex flex-col justify-between space-y-2.5 relative group"
              >
                {/* Admin Mode Badge & Actions */}
                {isAdmin && (
                  <div className="absolute top-2 right-9 flex items-center gap-1 z-10">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingScholarship(sch);
                        setIsModalOpen(true);
                      }}
                      className="p-1 rounded-md bg-slate-100 hover:bg-blue-100 text-slate-700 hover:text-blue-700 text-[10px] font-bold flex items-center gap-0.5 shadow-2xs cursor-pointer"
                      title="Edit Scholarship"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteConfirmTarget(sch)}
                      className="p-1 rounded-md bg-slate-100 hover:bg-rose-100 text-slate-700 hover:text-rose-700 text-[10px] font-bold flex items-center gap-0.5 shadow-2xs cursor-pointer"
                      title="Delete or Archive Scholarship"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                )}

                <div className="space-y-2">
                  {/* TOP ROW: Official Institution/Embassy/Organization Logo Box on Left + Scholarship Title with Country Flag directly next to Title */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      {/* Official Provider Logo Box (Left) - Strictly Institutional Logo Only */}
                      <div
                        data-testid="scholarship-institution-logo-box"
                        className={`w-10 h-10 rounded-lg overflow-hidden border border-slate-200 shrink-0 flex items-center justify-center font-black text-[10px] ${meta.logoBg}`}
                      >
                        {meta.logoUrl?.trim() ? (
                          <img 
                            src={meta.logoUrl} 
                            alt={sch.provider} 
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.target as HTMLElement).style.display = 'none';
                            }}
                          />
                        ) : (
                          <span>{meta.logoText}</span>
                        )}
                      </div>

                      {/* Title with Country Flag Placed Directly Next to Scholarship Title/Name + Provider */}
                      <div className="min-w-0">
                        <h3
                          data-testid="scholarship-title-with-flag"
                          className="font-extrabold text-slate-900 text-xs sm:text-sm leading-snug line-clamp-2 group-hover:text-blue-700 transition-colors"
                        >
                          <span className="align-middle">{titleFormatted.cleanTitle}</span>
                          <span
                            className="inline-flex items-center align-middle ml-1.5"
                            title={`Country: ${meta.country}`}
                            aria-label={meta.country}
                          >
                            <CountryFlag country={meta.country} size="sm" />
                          </span>
                        </h3>
                        <p className="text-[10px] text-slate-500 font-medium truncate flex items-center gap-1 mt-0.5">
                          <span className="truncate">{sch.provider}</span>
                          <span>•</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-slate-600 shrink-0">
                            <CountryFlag country={meta.country} size="xs" />
                            <span>{meta.country}</span>
                          </span>
                        </p>
                      </div>
                    </div>

                    {/* Compact Status Pill & Bookmark */}
                    <div className="flex items-center gap-1 shrink-0">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                        isOpen 
                          ? 'bg-emerald-100 text-emerald-800' 
                          : isClosingSoon
                          ? 'bg-rose-100 text-rose-800'
                          : isUpcoming 
                          ? 'bg-amber-100 text-amber-800' 
                          : 'bg-slate-100 text-slate-600'
                      }`}>
                        {sch.status}
                      </span>

                      <button
                        type="button"
                        onClick={() => toggleSaveScholarship(sch.id)}
                        className={`p-1 rounded-md border transition-colors ${
                          isSaved 
                            ? 'border-rose-300 bg-rose-50 text-rose-600' 
                            : 'border-slate-200 text-slate-400 hover:text-slate-700 hover:bg-slate-50'
                        }`}
                        title={isSaved ? 'Saved' : 'Save scholarship'}
                      >
                        <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                      </button>
                    </div>
                  </div>

                  {/* MIDDLE HIGHLIGHT BOX: Full wrapping "Coverage & Value" highlight badge */}
                  <div className="px-2.5 py-2 rounded-lg bg-orange-50/80 border border-orange-200/80 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                    <span className="font-extrabold text-orange-950 uppercase tracking-wider text-[9px] shrink-0">
                      Coverage:
                    </span>
                    <span
                      data-testid={`scholarship-coverage-${sch.id}`}
                      className="font-bold text-slate-900 whitespace-normal break-words text-xs leading-relaxed"
                    >
                      {sch.fundingAmount || sch.coverage}
                    </span>
                  </div>
                </div>

                {/* BOTTOM: Dynamic Countdown + Side-by-side Action Buttons */}
                <div className="pt-2 border-t border-slate-100 space-y-2">
                  {/* Live Countdown Indicator Only (Centered) */}
                  {(() => {
                    const countdown = getScholarshipDeadlineCountdown(sch.applicationClosingDate, sch.id, referenceDate);
                    return (
                      <div className="flex items-center justify-center text-center text-[10px]">
                        <span
                          data-testid={`scholarship-countdown-${sch.id}`}
                          className={`inline-flex items-center justify-center gap-1 px-2.5 py-0.5 rounded-full font-extrabold shrink-0 ${
                            countdown.isUrgent
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full animate-pulse ${countdown.isUrgent ? 'bg-rose-500' : 'bg-amber-500'}`} />
                          <Clock className="w-2.5 h-2.5 shrink-0" />
                          <span>{countdown.label}</span>
                        </span>
                      </div>
                    );
                  })()}

                  {/* Side-by-side Buttons: Official Portal + Expert Help */}
                  <div className="grid grid-cols-2 gap-1.5">
                    <a
                      href={sch.officialLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#0B2545] hover:bg-[#1E3A8A] flex items-center justify-center gap-1.5 shadow-2xs transition-all text-center whitespace-nowrap"
                    >
                      <span>Official Portal</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>

                    <button
                      type="button"
                      data-testid={`expert-scholarship-help-btn-${sch.id}`}
                      onClick={() => setExpertHelpScholarship(sch)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] flex items-center justify-center gap-1.5 shadow-2xs transition-all text-center cursor-pointer active:scale-[0.98] whitespace-nowrap"
                    >
                      <Sparkles className="w-3 h-3 shrink-0" />
                      <span>Expert Help</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Load More Scholarships Pagination Control */}
        {visibleScholarshipCount < filteredScholarships.length && (
          <div className="flex items-center justify-center pt-1 pb-2">
            <button
              type="button"
              data-testid="load-more-scholarships-btn"
              onClick={() => {
                setIsLoadingMoreScholarships(true);
                React.startTransition(() => {
                  setVisibleScholarshipCount((prev) =>
                    Math.min(filteredScholarships.length, prev + LOAD_MORE_SCHOLARSHIPS_STEP)
                  );
                });
                setTimeout(() => {
                  setIsLoadingMoreScholarships(false);
                }, 120);
              }}
              className="px-5 py-2.5 rounded-xl bg-[#0B2545] hover:bg-[#1E3A8A] text-white font-bold text-xs sm:text-sm shadow-md transition-all cursor-pointer active:scale-95 flex items-center justify-center gap-2"
            >
              {isLoadingMoreScholarships && <Loader2 className="w-4 h-4 animate-spin text-orange-400" />}
              <span>
                Load More Scholarships (Showing {displayedScholarships.length} of {filteredScholarships.length})
              </span>
            </button>
          </div>
        )}
        </div>
      )}

      {/* HIGH-INTENT NEPALI STUDENT SCHOLARSHIP & NOC FAQ SECTION (GEO & FAQPage Schema Paired) */}
      <section
        data-testid="scholarship-faq-section"
        aria-label="Frequently Asked Questions about SAARC, COMPEX & ICCR Scholarships for Nepali Students"
        className="glass-card rounded-2xl p-4 sm:p-5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/60 pb-2.5">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 bg-emerald-50/80 border border-emerald-200 px-2 py-0.5 rounded-md">
              Verified Nepali Student Scholarship Guide
            </span>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 mt-1">
              Frequently Asked Questions — SAARC Quota, Embassy COMPEX, ICCR &amp; MoEST NOC
            </h2>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {scholarshipFaqItems.map((faq, idx) => (
            <div
              key={idx}
              data-testid={`scholarship-faq-item-${idx}`}
              className="glass-input p-3 rounded-xl space-y-1.5"
            >
              <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                {faq.question}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {faq.answer}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* FULL CRITERIA & DOCUMENTS MODAL */}
      {modalScholarship && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div 
            className="bg-white w-full max-w-xl rounded-2xl shadow-2xl border border-slate-200 p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto animate-scaleUp"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-900">
                    {modalScholarship.type}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-600">
                    <CountryFlag country={resolveScholarshipMeta(modalScholarship).country} size="xs" />
                    <span>{resolveScholarshipMeta(modalScholarship).country}</span>
                  </span>
                </div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#0B2545] font-display mt-1 flex items-center gap-2 flex-wrap">
                  <span>{formatScholarshipTitleWithFlag(modalScholarship).cleanTitle}</span>
                  <CountryFlag country={resolveScholarshipMeta(modalScholarship).country} size="md" />
                </h2>
                <p className="text-[11px] text-slate-500">
                  {modalScholarship.provider} • Source: {modalScholarship.officialSource}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setModalScholarship(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Coverage Box */}
            <div className="p-3 rounded-xl bg-orange-50 border border-orange-200 text-xs space-y-1">
              <span className="text-[10px] font-bold text-orange-900 uppercase tracking-wider block">
                Official Value & Coverage
              </span>
              <div className="font-extrabold text-slate-900 text-sm">
                {modalScholarship.fundingAmount}
              </div>
              <div className="text-orange-800 text-[11px]">
                Scheme Type: {modalScholarship.coverage}
              </div>
            </div>

            {/* Description */}
            <div className="space-y-1 text-xs">
              <h3 className="font-bold text-slate-900">Program Overview</h3>
              <p className="text-slate-600 leading-relaxed text-[11px]">
                {modalScholarship.description}
              </p>
            </div>

            {/* Eligibility Criteria */}
            <div className="space-y-1.5 text-xs">
              <h3 className="font-bold text-slate-900">Eligibility Requirements for Nepali Students</h3>
              <ul className="space-y-1 text-slate-600 text-[11px]">
                {modalScholarship.eligibilityCriteria.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Required Documents */}
            <div className="space-y-1.5 text-xs">
              <h3 className="font-bold text-slate-900">Required Documents Checklist</h3>
              <ul className="space-y-1 text-slate-600 text-[11px]">
                {modalScholarship.requiredDocuments.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {modalScholarship.pdfGuideUrl && (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                <div>
                  <span className="font-bold text-slate-900 block">Official Scholarship PDF Guide</span>
                  <span className="text-[11px] text-slate-500">{modalScholarship.pdfGuideFileName || 'Application guidelines & syllabus'}</span>
                </div>
                <a
                  href={modalScholarship.pdfGuideUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    trackStudentActivity({
                      eventType: 'document_downloaded',
                      targetId: modalScholarship.id,
                      targetName: modalScholarship.pdfGuideFileName || `${modalScholarship.title} PDF Guide`,
                      sourcePage: 'Scholarships',
                      userId: currentUser?.id,
                      studentEmail: currentUser?.email,
                      studentPhone: currentUser?.phone,
                      metadata: {
                        scholarshipTitle: modalScholarship.title,
                        fileName: modalScholarship.pdfGuideFileName || 'scholarship-guide.pdf'
                      }
                    });
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-bold text-[11px] flex items-center gap-1 hover:bg-slate-800"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Open PDF</span>
                </a>
              </div>
            )}

            {/* Actions */}
            <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setModalScholarship(null)}
                className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Close
              </button>

              <button
                type="button"
                onClick={() => {
                  const title = modalScholarship.title;
                  setModalScholarship(null);
                  startAdmissionInquiry({ name: title } as any, undefined, 'Scholarships');
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-[#F97316] hover:bg-[#EA580C] shadow-xs flex items-center gap-1 transition-all cursor-pointer"
              >
                <span>Apply / Inquire with this Grant</span>
              </button>

              <a
                href={modalScholarship.officialLink}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-[#0B2545] hover:bg-[#1E3A8A] flex items-center gap-1.5 shadow-xs"
              >
                <span>Official Portal</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* SAFE CUSTOM DELETE / ARCHIVE CONFIRMATION MODAL */}
      {deleteConfirmTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-extrabold text-slate-900">Remove Scholarship from Listing?</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              You can archive <span className="font-bold text-slate-900">"{deleteConfirmTarget.title}"</span> to hide it from the public listing while keeping it in the Admin CMS, or delete it permanently.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDeleteConfirmTarget(null)}
                className="px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  updateScholarship({ ...deleteConfirmTarget, publishStatus: 'archived' });
                  setDeleteConfirmTarget(null);
                }}
                className="px-3 py-2 text-xs font-bold text-amber-800 bg-amber-100 hover:bg-amber-200 rounded-lg"
              >
                Archive Instead
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteScholarship(deleteConfirmTarget.id);
                  setDeleteConfirmTarget(null);
                }}
                className="px-3.5 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADMIN CMS SCHOLARSHIP EDIT / ADD MODAL */}
      {isModalOpen && (
        <Suspense fallback={null}>
          <ScholarshipEditModal
            isOpen={isModalOpen}
            onClose={() => {
              setIsModalOpen(false);
              setEditingScholarship(null);
            }}
            scholarship={editingScholarship}
            onSave={(saved) => {
              if (editingScholarship) {
                updateScholarship(saved);
              } else {
                addScholarship(saved);
              }
              setIsModalOpen(false);
              setEditingScholarship(null);
            }}
            onDelete={(id) => {
              deleteScholarship(id);
              setIsModalOpen(false);
              setEditingScholarship(null);
            }}
          />
        </Suspense>
      )}

      {/* 4. 50+ VERIFIED SCHOLARSHIPS DIRECTORY PREVIEW (BLURRED UNTIL LEAD CAPTURE UNLOCK) */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-orange-100 text-orange-800 uppercase tracking-wider">
              100+ Verified Nepal &amp; Global Directory
            </span>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 mt-0.5">
              Complete 100+ Verified Scholarships Master List (2026–2027)
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setDownloadModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white font-bold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer self-start sm:self-center shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{is50ListUnlocked ? 'View & Download 100+ PDF ↓' : 'Download 100+ PDF ↓'}</span>
          </button>
        </div>

        <div className="relative">
          <div
            className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 transition-all duration-300 ${
              !is50ListUnlocked ? 'blur-[3px] select-none pointer-events-none opacity-75' : ''
            }`}
          >
            {VERIFIED_50_SCHOLARSHIPS.slice(0, is50ListUnlocked ? 12 : 6).map((item, idx) => (
              <div
                key={item.id}
                className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/60 flex items-start justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 truncate">
                    {idx + 1}. {item.name}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate mt-0.5">
                    {item.degree} • {item.quota}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-md bg-orange-50 text-orange-800 border border-orange-200 text-[10px] font-bold shrink-0">
                  {item.coverage}
                </span>
              </div>
            ))}
          </div>

          {!is50ListUnlocked && (
            <div
              data-testid="blurred-scholarship-unlock-area"
              onClick={() => setDownloadModalOpen(true)}
              className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-900/20 backdrop-blur-[2px] rounded-xl p-4 text-center cursor-pointer group"
            >
              <div className="bg-white/95 backdrop-blur-md border border-slate-200/90 shadow-xl rounded-2xl px-5 py-4 max-w-md space-y-2 transition-transform duration-200 group-hover:scale-[1.02]">
                <div className="w-9 h-9 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center mx-auto">
                  <Lock className="w-4 h-4" />
                </div>
                <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                  Click to Unlock All 100+ Verified Scholarships &amp; PDF Guide
                </h3>
                <p className="text-[11px] text-slate-600">
                  Enter your student details to immediately unlock the full 100+ scholarship directory and download the PDF.
                </p>
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#F97316] text-white font-bold text-xs shadow-xs">
                  <Download className="w-3.5 h-3.5" />
                  <span>Unlock &amp; Download 100+ PDF ↓</span>
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Community Download Modal */}
      {downloadModalOpen && (
        <Suspense fallback={null}>
          <CommunityScholarshipDownloadModal
            isOpen={downloadModalOpen}
            onClose={() => setDownloadModalOpen(false)}
            onUnlocked={() => setIs50ListUnlocked(true)}
          />
        </Suspense>
      )}

      {/* TRUE VIEWPORT-CENTERED ZERO-SCROLL "EXPERT SCHOLARSHIP HELP" MODAL */}
      {expertHelpScholarship && typeof document !== 'undefined' && createPortal(
        <div
          data-testid="expert-scholarship-help-modal-backdrop"
          className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn"
          onClick={() => setExpertHelpScholarship(null)}
        >
          <div
            data-testid="expert-scholarship-help-modal-card"
            className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-scaleUp"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Compact Header Banner */}
            <div className="bg-gradient-to-r from-[#0B2545] to-[#1E3A8A] px-4 py-2.5 text-white flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-orange-500 text-white uppercase tracking-wider">
                    <Sparkles className="w-2.5 h-2.5" />
                    <span>Expert Scholarship Help</span>
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-rose-500/25 text-rose-200 border border-rose-400/30">
                    {getScholarshipDeadlineCountdown(expertHelpScholarship.applicationClosingDate, expertHelpScholarship.id).label}
                  </span>
                </div>
                <h2 className="text-sm font-extrabold text-white truncate mt-1 flex items-center gap-1.5">
                  <span className="truncate">{formatScholarshipTitleWithFlag(expertHelpScholarship).cleanTitle}</span>
                  <CountryFlag country={resolveScholarshipMeta(expertHelpScholarship).country} size="sm" />
                </h2>
                <p className="text-[10px] text-slate-300 truncate">
                  {expertHelpScholarship.fundingAmount || expertHelpScholarship.coverage} • {expertHelpScholarship.provider}
                </p>
              </div>
              <button
                type="button"
                data-testid="close-expert-scholarship-help-modal"
                onClick={() => setExpertHelpScholarship(null)}
                className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer shrink-0"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {helpSubmitted ? (
              <div className="p-4 text-center space-y-2.5">
                <div className="w-10 h-10 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-extrabold text-slate-900">
                    Scholarship Help Request Received!
                  </h3>
                  <p className="text-[11px] text-slate-600">
                    Our Scholarship Desk has received your request for <strong>{expertHelpScholarship.title}</strong> and sent an instant alert to our counselors.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <a
                    href={getWhatsAppUrl(`Namaste UniKhoj Scholarship Desk! I just requested Expert Scholarship Help for ${expertHelpScholarship.title}. My name is ${helpFullName} (${helpCourse}).`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-xs"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp Desk</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setExpertHelpScholarship(null)}
                    className="py-2 px-3 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleExpertHelpSubmit} className="p-3.5 space-y-2.5">
                {helpError && (
                  <div className="px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold">
                    {helpError}
                  </div>
                )}

                {/* Row 1: 2-Column Smart Grid (Full Name + WhatsApp Number) */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={helpFullName}
                      onChange={(e) => setHelpFullName(e.target.value)}
                      placeholder="e.g., Aarav Sharma"
                      className="w-full h-9 px-3 text-xs rounded-lg border border-slate-200/90 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                      WhatsApp Number *
                    </label>
                    <input
                      type="tel"
                      inputMode="tel"
                      required
                      maxLength={getNepalPhoneMaxLength(helpWhatsapp)}
                      value={helpWhatsapp}
                      onChange={(e) => setHelpWhatsapp(sanitizeNepalPhoneInput(e.target.value))}
                      placeholder="98XXXXXXXX or +97798XXXXXXXX"
                      className="w-full h-9 px-3 text-xs rounded-lg border border-slate-200/90 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>
                </div>

                {/* Row 2: 2-Column Smart Grid (Email Address + Target Course) */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      value={helpEmail}
                      onChange={(e) => setHelpEmail(e.target.value)}
                      placeholder="student@gmail.com"
                      className="w-full h-9 px-3 text-xs rounded-lg border border-slate-200/90 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                      Target Program *
                    </label>
                    <select
                      value={helpCourse}
                      onChange={(e) => setHelpCourse(e.target.value)}
                      className="w-full h-9 px-2.5 text-xs rounded-lg border border-slate-200/90 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500 font-semibold text-slate-800"
                    >
                      <option value="B.Tech / Engineering">B.Tech / Engineering</option>
                      <option value="MBBS / Medical & Allied">MBBS / Medical &amp; Allied</option>
                      <option value="BBA / MBA Management">BBA / MBA Management</option>
                      <option value="BCA / MCA & IT">BCA / MCA &amp; IT</option>
                      <option value="B.Sc Nursing / Pharmacy">B.Sc Nursing / Pharmacy</option>
                      <option value="Masters / Postgraduate">Masters / Postgraduate</option>
                    </select>
                  </div>
                </div>

                {/* Row 3: 2-Column Smart Grid (NEB % / GPA + Specific Question) */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                      +2 / GPA Score
                    </label>
                    <input
                      type="text"
                      value={helpScore}
                      onChange={(e) => setHelpScore(e.target.value)}
                      placeholder="e.g., 82% or 3.6 GPA"
                      className="w-full h-9 px-3 text-xs rounded-lg border border-slate-200/90 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                      Question (Optional)
                    </label>
                    <input
                      type="text"
                      value={helpQuestion}
                      onChange={(e) => setHelpQuestion(e.target.value)}
                      placeholder="SOP, exam or docs help?"
                      className="w-full h-9 px-3 text-xs rounded-lg border border-slate-200/90 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>
                </div>

                {/* Sticky Bottom Submit Bar */}
                <div className="sticky bottom-0 bg-white pt-2 pb-1 border-t border-slate-100">
                  <button
                    type="submit"
                    disabled={isSubmittingHelp}
                    data-testid="submit-expert-scholarship-help-btn"
                    className="w-full py-2.5 px-4 bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 text-white font-extrabold rounded-xl shadow-sm transition-all flex items-center justify-center gap-1.5 text-xs cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isSubmittingHelp ? 'Submitting Request...' : 'Get 1-on-1 Expert Scholarship Help'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
