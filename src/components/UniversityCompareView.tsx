import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Plus,
  Check,
  ShieldCheck,
  Award,
  GraduationCap,
  Home,
  Briefcase,
  Share2,
  Printer,
  ArrowRight,
  Trash2,
  Building,
  Pencil,
  Search,
  Loader2
} from 'lucide-react';
import { useUniKhoj } from '../context/UniKhojContext.tsx';
import {
  formatCurrency,
  buildCompareSharePayload,
  shareWithNativeOrClipboard,
  getExpectedNepaliFeeSummary,
  NEPALI_FEE_DISCLAIMER_TEXT,
  filterUniversities
} from '../utils/matching.ts';
import { exportUniversityComparisonPdf } from '../utils/pdfExport.ts';
import type { University, ApplicationStage } from '../types/index.ts';
import { featureLogService, inquiryService, onlineAdmissionService } from '../services/supabaseService.ts';
import { buildTrackedApplicationFromSubmission } from '../utils/applicationTrackingSync.ts';
import { UniversityEditModal } from './admin/modals/UniversityEditModal.tsx';
import { UniversityLogo } from './UniversityLogo.tsx';
import {
  sanitizeNepalPhoneInput,
  getNepalPhoneMaxLength
} from '../utils/phoneValidation.ts';

interface ComparedUniversityColumnCardProps {
  uni: University;
  isAdmin: boolean;
  onEdit: (uni: University) => void;
  onDelete: (id: string) => void;
  onRemove: (id: string) => void;
  onViewProfile: (uni: University) => void;
  onQuickApply: (uni: University) => void;
}

const ComparedUniversityColumnCard = React.memo<ComparedUniversityColumnCardProps>(({
  uni,
  isAdmin,
  onEdit,
  onDelete,
  onRemove,
  onViewProfile,
  onQuickApply,
}) => (
  <div
    data-testid={`compare-column-card-${uni.id}`}
    className="glass-card glass-card-interactive relative rounded-xl p-1.5 sm:p-2.5 flex flex-col items-center text-center group min-w-0 hover:-translate-y-1 transition-all duration-300"
  >
    {/* Admin Edit / Delete + Remove Button */}
    {isAdmin && (
      <div className="absolute -top-1.5 left-1 flex items-center gap-0.5 z-10 no-print">
        <button
          type="button"
          onClick={() => onEdit(uni)}
          className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-xs cursor-pointer"
          title="Edit University (Admin CMS)"
        >
          <Pencil className="w-2.5 h-2.5" />
        </button>
        <button
          type="button"
          onClick={() => onDelete(uni.id)}
          className="w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-xs cursor-pointer"
          title="Delete University (Admin CMS)"
        >
          <Trash2 className="w-2.5 h-2.5" />
        </button>
      </div>
    )}

    {/* Tiny Remove Button */}
    <button
      type="button"
      onClick={() => onRemove(uni.id)}
      className="no-print absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-slate-100 hover:bg-rose-500 hover:text-white text-slate-500 flex items-center justify-center transition-colors shadow-xs border border-slate-200 cursor-pointer z-10"
      title="Remove from comparison"
      aria-label={`Remove ${uni.shortName || uni.name}`}
    >
      <X className="w-3 h-3" />
    </button>

    {/* 3-Tier University Logo with Monogram/Crest Fallback */}
    <UniversityLogo university={uni} size="sm" />

    <h4
      className="text-[11px] sm:text-xs font-black text-slate-900 mt-1.5 line-clamp-1 w-full leading-tight"
      title={uni.name}
    >
      {uni.shortName || uni.name.split(' ')[0]}
    </h4>
    <span className="text-[9px] sm:text-[10px] text-slate-500 truncate w-full">
      {uni.city}, {uni.state}
    </span>

    {/* Compact Action Micro-Buttons */}
    <div className="grid grid-cols-2 gap-1 mt-1.5 w-full no-print">
      <button
        type="button"
        onClick={() => onViewProfile(uni)}
        className="py-0.5 px-1 rounded text-[9px] sm:text-[10px] font-bold bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 truncate cursor-pointer"
      >
        Profile
      </button>
      <button
        type="button"
        onClick={() => onQuickApply(uni)}
        className="py-0.5 px-1 rounded text-[9px] sm:text-[10px] font-black bg-orange-500 hover:bg-orange-600 text-white shadow-2xs active:scale-95 truncate cursor-pointer"
      >
        Apply
      </button>
    </div>
  </div>
));

export const UniversityCompareView: React.FC = () => {
  const { 
    universities, 
    compareList, 
    removeFromCompare, 
    clearCompare, 
    addToCompare,
    currency, 
    startAdmissionInquiry,
    setSelectedUniForModal,
    currentUser,
    submitInquiry,
    isAdmin,
    updateUniversity,
    deleteUniversity,
    navigateToHome,
    setActiveTab
  } = useUniKhoj();

  const [editingUniversity, setEditingUniversity] = useState<University | null | undefined>(undefined);

  const [selectorOpen, setSelectorOpen] = useState(false);
  const [compareSearchQuery, setCompareSearchQuery] = useState('');
  const searchInputRef = React.useRef<HTMLInputElement | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);
  const [shareToastMessage, setShareToastMessage] = useState<string>('');
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [quickApplyUni, setQuickApplyUni] = useState<University | null>(null);
  const [applyCourseId, setApplyCourseId] = useState('');
  const [applicantName, setApplicantName] = useState(currentUser?.name || '');
  const [applicantEmail, setApplicantEmail] = useState(currentUser?.email || '');
  const [applicantPhone, setApplicantPhone] = useState(currentUser?.phone || '');
  const [applySuccessMessage, setApplySuccessMessage] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Lock background scroll and notify floating action dock / bottom nav when Add University modal or Quick Apply modal is open
  useEffect(() => {
    const isAnyCompareModalOpen = Boolean(quickApplyUni || selectorOpen);
    if (isAnyCompareModalOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('unikhoj:modal-visibility', { detail: { isOpen: isAnyCompareModalOpen } })
      );
    }
    return () => {
      document.body.style.overflow = '';
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('unikhoj:modal-visibility', { detail: { isOpen: false } })
        );
      }
    };
  }, [quickApplyUni, selectorOpen]);

  // Auto-focus search input on desktop when Add University modal opens & close on Escape key
  useEffect(() => {
    if (!selectorOpen) return;
    if (typeof window !== 'undefined' && window.innerWidth >= 640) {
      const timer = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [selectorOpen]);

  useEffect(() => {
    if (!selectorOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectorOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectorOpen]);

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [referenceNumber, setReferenceNumber] = useState('');
  const [emailStatusNote, setEmailStatusNote] = useState('');

  // Swipe-to-back gesture state
  const [touchStart, setTouchStart] = useState<{ x: number; y: number } | null>(null);
  const [touchDelta, setTouchDelta] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const handleTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    if (!t) return;
    setTouchStart({ x: t.clientX, y: t.clientY });
    setTouchDelta({ x: 0, y: 0 });
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchStart) return;
    const t = e.touches[0];
    if (!t) return;
    setTouchDelta({ x: t.clientX - touchStart.x, y: t.clientY - touchStart.y });
  };

  const handleTouchEnd = () => {
    if (!touchStart) return;
    // Left-edge swipe-to-back gesture
    if (touchStart.x <= 50 && touchDelta.x > 75 && Math.abs(touchDelta.y) < 60) {
      navigateToHome();
    }
    setTouchStart(null);
    setTouchDelta({ x: 0, y: 0 });
  };

  // Get compared university objects
  const comparedUnis = useMemo(
    () => universities.filter(u => compareList.includes(u.id)),
    [universities, compareList]
  );

  // Log comparison event to feature_logs
  React.useEffect(() => {
    if (comparedUnis.length >= 2) {
      featureLogService.logFeatureActivity({
        feature_name: 'Compare Universities',
        action_details: `Compared ${comparedUnis.map(u => u.name).join(' vs ')} side-by-side`,
        compared_universities: comparedUnis.map(u => u.name)
      });
    }
  }, [compareList]);

  // Filtered full university directory by real-time smart search query (name, city, state, acronym, or course)
  const filteredModalUniversities = useMemo(() => {
    const q = compareSearchQuery.trim();
    if (!q) return universities;
    return filterUniversities(universities, { search: q });
  }, [universities, compareSearchQuery]);

  const openAddUniversityModal = () => {
    setSelectorOpen(true);
  };

  const closeAddUniversityModal = () => {
    setSelectorOpen(false);
    setCompareSearchQuery('');
  };

  const handleShare = async () => {
    const payload = buildCompareSharePayload(comparedUnis);
    if (typeof window !== 'undefined' && window.history?.replaceState) {
      const urlObj = new URL(payload.url, window.location.origin);
      window.history.replaceState({}, '', `${urlObj.pathname}${urlObj.search}`);
    }
    const summaryLines = comparedUnis.map((u) => {
      const lowestINR = u.courses.length > 0 ? Math.min(...u.courses.map((c) => c.annualTuitionINR)) : 120000;
      return `• ${u.name} (${u.city}): ₹${lowestINR.toLocaleString('en-IN')}/yr | NAAC ${u.naacGrade}`;
    });
    const fullSharePayload = {
      ...payload,
      text: summaryLines.length > 0
        ? `${payload.text}\n${summaryLines.join('\n')}\nHelpline: +977 980-5007407 | unikhoj.hq@gmail.com`
        : payload.text,
    };
    await shareWithNativeOrClipboard(fullSharePayload);
    setCopiedShare(true);
    setShareToastMessage('Comparison link copied to clipboard!');
    setTimeout(() => {
      setCopiedShare(false);
      setShareToastMessage('');
    }, 3200);
  };

  const handlePrint = async () => {
    if (isGeneratingPdf) return;
    setIsGeneratingPdf(true);
    try {
      const result = await exportUniversityComparisonPdf({
        captureElementId: 'comparison-capture-area',
        comparedUnis,
        currency,
      });
      if (result.method === 'pdf-download') {
        setShareToastMessage(`${result.filename} downloaded!`);
        setTimeout(() => {
          setShareToastMessage('');
        }, 3200);
      }
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2.5 sm:py-5 space-y-2.5 sm:space-y-4 animate-fadeIn overflow-x-hidden w-full max-w-full"
    >
      {/* Share / PDF Download Toast Notification */}
      {shareToastMessage && (
        <div
          role="status"
          data-testid="compare-share-toast"
          className="no-print fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-[#0B2545] text-white text-xs font-bold shadow-2xl border border-indigo-400/40 flex items-center gap-2 animate-fadeIn whitespace-nowrap"
        >
          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{shareToastMessage}</span>
        </div>
      )}

      {/* Compact Header with Title & Streamlined Inline Action Controls */}
      <div className="glass-card flex flex-col md:flex-row md:items-center justify-between gap-2 rounded-2xl p-3 sm:p-4 no-print">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold bg-indigo-100/80 text-[#4f46e5] mb-0.5">
            <span>Side-by-Side Evaluation</span>
          </div>
          <h1 className="text-lg sm:text-2xl font-extrabold text-[#0B2545] font-display leading-tight">
            Compare Indian Universities
          </h1>
          <p
            data-testid="compare-subtitle"
            className="text-slate-600 text-[11px] sm:text-xs mt-0.5 py-0 leading-tight"
          >
            Analyze tuition fees, hostel expenses, placement stats, and Nepali student support across up to 3 selected institutions.
          </p>
        </div>

        <div
          data-testid="compare-action-buttons-row"
          className="relative flex flex-row flex-wrap items-center gap-1.5 w-full md:w-auto shrink-0 no-print"
        >
          <button
            type="button"
            data-testid="compare-share-btn"
            onClick={handleShare}
            className="glass-input px-2.5 py-1 rounded-lg hover:bg-white/85 text-slate-800 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
          >
            <Share2 className="w-3 h-3 text-[#4f46e5]" />
            <span>{copiedShare ? 'Copied!' : 'Share'}</span>
          </button>

          {compareList.length > 0 && (
            <>
              <button
                type="button"
                data-testid="compare-print-pdf-btn"
                onClick={handlePrint}
                disabled={isGeneratingPdf}
                className="glass-input inline-flex px-2.5 py-1 rounded-lg hover:bg-white/85 disabled:opacity-75 text-slate-800 text-[11px] font-semibold items-center gap-1 transition-colors cursor-pointer"
              >
                {isGeneratingPdf ? (
                  <>
                    <Loader2 className="w-3 h-3 text-[#4f46e5] animate-spin" />
                    <span>Exporting...</span>
                  </>
                ) : (
                  <>
                    <Printer className="w-3 h-3 text-slate-600" />
                    <span>Print / PDF</span>
                  </>
                )}
              </button>

              <button
                type="button"
                data-testid="compare-clear-all-btn"
                onClick={() => {
                  clearCompare();
                  setCompareSearchQuery('');
                }}
                className="px-2.5 py-1 rounded-lg text-rose-600 hover:bg-rose-50 border border-rose-200 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>Clear All</span>
              </button>
            </>
          )}

          <button
            type="button"
            data-testid="compare-add-university-btn"
            onClick={openAddUniversityModal}
            className="justify-center px-3 py-1.5 rounded-lg bg-[#0B2545] hover:bg-[#133863] text-white text-[11px] font-bold inline-flex items-center gap-1.5 active:scale-[0.98] transition-all duration-200 ease-out shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Add University ({compareList.length}/3)</span>
          </button>
        </div>
      </div>

      {/* When Empty */}
      {comparedUnis.length === 0 ? (
        <div
          data-testid="compare-empty-state"
          className="glass-card text-center py-10 sm:py-14 rounded-2xl p-4 sm:p-8 overflow-hidden"
        >
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#00A896]/15 text-[#00A896] flex items-center justify-center mx-auto mb-3 border border-[#00A896]/25">
            <Building className="w-6 h-6 sm:w-7 sm:h-7" />
          </div>
          <h3 className="text-base sm:text-lg font-bold text-[#0B2545]">
            No universities added to compare yet
          </h3>
          <p className="text-slate-600 text-xs sm:text-sm max-w-md mx-auto mt-1 mb-5">
            Explore universities and add up to 3 campuses to compare tuition fees, SAARC scholarships, placements, and TU equivalence side-by-side.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              data-testid="compare-empty-explore-btn"
              onClick={() => {
                setActiveTab('universities');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-[#0B2545] hover:bg-[#133863] text-white shadow-xs transition-all cursor-pointer"
            >
              <span>Explore Universities</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              data-testid="compare-empty-add-selector-btn"
              onClick={openAddUniversityModal}
              className="glass-input inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold hover:bg-white/85 text-[#0B2545] transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#00A896]" />
              <span>Add University</span>
            </button>
          </div>
        </div>
      ) : (
        /* Capture Area for PDF Download & Print Report (Transparent so glass cards blur the root ambient canvas) */
        <div
          id="comparison-capture-area"
          data-testid="comparison-capture-area"
          className="space-y-4 bg-transparent rounded-2xl"
        >
          {/* Print & PDF Official UniKhoj Header & INR/NPR Fee Breakdown Table */}
          <div
            data-testid="compare-print-report-header"
            className="hidden print:block border-b-2 border-[#0B2545] pb-4 mb-4 p-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-[#F97316] text-white flex items-center justify-center font-extrabold">
                  🎓
                </div>
                <div>
                  <div className="text-xl font-extrabold text-[#0B2545]">
                    UniKhoj 🇳🇵 — Official Indian University Comparison Report
                  </div>
                  <div className="text-xs text-slate-600">
                    One Dream | One Journey | One Khoj • Verified Nepali Student Admissions &amp; SAARC Scholarship Desk
                  </div>
                </div>
              </div>
              <div className="text-right text-xs text-slate-700 font-semibold">
                <div>Helpline: +977 980-5007407</div>
                <div>
                  Email: <a href="mailto:unikhoj.hq@gmail.com" className="hover:underline">unikhoj.hq@gmail.com</a>
                </div>
                <div>Birgunj Head Office, Nepal</div>
              </div>
            </div>

            {comparedUnis.length > 0 && (
              <div className="mt-3 pt-3 border-t border-slate-200">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Expected INR Fee Breakdown Summary
                </div>
                <table className="w-full text-left border-collapse text-xs border border-slate-300">
                  <thead>
                    <tr className="bg-slate-100 text-slate-900">
                      <th className="p-2 border border-slate-300">Institution</th>
                      <th className="p-2 border border-slate-300">NAAC / NIRF</th>
                      <th className="p-2 border border-slate-300">Annual Tuition (INR)</th>
                      <th className="p-2 border border-slate-300">Hostel &amp; 4-Yr Package (INR)</th>
                      <th className="p-2 border border-slate-300">Avg / Highest CTC</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comparedUnis.map((u) => {
                      const feeSummary = getExpectedNepaliFeeSummary(u);
                      return (
                        <tr key={`print-row-${u.id}`} className="border-t border-slate-200">
                          <td className="p-2 border border-slate-300 font-bold">{u.name} ({u.city})</td>
                          <td className="p-2 border border-slate-300">NAAC {u.naacGrade} • {u.nirfRanking ? `NIRF #${u.nirfRanking}` : 'Approved'}</td>
                          <td className="p-2 border border-slate-300 font-mono">{feeSummary.expectedAnnualTuitionText}</td>
                          <td className="p-2 border border-slate-300 font-mono">{feeSummary.singleLinePackagePillText}</td>
                          <td className="p-2 border border-slate-300 font-mono">₹{u.placementStats.averagePackageLPA} LPA / ₹{u.placementStats.highestDomesticPackageLPA || u.placementStats.highestPackageLPA} LPA</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Compact 3-Column Matrix Layout (Fits 100% on mobile without horizontal scrolling) */}
          <div className="glass-card rounded-2xl overflow-hidden">
          {/* Top 3-University Column Header */}
          <div className="bg-white/35 p-2 sm:p-3 border-b border-white/75">
            <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
              {[0, 1, 2].map((idx) => {
                const uni = comparedUnis[idx];
                if (uni) {
                  return (
                    <ComparedUniversityColumnCard
                      key={uni.id}
                      uni={uni}
                      isAdmin={isAdmin}
                      onEdit={setEditingUniversity}
                      onDelete={deleteUniversity}
                      onRemove={removeFromCompare}
                      onViewProfile={setSelectedUniForModal}
                      onQuickApply={(targetUni) => {
                        setQuickApplyUni(targetUni);
                        setApplyCourseId(targetUni.courses[0]?.id || '');
                        setApplicantName(currentUser?.name || 'Nepali Applicant');
                        setApplicantEmail(currentUser?.email || 'applicant@unikhoj.student');
                        setApplicantPhone(currentUser?.phone || '+977 9800000000');
                        setApplySuccessMessage(false);
                      }}
                    />
                  );
                }

                return (
                  <button
                    key={`empty-${idx}`}
                    type="button"
                    data-testid={`compare-slot-add-btn-${idx}`}
                    onClick={openAddUniversityModal}
                    className="no-print glass-card hover:bg-white/75 border-2 border-dashed !border-emerald-500/45 hover:!border-emerald-500 rounded-xl p-2 sm:p-2.5 flex flex-col items-center justify-center text-center hover:-translate-y-1 transition-all duration-300 cursor-pointer min-h-[96px] group"
                  >
                    <div className="w-6 h-6 rounded-full bg-white/80 border border-emerald-300/70 group-hover:border-emerald-500 flex items-center justify-center text-emerald-700 mb-1">
                      <Plus className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-[10px] sm:text-xs font-bold text-slate-800 group-hover:text-emerald-800">
                      + Add Uni
                    </span>
                    <span className="text-[9px] text-slate-500">
                      Slot {idx + 1}/3
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Matrix Category Rows (Full-width dividers + 3 equal columns below each) */}
          <div className="p-2 sm:p-4 space-y-3 sm:space-y-4">
            {/* Category 1: Accreditation & Rank */}
            <div className="space-y-1.5">
              <div className="glass-input w-full text-slate-900 px-2 sm:px-3 py-1 rounded-lg text-[10px] sm:text-xs font-black tracking-wide flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span>🏆 ACCREDITATION & RANK</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 sm:gap-3 px-0.5">
                {[0, 1, 2].map((idx) => {
                  const uni = comparedUnis[idx];
                  if (!uni) return <div key={idx} className="p-2 text-center text-slate-400 text-xs">—</div>;
                  return (
                    <div key={uni.id} className="glass-card p-1.5 sm:p-2 rounded-lg space-y-1">
                      <div className="inline-block px-1.5 py-0.5 rounded text-[10px] sm:text-xs font-bold bg-emerald-100/90 text-emerald-800">
                        NAAC {uni.naacGrade}
                      </div>
                      <div className="text-[10px] sm:text-[11px] font-semibold text-slate-700">
                        {uni.nirfRanking ? (
                          <span className="text-blue-700 font-bold">NIRF #{uni.nirfRanking}</span>
                        ) : (
                          <span className="text-slate-500">NIRF Unranked</span>
                        )}
                      </div>
                      <div className="text-[9px] sm:text-[10px] text-slate-600 font-medium truncate">
                        {uni.type}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Category 2: Expected Annual Fee & Avg. 4-Year Total Package */}
            <div className="space-y-1.5">
              <div className="glass-input w-full text-slate-900 px-2 sm:px-3 py-1 rounded-lg text-[10px] sm:text-xs font-black tracking-wide flex items-center gap-1.5">
                <GraduationCap className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                <span>💰 EXPECTED ANNUAL FEE &amp; AVG. 4-YR PACKAGE ({currency})</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 sm:gap-3 px-0.5">
                {[0, 1, 2].map((idx) => {
                  const uni = comparedUnis[idx];
                  if (!uni) return <div key={idx} className="p-2 text-center text-slate-400 text-xs">—</div>;
                  const feeSummary = getExpectedNepaliFeeSummary(uni);
                  return (
                    <div key={uni.id} className="glass-card p-1.5 sm:p-2 rounded-lg space-y-1">
                      <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">
                        EXPECTED ANNUAL FEE
                      </span>
                      <div className="text-xs sm:text-sm font-extrabold text-[#0B2545] leading-tight whitespace-nowrap">
                        {feeSummary.expectedAnnualTuitionText}
                      </div>
                      <div className="px-1.5 py-1 rounded bg-white/75 border border-white/90 text-[9px] sm:text-[10px] font-semibold text-slate-700 leading-tight">
                        {feeSummary.singleLinePackagePillText}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Category 3: Expected Hostel & Mess Package */}
            <div className="space-y-1.5">
              <div className="glass-input w-full text-slate-900 px-2 sm:px-3 py-1 rounded-lg text-[10px] sm:text-xs font-black tracking-wide flex items-center gap-1.5">
                <Home className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <span>🏠 EXPECTED HOSTEL &amp; MESS PACKAGE (ANNUAL)</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 sm:gap-3 px-0.5">
                {[0, 1, 2].map((idx) => {
                  const uni = comparedUnis[idx];
                  if (!uni) return <div key={idx} className="p-2 text-center text-slate-400 text-xs">—</div>;
                  return (
                    <div key={uni.id} className="glass-card p-1.5 sm:p-2 rounded-lg text-[10px] sm:text-xs space-y-1">
                      <div className="text-slate-900">
                        <span className="font-bold text-[9px] sm:text-[10px] text-slate-500 uppercase block">Non-AC (Expected)</span>
                        <span className="font-extrabold">~{formatCurrency(uni.hostelFeesAnnualINR.nonAc, currency)}/yr</span>
                      </div>
                      <div className="text-slate-900">
                        <span className="font-bold text-[9px] sm:text-[10px] text-slate-500 uppercase block">AC (Expected)</span>
                        <span className="font-extrabold">~{formatCurrency(uni.hostelFeesAnnualINR.ac, currency)}/yr</span>
                      </div>
                      <p className="text-[9px] sm:text-[10px] text-slate-600 line-clamp-2 leading-tight">
                        {uni.messDetails}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Category 4: Nepali Students & TU Equivalence */}
            <div className="space-y-1.5">
              <div className="glass-input w-full text-slate-900 px-2 sm:px-3 py-1 rounded-lg text-[10px] sm:text-xs font-black tracking-wide flex items-center gap-1.5">
                <span className="text-xs">🇳🇵</span>
                <span>NEPALI STUDENTS & TU EQUIVALENCE</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 sm:gap-3 px-0.5">
                {[0, 1, 2].map((idx) => {
                  const uni = comparedUnis[idx];
                  if (!uni) return <div key={idx} className="p-2 text-center text-slate-400 text-xs">—</div>;
                  return (
                    <div key={uni.id} className="glass-card p-1.5 sm:p-2 rounded-lg space-y-1">
                      <div className="text-[10px] sm:text-xs font-black text-rose-700 flex items-center gap-1">
                        <span>{uni.nepalSupport.nepaliStudentCount}+ Nepali</span>
                      </div>
                      <div className="text-[9px] sm:text-[10px] text-slate-600 font-medium line-clamp-2 leading-tight">
                        {uni.nepalSupport.nepaliAssociation}
                      </div>
                      <div className="text-[9px] sm:text-[10px] text-emerald-700 font-bold leading-tight">
                        {uni.nepalSupport.equivalenceSupport ? '✓ TU / CTTEV Equivalence Passed' : 'Equivalence Assist'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Category 5: Placements & Highest CTC */}
            <div className="space-y-1.5">
              <div className="glass-input w-full text-slate-900 px-2 sm:px-3 py-1 rounded-lg text-[10px] sm:text-xs font-black tracking-wide flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>💼 PLACEMENTS & HIGHEST CTC</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 sm:gap-3 px-0.5">
                {[0, 1, 2].map((idx) => {
                  const uni = comparedUnis[idx];
                  if (!uni) return <div key={idx} className="p-2 text-center text-slate-400 text-xs">—</div>;
                  return (
                    <div key={uni.id} className="glass-card p-1.5 sm:p-2 rounded-lg space-y-1 text-[10px] sm:text-xs">
                      <div>
                        <span className="text-[9px] text-slate-500 uppercase font-bold block">Avg CTC</span>
                        <span className="font-extrabold text-slate-900">₹{uni.placementStats.averagePackageLPA} LPA</span>
                      </div>
                      <div>
                        <span className="text-[9px] text-slate-500 uppercase font-bold block">Highest CTC</span>
                        <span className="font-extrabold text-blue-700">
                          ₹{uni.placementStats.highestDomesticPackageLPA || uni.placementStats.highestPackageLPA} LPA
                        </span>
                      </div>
                      <div className="text-[9px] sm:text-[10px] text-emerald-800 font-bold bg-emerald-50/80 px-1 py-0.5 rounded truncate">
                        {uni.placementStats.highestInternationalPackageText ||
                          (uni.placementStats.highestInternationalPackageLPA
                            ? `₹${uni.placementStats.highestInternationalPackageLPA >= 100
                                 ? (uni.placementStats.highestInternationalPackageLPA / 100).toFixed(2) + ' Cr'
                                 : uni.placementStats.highestInternationalPackageLPA + ' LPA'}`
                            : `Global Offers`)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Category 6: Key Available Courses */}
            <div className="space-y-1.5">
              <div className="glass-input w-full text-slate-900 px-2 sm:px-3 py-1 rounded-lg text-[10px] sm:text-xs font-black tracking-wide flex items-center gap-1.5">
                <Building className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                <span>🎓 POPULAR COURSES</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 sm:gap-3 px-0.5">
                {[0, 1, 2].map((idx) => {
                  const uni = comparedUnis[idx];
                  if (!uni) return <div key={idx} className="p-2 text-center text-slate-400 text-xs">—</div>;
                  return (
                    <div key={uni.id} className="glass-card p-1.5 sm:p-2 rounded-lg flex flex-wrap gap-1">
                      {uni.courses.slice(0, 4).map((c) => (
                        <span 
                          key={c.id}
                          className="px-1.5 py-0.5 rounded text-[9px] sm:text-[10px] font-bold bg-white/75 border border-white/90 text-slate-800"
                        >
                          {c.degree}
                        </span>
                      ))}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Category 7: Scholarships & Intake Status */}
            <div className="space-y-1.5">
              <div className="glass-input w-full text-slate-900 px-2 sm:px-3 py-1 rounded-lg text-[10px] sm:text-xs font-black tracking-wide flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>🎁 SCHOLARSHIPS & INTAKE STATUS</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 sm:gap-3 px-0.5">
                {[0, 1, 2].map((idx) => {
                  const uni = comparedUnis[idx];
                  if (!uni) return <div key={idx} className="p-2 text-center text-slate-400 text-xs">—</div>;
                  return (
                    <div key={uni.id} className="glass-card p-1.5 sm:p-2 rounded-lg space-y-1 text-[10px] sm:text-xs">
                      <span className="inline-block text-[9px] font-black text-emerald-700 bg-emerald-50/90 px-1.5 py-0.5 rounded border border-emerald-200">
                        2027-2028 Intake Open
                      </span>
                      <p className="text-[9px] text-slate-600 line-clamp-2 leading-tight">
                        {uni.scholarshipsAvailable[0] || 'Up to 50% SAARC merit scholarship available'}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          </div>
        </div>
      )}

      {/* Large Centered Frosted-Glass "Add University to Compare" Modal (Portal-Rendered to document.body at z-[9999]) */}
      {selectorOpen && typeof document !== 'undefined' && createPortal(
        <div
          data-testid="compare-add-university-modal-backdrop"
          className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-slate-900/35 backdrop-blur-md animate-fadeIn"
          onClick={closeAddUniversityModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="compare-add-university-modal-title"
            data-testid="compare-add-university-modal"
            onClick={(e) => e.stopPropagation()}
            className="glass-modal relative max-w-2xl w-[92vw] max-h-[82vh] flex flex-col rounded-2xl sm:rounded-3xl overflow-hidden text-slate-900 shadow-[0_24px_64px_-12px_rgba(15,23,42,0.28),0_8px_24px_-6px_rgba(15,23,42,0.12),inset_0_1px_0_0_rgba(255,255,255,0.95)] border border-white/85 bg-white/80 backdrop-blur-[22px] backdrop-saturate-[160%]"
          >
            {/* Subtle Specular Diagonal Top Glass Sheen */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.72)_0%,rgba(255,255,255,0.24)_38%,rgba(255,255,255,0.03)_55%,transparent_100%)]"
            />

            {/* 1. Modal Header */}
            <div className="relative z-10 flex items-center justify-between gap-3 px-4 sm:px-6 pt-4 sm:pt-5 pb-3 border-b border-slate-200/70 bg-white/45">
              <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 min-w-0">
                <h2
                  id="compare-add-university-modal-title"
                  className="text-base sm:text-lg font-extrabold text-[#0B2545] tracking-tight"
                >
                  Add University to Compare
                </h2>
                <span
                  data-testid="compare-modal-selection-counter"
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border transition-colors ${
                    compareList.length >= 3
                      ? 'bg-amber-50/90 text-amber-800 border-amber-300/80'
                      : 'bg-slate-100/90 text-[#0B2545] border-slate-300/70'
                  }`}
                >
                  {compareList.length} / 3 Selected
                </span>
              </div>

              <button
                type="button"
                data-testid="compare-modal-close-btn"
                onClick={closeAddUniversityModal}
                className="w-8 h-8 rounded-full bg-white/80 hover:bg-white text-slate-500 hover:text-slate-900 border border-slate-200/80 flex items-center justify-center shadow-2xs transition-all cursor-pointer shrink-0"
                aria-label="Close Add University modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 2. Prominent Auto-Focused Frosted Search Bar */}
            <div className="relative z-10 px-4 sm:px-6 py-3 bg-white/40 border-b border-slate-200/60 space-y-2">
              <div className="relative flex items-center">
                <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  data-testid="compare-university-search-input"
                  value={compareSearchQuery}
                  onChange={(e) => setCompareSearchQuery(e.target.value)}
                  placeholder="Search by university name, city, acronym, or course..."
                  className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-white/85 hover:bg-white focus:bg-white border border-slate-200/90 focus:border-[#0B2545] text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 shadow-inner focus:outline-none focus:ring-2 focus:ring-[#0B2545]/15 transition-all"
                />
                {compareSearchQuery && (
                  <button
                    type="button"
                    data-testid="compare-modal-search-clear-btn"
                    onClick={() => {
                      setCompareSearchQuery('');
                      searchInputRef.current?.focus();
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full hover:bg-slate-200/70 text-slate-400 hover:text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
                    aria-label="Clear search query"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {compareList.length >= 3 && (
                <div
                  data-testid="compare-modal-max-limit-hint"
                  className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-amber-50/90 border border-amber-200/80 text-[11px] font-semibold text-amber-800"
                >
                  <span>Maximum 3 universities selected. Click &ldquo;✓ Added&rdquo; or a chip below to swap one out.</span>
                </div>
              )}
            </div>

            {/* 3. Scrollable Results List */}
            <div
              data-testid="compare-modal-results-list"
              className="relative z-10 flex-1 overflow-y-auto overflow-x-hidden px-3 sm:px-5 py-2.5 space-y-1.5"
            >
              {filteredModalUniversities.length === 0 ? (
                <div
                  data-testid="compare-modal-empty-search"
                  className="py-10 px-4 text-center space-y-3"
                >
                  <div className="w-11 h-11 rounded-2xl bg-slate-100/90 border border-slate-200/80 text-slate-500 flex items-center justify-center mx-auto">
                    <Search className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-[#0B2545]">
                      No matching universities found
                    </p>
                    <p className="text-xs text-slate-500">
                      No results matched &ldquo;{compareSearchQuery}&rdquo;. Try another name, city, or course.
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="compare-modal-empty-clear-btn"
                    onClick={() => {
                      setCompareSearchQuery('');
                      searchInputRef.current?.focus();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white hover:bg-slate-50 text-[#0B2545] border border-slate-300 text-xs font-bold shadow-2xs transition-all cursor-pointer"
                  >
                    <span>Clear Search</span>
                  </button>
                </div>
              ) : (
                filteredModalUniversities.map((uni) => {
                  const isSelected = compareList.includes(uni.id);
                  const isMaxReached = !isSelected && compareList.length >= 3;

                  return (
                    <div
                      key={uni.id}
                      data-testid={`compare-modal-uni-row-${uni.id}`}
                      className={`group flex items-center justify-between gap-3 p-2.5 sm:p-3 rounded-xl border transition-all ${
                        isSelected
                          ? 'bg-white/95 border-emerald-400/80 shadow-xs'
                          : 'bg-white/65 hover:bg-white/90 border-white/90 hover:border-slate-200/90 shadow-2xs'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                        <UniversityLogo university={uni} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs sm:text-sm font-extrabold text-[#0B2545] leading-snug break-words">
                              {uni.name}
                            </span>
                            {uni.shortName && uni.shortName !== uni.name && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200/70">
                                {uni.shortName}
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[11px] text-slate-600">
                            <span className="font-medium truncate">
                              {uni.city}, {uni.state}
                            </span>
                            <span className="text-slate-300">•</span>
                            <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200/70">
                              NAAC {uni.naacGrade}
                            </span>
                            {uni.nirfRanking && (
                              <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200/70">
                                NIRF #{uni.nirfRanking}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col items-end shrink-0">
                        {isSelected ? (
                          <button
                            type="button"
                            data-testid={`compare-modal-added-btn-${uni.id}`}
                            onClick={() => removeFromCompare(uni.id)}
                            title="Click to remove from comparison"
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-rose-600 text-white text-xs font-extrabold shadow-2xs transition-colors cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5 shrink-0" />
                            <span>Added</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            data-testid={`compare-modal-add-btn-${uni.id}`}
                            disabled={isMaxReached}
                            onClick={() => {
                              if (!isMaxReached) {
                                addToCompare(uni.id);
                              }
                            }}
                            title={isMaxReached ? 'Maximum 3 universities selected' : `Add ${uni.name} to compare`}
                            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                              isMaxReached
                                ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                                : 'bg-[#0B2545] hover:bg-[#133863] text-white shadow-2xs active:scale-95 cursor-pointer'
                            }`}
                          >
                            <Plus className="w-3.5 h-3.5 shrink-0" />
                            <span>Add</span>
                          </button>
                        )}
                        {isMaxReached && (
                          <span className="text-[9px] text-slate-400 font-medium mt-0.5 hidden sm:inline">
                            Max 3 selected
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* 4. Modal Footer with Removable Selected Chips & Primary Compare Now / Done CTA */}
            <div className="relative z-10 px-4 sm:px-6 py-3 bg-white/65 border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
                {comparedUnis.length === 0 ? (
                  <span className="text-xs text-slate-500 font-medium">
                    Select up to 3 universities above to compare side-by-side.
                  </span>
                ) : (
                  comparedUnis.map((u) => (
                    <span
                      key={`modal-chip-${u.id}`}
                      data-testid={`compare-modal-chip-${u.id}`}
                      className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full bg-white/95 border border-slate-300/80 text-xs font-bold text-[#0B2545] shadow-2xs max-w-[180px]"
                    >
                      <span className="truncate">{u.shortName || u.name}</span>
                      <button
                        type="button"
                        onClick={() => removeFromCompare(u.id)}
                        className="w-4 h-4 rounded-full hover:bg-rose-100 text-slate-400 hover:text-rose-600 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                        aria-label={`Remove ${u.shortName || u.name}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))
                )}
              </div>

              <button
                type="button"
                data-testid="compare-modal-done-btn"
                onClick={closeAddUniversityModal}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#0B2545] to-[#0D9488] hover:opacity-95 text-white text-xs sm:text-sm font-extrabold shadow-md transition-all cursor-pointer shrink-0 text-center"
              >
                {compareList.length > 0 ? `Compare Now (${compareList.length})` : 'Done'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Quick Apply Modal from Comparison (Viewport-Centered Portal Modal) */}
      {quickApplyUni && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
          onClick={() => setQuickApplyUni(null)}
        >
          <div 
            className="w-full max-w-md max-h-[88vh] overflow-y-auto rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col relative animate-in fade-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="bg-[#0B2545] p-5 sm:p-6 text-white relative">
              <button
                type="button"
                onClick={() => setQuickApplyUni(null)}
                className="absolute top-4 right-4 p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-3">
                <UniversityLogo university={quickApplyUni} size="md" />
                <div>
                  <div className="text-[10px] uppercase font-bold text-orange-400">
                    Direct Comparison Application
                  </div>
                  <h3 className="text-lg sm:text-xl font-black text-white">
                    {quickApplyUni.name}
                  </h3>
                  <div className="text-xs text-slate-300">
                    {quickApplyUni.city}, {quickApplyUni.state} • NAAC {quickApplyUni.naacGrade}
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-5 sm:p-6 space-y-4">
              {applySuccessMessage ? (
                <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-md">
                    <Check className="w-6 h-6" />
                  </div>
                  <h4 className="font-extrabold text-slate-900 text-lg">
                    Admission Inquiry Submitted!
                  </h4>
                  <p className="text-xs text-slate-600 leading-relaxed max-w-sm mx-auto">
                    Your application for <strong>{quickApplyUni.name}</strong> has been logged and assigned to Senior Counselor Ankit. You will receive an offer assessment via WhatsApp shortly.
                  </p>
                  <div className="space-y-2">
                    <div className="font-mono text-xs font-bold text-slate-800 bg-slate-100 p-2.5 rounded-xl border border-slate-200">
                      Application Reference: <span className="text-blue-700">{referenceNumber || 'REF-UNIKHOJ-2026-9182'}</span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Your direct application for <strong>{quickApplyUni.name}</strong> has been saved. Our admissions officer will contact your WhatsApp number.
                    </p>
                    {emailStatusNote && (
                      <p className="text-[11px] text-slate-500 bg-blue-50/60 p-2 rounded-lg border border-blue-100">
                        ℹ️ {emailStatusNote}
                      </p>
                    )}
                  </div>

                  <div className="pt-2 flex flex-col sm:flex-row gap-2 justify-center">
                    <button
                      type="button"
                      onClick={() => {
                        setQuickApplyUni(null);
                        setApplySuccessMessage(false);
                      }}
                      className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setQuickApplyUni(null);
                        setApplySuccessMessage(false);
                        startAdmissionInquiry(quickApplyUni);
                      }}
                      className="px-4 py-2 rounded-xl bg-[#0B2545] hover:bg-[#1E3A8A] text-white text-xs font-bold cursor-pointer"
                    >
                      Track in Admission Portal →
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!applicantName.trim() || !applicantPhone.trim()) {
                      setSubmitError('Please provide your name and WhatsApp contact number.');
                      return;
                    }
                    setSubmitError(null);
                    setIsSubmitting(true);

                    const courseObj = quickApplyUni.courses.find(c => c.id === applyCourseId) || quickApplyUni.courses[0];
                    const defaultEmail = (
                      currentUser?.email ||
                      (applicantEmail && applicantEmail.includes('@') ? applicantEmail : '') ||
                      'student@unikhoj.student'
                    )
                      .trim()
                      .toLowerCase();

                    const targetCourseLabel = courseObj ? `${courseObj.name} (${courseObj.degree})` : 'Bachelor Program';

                    try {
                      // 1. Save to Supabase online_admission_applications & admission_inquiries in parallel
                      const [supaAdmission, supaRes] = await Promise.all([
                        onlineAdmissionService.submitOnlineAdmission({
                          target_university: quickApplyUni.name,
                          target_program: targetCourseLabel,
                          full_name: applicantName.trim(),
                          email: defaultEmail,
                          whatsapp_number: applicantPhone.trim(),
                          permanent_address_nepal:
                            currentUser?.address ||
                            (currentUser?.cityInNepal ? `Ward 4, ${currentUser.cityInNepal}, Nepal` : 'Kathmandu, Nepal'),
                          highest_qualification:
                            currentUser?.qualification || currentUser?.currentEducation || 'NEB +2 Science',
                          class_12_percentage: 76.5,
                          application_status: 'Inquiry Submitted'
                        }),
                        inquiryService.submitAdmissionInquiry({
                          full_name: applicantName.trim(),
                          student_name: applicantName.trim(),
                          whatsapp_number: applicantPhone.trim(),
                          phone: applicantPhone.trim(),
                          email: defaultEmail,
                          academic_percentage: '76.5%',
                          target_course: targetCourseLabel,
                          target_university: quickApplyUni.name,
                          source_page: 'compare',
                          source_feature: 'Compare',
                          message: 'Direct admission inquiry submitted from Compare Universities table.',
                          status: 'Pending'
                        })
                      ]);

                      const generatedRef = String(
                        supaAdmission?.tracking_id ||
                          supaRes.data?.id ||
                          `US-${Math.floor(100000 + Math.random() * 900000)}`
                      );

                      const trackedPayload = buildTrackedApplicationFromSubmission({
                        id: generatedRef,
                        currentUser,
                        studentName: applicantName.trim(),
                        studentEmail: defaultEmail,
                        studentPhone: applicantPhone.trim(),
                        targetUniversityId: quickApplyUni.id,
                        targetUniversityName: quickApplyUni.name,
                        targetCourseId: courseObj ? courseObj.id : 'gen-deg',
                        targetCourseName: courseObj ? courseObj.name : 'Bachelor Program',
                        marksPercentage: 76.5,
                        status: 'Inquiry Submitted' as ApplicationStage,
                        counselorNotes: `Tracking ID: ${generatedRef}. Submitted via University Side-by-Side Comparison Engine. Reviewed for SAARC merit.`
                      });

                      // 2. Also sync with local application tracker & backend
                      const res = await fetch('/api/applications', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(trackedPayload)
                      }).catch(() => null);
                      const data = res ? await res.json().catch(() => ({})) : {};

                      setReferenceNumber(generatedRef);
                      setEmailStatusNote(
                        data.emailStatusMessage ||
                          'Application inquiry submitted & confirmation dispatched to unikhoj.hq@gmail.com.'
                      );
                      submitInquiry(trackedPayload);
                      setApplySuccessMessage(true);
                    } catch {
                      const fallbackRef = `US-${Math.floor(100000 + Math.random() * 900000)}`;
                      const fallbackPayload = buildTrackedApplicationFromSubmission({
                        id: fallbackRef,
                        currentUser,
                        studentName: applicantName.trim(),
                        studentEmail: defaultEmail,
                        studentPhone: applicantPhone.trim(),
                        targetUniversityId: quickApplyUni.id,
                        targetUniversityName: quickApplyUni.name,
                        targetCourseId: courseObj ? courseObj.id : 'gen-deg',
                        targetCourseName: courseObj ? courseObj.name : 'Bachelor Program',
                        marksPercentage: 76.5,
                        status: 'Inquiry Submitted' as ApplicationStage
                      });
                      setReferenceNumber(fallbackRef);
                      setEmailStatusNote('Application recorded in student portal.');
                      submitInquiry(fallbackPayload);
                      setApplySuccessMessage(true);
                    } finally {
                      setIsSubmitting(false);
                    }
                  }}
                  className="space-y-4"
                >
                  {submitError && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                      {submitError}
                    </div>
                  )}

                  {/* Select Target Program */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Target Course / Stream
                    </label>
                    <select
                      value={applyCourseId}
                      onChange={(e) => setApplyCourseId(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm bg-white focus:border-blue-600 focus:outline-hidden"
                    >
                      {quickApplyUni.courses.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.degree}) - ₹{c.annualTuitionINR.toLocaleString()}/yr
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Applicant Name */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Applicant Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={applicantName}
                      onChange={(e) => setApplicantName(e.target.value)}
                      placeholder="e.g. Suman Thapa"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm focus:border-blue-600 focus:outline-hidden"
                    />
                  </div>

                  {/* Email & Phone */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                        Email Address
                      </label>
                      <input
                        type="email"
                        value={applicantEmail}
                        onChange={(e) => setApplicantEmail(e.target.value)}
                        placeholder="applicant@gmail.com"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm focus:border-blue-600 focus:outline-hidden"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                        WhatsApp Number *
                      </label>
                      <input
                        type="tel"
                        inputMode="tel"
                        required
                        maxLength={getNepalPhoneMaxLength(applicantPhone)}
                        value={applicantPhone}
                        onChange={(e) => setApplicantPhone(sanitizeNepalPhoneInput(e.target.value))}
                        placeholder="98XXXXXXXX or +97798XXXXXXXX"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm focus:border-blue-600 focus:outline-hidden"
                      />
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full py-3.5 px-4 rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:bg-orange-300 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-orange-500/20 transition-all cursor-pointer active:scale-95"
                    >
                      {isSubmitting ? (
                        <span>Validating & Submitting...</span>
                      ) : (
                        <>
                          <span>Submit Direct Application</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
      {/* Admin CMS University Edit Modal */}
      {editingUniversity !== undefined && (
        <UniversityEditModal
          isOpen={true}
          onClose={() => setEditingUniversity(undefined)}
          university={editingUniversity || null}
          onSave={(saved) => {
            updateUniversity(saved);
            setEditingUniversity(undefined);
          }}
          onDelete={(id) => {
            deleteUniversity(id);
            setEditingUniversity(undefined);
          }}
        />
      )}
    </div>
  );
};
