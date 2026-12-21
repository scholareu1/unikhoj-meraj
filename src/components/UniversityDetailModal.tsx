import React, { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { 
  ArrowLeft, 
  MapPin, 
  Award, 
  ExternalLink, 
  CheckCircle2, 
  GraduationCap, 
  Home, 
  Briefcase, 
  Users, 
  Layers, 
  ArrowRight,
  Utensils,
  ShieldCheck,
  MessageCircle,
  Share2,
  Heart,
  Check,
  Sparkles,
  Send,
  X,
  Building2,
  Train
} from 'lucide-react';
import type { University, UniversityCourse, SeniorMentor } from '../types/index.ts';
import { useUniKhoj } from '../context/UniKhojContext.tsx';
import { 
  formatCurrency, 
  checkCourseEligibility, 
  matchMentorsForUniversity, 
  formatMentorCountryOnly,
  buildUniversitySharePayload,
  shareWithNativeOrClipboard,
  getExpectedNepaliFeeSummary,
  NEPALI_FEE_DISCLAIMER_TEXT
} from '../utils/matching.ts';
import {
  buildUniversitySeoUrl,
  generateUniversityJsonLd,
  generateUniversityFaqItems,
  generateUniversityFaqJsonLd
} from '../seo/universitySeo.ts';
import { studentConnectService } from '../services/supabaseService.ts';
import {
  sanitizeNepalPhoneInput,
  getNepalPhoneMaxLength
} from '../utils/phoneValidation.ts';
import { UniversityLogo } from './UniversityLogo.tsx';
import { CountryFlag } from './CountryFlag.tsx';
import {
  formatRankingBadge,
  formatUsdAmount,
  formatYearlyFeeDisplayUSD,
  getCountryByCode,
  isIndiaCountry,
  resolveUniversityCountryCode
} from '../utils/countryCatalog.ts';
import { trackStudentActivity } from '../utils/activityTracker.ts';

const RECRUITER_DOMAIN_MAP: Array<{ keywords: string[]; domain: string }> = [
  { keywords: ['microsoft'], domain: 'microsoft.com' },
  { keywords: ['amazon', 'aws'], domain: 'amazon.com' },
  { keywords: ['paypal'], domain: 'paypal.com' },
  { keywords: ['cisco'], domain: 'cisco.com' },
  { keywords: ['tcs', 'tata consultancy'], domain: 'www.tcs.com' },
  { keywords: ['infosys'], domain: 'infosys.com' },
  { keywords: ['accenture'], domain: 'accenture.com' },
  { keywords: ['deloitte'], domain: 'deloitte.com' },
  { keywords: ['google'], domain: 'google.com' },
  { keywords: ['wipro'], domain: 'wipro.com' },
  { keywords: ['cognizant'], domain: 'cognizant.com' },
  { keywords: ['ibm'], domain: 'ibm.com' },
  { keywords: ['capgemini'], domain: 'capgemini.com' },
  { keywords: ['hcl'], domain: 'hcltech.com' },
  { keywords: ['tech mahindra'], domain: 'techmahindra.com' },
  { keywords: ['oracle'], domain: 'oracle.com' },
  { keywords: ['adobe'], domain: 'adobe.com' },
  { keywords: ['walmart'], domain: 'walmart.com' },
  { keywords: ['goldman sachs'], domain: 'goldmansachs.com' },
  { keywords: ['jp morgan', 'jpmorgan'], domain: 'jpmorganchase.com' },
  { keywords: ['morgan stanley'], domain: 'morganstanley.com' },
  { keywords: ['intel'], domain: 'intel.com' },
  { keywords: ['qualcomm'], domain: 'qualcomm.com' },
  { keywords: ['samsung'], domain: 'samsung.com' },
  { keywords: ['bosch'], domain: 'bosch.com' },
  { keywords: ['flipkart'], domain: 'flipkart.com' },
  { keywords: ['zoho'], domain: 'zoho.com' },
  { keywords: ['ey', 'ernst & young'], domain: 'ey.com' },
  { keywords: ['pwc'], domain: 'pwc.com' },
  { keywords: ['kpmg'], domain: 'kpmg.com' },
  { keywords: ['palo alto'], domain: 'paloaltonetworks.com' },
  { keywords: ['atlassian'], domain: 'atlassian.com' },
  { keywords: ['meta', 'facebook'], domain: 'meta.com' },
  { keywords: ['apple'], domain: 'apple.com' },
  { keywords: ['salesforce'], domain: 'salesforce.com' },
  { keywords: ['sap'], domain: 'sap.com' },
  { keywords: ['siemens'], domain: 'siemens.com' },
  { keywords: ['l&t', 'larsen'], domain: 'larsentoubro.com' },
  { keywords: ['mahindra'], domain: 'mahindra.com' },
  { keywords: ['tata motors', 'tata steel', 'tata'], domain: 'tata.com' },
  { keywords: ['reliance', 'jio'], domain: 'ril.com' },
  { keywords: ['airtel'], domain: 'airtel.in' },
  { keywords: ['icici'], domain: 'icicibank.com' },
  { keywords: ['hdfc'], domain: 'hdfcbank.com' },
  { keywords: ['axis bank'], domain: 'axisbank.com' },
  { keywords: ['apollo'], domain: 'apollohospitals.com' },
  { keywords: ['fortis'], domain: 'fortishealthcare.com' },
  { keywords: ['max healthcare'], domain: 'maxhealthcare.in' },
  { keywords: ['cipla'], domain: 'cipla.com' },
  { keywords: ['sun pharma'], domain: 'sunpharma.com' },
  { keywords: ['dr. reddy', 'dr reddy'], domain: 'drreddys.com' },
  { keywords: ['biocon'], domain: 'biocon.com' }
];

function resolveRecruiterDomain(companyName: string): string {
  const lower = (companyName || '').toLowerCase().trim();
  for (const item of RECRUITER_DOMAIN_MAP) {
    if (item.keywords.some((kw) => lower.includes(kw))) {
      return item.domain;
    }
  }
  const slug = lower.replace(/\([^)]*\)/g, '').replace(/[^a-z0-9]/g, '');
  return slug ? `${slug}.com` : 'google.com';
}

const RecruiterLogoChip: React.FC<{ company: string }> = ({ company }) => {
  return (
    <span
      data-testid="recruiter-logo-chip"
      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-slate-200 shadow-2xs text-xs font-semibold text-slate-800"
    >
      <Building2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
      <span>{company}</span>
    </span>
  );
};

interface UniversityDetailModalProps {
  university: University | null;
  onClose: () => void;
  onApplyCourse: (uni: University, course?: UniversityCourse) => void;
}

export const UniversityDetailModal: React.FC<UniversityDetailModalProps> = ({
  university,
  onClose,
  onApplyCourse
}) => {
  const { 
    currency, 
    compareList, 
    addToCompare, 
    removeFromCompare, 
    savedUniversities,
    toggleSaveUniversity,
    mentors,
    currentUser,
    submitLeadInquiry
  } = useUniKhoj();

  const [activeSectionTab, setActiveSectionTab] = useState<'all' | 'courses' | 'seniors' | 'scholarships' | 'campus'>('all');
  const [nebPercentInput, setNebPercentInput] = useState<number>(75);
  const [nebStreamInput, setNebStreamInput] = useState<string>('NEB +2 Science');
  const [shareToast, setShareToast] = useState<string>('');

  // 1-on-1 Senior Guidance Modal State (supports both Case A: Matched Mentor & Case B: Generic University Fallback)
  const [selectedMentorForQuestion, setSelectedMentorForQuestion] = useState<SeniorMentor | null>(null);
  const [isGenericSeniorModalOpen, setIsGenericSeniorModalOpen] = useState(false);
  const [studentQuestionText, setStudentQuestionText] = useState('');
  const [studentAskName, setStudentAskName] = useState(currentUser?.name || '');
  const [studentAskPhone, setStudentAskPhone] = useState(currentUser?.phone || '');
  const [studentAskEmail, setStudentAskEmail] = useState(currentUser?.email || '');
  const [studentAskStream, setStudentAskStream] = useState(currentUser?.qualification || '+2 Science');
  const [isSendingMentorRequest, setIsSendingMentorRequest] = useState(false);
  const [mentorRequestLeadId, setMentorRequestLeadId] = useState('');
  const [questionSentSuccess, setQuestionSentSuccess] = useState(false);

  // Left-edge swipe-to-back gesture refs
  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);

  const seniorsSectionRef = useRef<HTMLDivElement | null>(null);

  const isCwsModalOpen = Boolean(selectedMentorForQuestion || isGenericSeniorModalOpen);

  useEffect(() => {
    if (isCwsModalOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isCwsModalOpen]);

  useEffect(() => {
    if (!university) return;
    trackStudentActivity({
      eventType: 'university_view',
      targetId: university.id,
      targetName: university.name,
      sourcePage: 'University Profile',
      studentPhone: currentUser?.phone,
      studentEmail: currentUser?.email,
      metadata: { universityName: university.name, state: university.state }
    });
  }, [university?.id]);

  if (!university) return null;

  const isCompared = compareList.includes(university.id);
  const isSaved = savedUniversities.includes(university.id);

  // Strict University-to-Student Mentor (CWS) Linking (NEVER falls back to unrelated universities)
  const matchedMentors = matchMentorsForUniversity(university, mentors);
  const displayMentors = matchedMentors;

  // Country-isolated display helpers
  const isIndia = isIndiaCountry(university);
  const countryMeta = getCountryByCode(resolveUniversityCountryCode(university));
  const intlRankBadge = formatRankingBadge(university);
  const intlFeeDisplay = formatYearlyFeeDisplayUSD(university);

  // Calculate key stats for the 4-Column Highlights Bar
  const feeSummary = getExpectedNepaliFeeSummary(university);

  const rawHighestText = university.placementStats.highestInternationalPackageText ||
    (university.placementStats.highestInternationalPackageLPA
      ? `₹${university.placementStats.highestInternationalPackageLPA >= 100
          ? (university.placementStats.highestInternationalPackageLPA / 100).toFixed(2) + ' Cr'
          : university.placementStats.highestInternationalPackageLPA + ' LPA'}`
      : `₹${university.placementStats.highestDomesticPackageLPA || university.placementStats.highestPackageLPA} LPA`);

  const highestPackageDisplay = rawHighestText.split('(')[0].trim();

  const topScholarshipWaiver = university.courses[0]?.scholarshipUpTo || 'Up to 50% SAARC Waiver';

  const toggleCompare = () => {
    if (isCompared) {
      removeFromCompare(university.id);
    } else {
      addToCompare(university.id);
    }
  };

  const handleShareUniversity = async () => {
    const basePayload = buildUniversitySharePayload(university, window.location.origin);
    const cleanSeoUrl = buildUniversitySeoUrl(university, window.location.origin);
    const payload = {
      ...basePayload,
      url: cleanSeoUrl
    };
    try {
      window.history.replaceState({}, '', cleanSeoUrl);
    } catch {
      // ignore history errors
    }
    const result = await shareWithNativeOrClipboard(payload);
    if (result.message) {
      setShareToast('Link copied to clipboard! Ready to share.');
      setTimeout(() => setShareToast(''), 3200);
    }
  };

  const handleApplyClick = (course?: UniversityCourse) => {
    if (course) {
      trackStudentActivity({
        eventType: 'course_click',
        targetId: course.id,
        targetName: course.name,
        sourcePage: 'University Detail Courses',
        userId: currentUser?.id,
        studentEmail: currentUser?.email,
        studentPhone: currentUser?.phone,
        metadata: {
          universityName: university.name,
          courseName: course.name,
          degree: course.degree
        }
      });
    }
    onClose();
    onApplyCourse(university, course);
  };

  const handleJumpToSeniors = () => {
    setActiveSectionTab('all');
    setTimeout(() => {
      if (seniorsSectionRef.current) {
        seniorsSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 50);
  };

  const closeCwsModal = () => {
    setSelectedMentorForQuestion(null);
    setIsGenericSeniorModalOpen(false);
  };

  const handleOpenMentorQuestion = (mentor: SeniorMentor) => {
    setIsGenericSeniorModalOpen(false);
    setSelectedMentorForQuestion(mentor);
    setStudentAskName(currentUser?.name || '');
    setStudentAskPhone(currentUser?.phone || '');
    setStudentAskEmail(currentUser?.email || '');
    setStudentAskStream(currentUser?.qualification || '+2 Science');
    setStudentQuestionText(`Namaste ${mentor.name.split(' ')[0]} Dai/Didi, I am planning to apply to ${university.shortName || university.name} from Nepal. How is the faculty, hostel food, and SAARC scholarship continuation?`);
    setQuestionSentSuccess(false);
    setMentorRequestLeadId('');
  };

  const handleOpenGenericSeniorRequest = () => {
    setSelectedMentorForQuestion(null);
    setIsGenericSeniorModalOpen(true);
    setStudentAskName(currentUser?.name || '');
    setStudentAskPhone(currentUser?.phone || '');
    setStudentAskEmail(currentUser?.email || '');
    setStudentAskStream(currentUser?.qualification || '+2 Science');
    setStudentQuestionText(
      `Namaste UniKhoj Team, I want to connect with a Nepali senior studying at ${university.name} to ask about faculty, hostel food, and campus life.`
    );
    setQuestionSentSuccess(false);
    setMentorRequestLeadId('');
  };

  const handleSendMentorQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!selectedMentorForQuestion && !isGenericSeniorModalOpen) || !studentAskName.trim() || !studentAskPhone.trim()) return;
    setIsSendingMentorRequest(true);
    const targetMentorName = selectedMentorForQuestion
      ? selectedMentorForQuestion.name
      : 'Nepali Student Senior (UniKhoj Peer Network)';
    const targetMentorUniversity = selectedMentorForQuestion
      ? (selectedMentorForQuestion.currentUniversity || university.name)
      : university.name;
    try {
      const safeEmail = studentAskEmail.trim() && studentAskEmail.includes('@')
        ? studentAskEmail.trim()
        : `${studentAskName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'student'}@unikhoj.student`;

      // 1. Insert into Supabase public.student_connect_requests first (triggers /api/notify Resend email asynchronously)
      const supaConnect = await studentConnectService.submitConnectRequest({
        student_name: studentAskName.trim(),
        whatsapp_number: studentAskPhone.trim(),
        email: safeEmail,
        current_education: studentAskStream,
        mentor_name: targetMentorName,
        mentor_university: targetMentorUniversity,
        question_or_message: studentQuestionText.trim()
      });

      // 2. Also sync with local CRM state (non-blocking)
      const result = await submitLeadInquiry({
        studentName: studentAskName.trim(),
        email: safeEmail,
        phone: studentAskPhone.trim(),
        inquiryCategory: 'Student Guidance',
        interestedUniversity: university.name,
        interestedUniversityId: university.id,
        course: selectedMentorForQuestion?.course || 'General Campus & Senior Guidance',
        academicDetails: {
          currentQualification: studentAskStream,
          stream: studentAskStream
        },
        message: `[CWS Mentor Connect: ${targetMentorName} (${university.name})] ${studentQuestionText.trim()}`,
        sourcePage: `University Profile CWS Connect (${university.name})`,
        consentStatus: true
      }).catch(() => ({ leadId: '' }));
      setMentorRequestLeadId(result.leadId || supaConnect.data?.id || `LEAD-CWS-${Math.floor(1000 + Math.random() * 9000)}`);
      setQuestionSentSuccess(true);
    } catch {
      setMentorRequestLeadId(`LEAD-CWS-${Math.floor(1000 + Math.random() * 9000)}`);
      setQuestionSentSuccess(true);
    } finally {
      setIsSendingMentorRequest(false);
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    touchStartXRef.current = e.touches[0].clientX;
    touchStartYRef.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null || touchStartYRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const endY = e.changedTouches[0]?.clientY ?? touchStartYRef.current;
    const deltaX = endX - touchStartXRef.current;
    const deltaY = Math.abs(endY - touchStartYRef.current);
    // Swipe right from left edge (<= 48px) triggers Back
    if (touchStartXRef.current <= 48 && deltaX > 75 && deltaY < 60 && !selectedMentorForQuestion) {
      onClose();
    }
    touchStartXRef.current = null;
    touchStartYRef.current = null;
  };

  const universityJsonLd = useMemo(
    () =>
      generateUniversityJsonLd(
        university,
        typeof window !== 'undefined' ? window.location.origin : 'https://unikhoj.com'
      ),
    [university]
  );

  const universityFaqItems = useMemo(() => generateUniversityFaqItems(university), [university]);
  const universityFaqJsonLd = useMemo(() => generateUniversityFaqJsonLd(university), [university]);

  return (
    <div 
      data-testid="university-fullscreen-view"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="fixed inset-0 z-[60] bg-slate-50 overflow-y-auto overflow-x-hidden w-full max-w-full overscroll-x-none flex flex-col animate-in slide-in-from-bottom-4 duration-300"
      role="dialog"
      aria-modal="true"
      aria-label={`${university.name} Full Profile`}
    >
      {/* Structured Data (JSON-LD Schema: CollegeOrUniversity / EducationalOccupationalProgram / Review) */}
      <script
        data-testid="university-jsonld-schema"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(universityJsonLd) }}
      />
      {/* Structured Data (JSON-LD Schema: FAQPage for Nepali Student Queries) */}
      <script
        data-testid="university-faq-jsonld-schema"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(universityFaqJsonLd) }}
      />

      {/* Floating Share Toast */}
      {shareToast && (
        <div
          data-testid="uni-detail-share-toast"
          role="status"
          className="fixed top-14 left-1/2 -translate-x-1/2 z-[75] px-4 py-2 rounded-full bg-slate-900/95 text-white text-xs font-bold shadow-xl border border-white/15 flex items-center gap-2 animate-fadeIn whitespace-nowrap"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{shareToast}</span>
        </div>
      )}

      {/* STICKY TOP NAVIGATION BAR */}
      <div className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 px-3 sm:px-6 py-2.5 flex items-center justify-between gap-2 shadow-2xs w-full max-w-full overflow-hidden">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            data-testid="uni-detail-back-btn"
            onClick={onClose}
            className="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 active:scale-95"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <div className="min-w-0 hidden xs:block">
            <div className="flex items-center gap-1.5">
              <span className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                {university.name}
              </span>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                Verified
              </span>
            </div>
            <p className="text-[10px] text-slate-500 truncate">
              {university.city}, {university.state} • Est. {university.established}
            </p>
          </div>
        </div>

        {/* Right Top Actions: Share, Shortlist, Official Site */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="uni-detail-share-btn"
            onClick={handleShareUniversity}
            className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
            title="Share University Profile"
            aria-label="Share University Profile"
          >
            <Share2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            data-testid="uni-detail-shortlist-btn"
            onClick={() => toggleSaveUniversity(university.id)}
            className={`px-3 py-1.5 rounded-full text-xs font-bold border flex items-center gap-1.5 transition-all cursor-pointer ${
              isSaved
                ? 'bg-rose-50 text-rose-600 border-rose-200'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${isSaved ? 'fill-rose-500 text-rose-500' : ''}`} />
            <span>{isSaved ? 'Shortlisted' : 'Shortlist'}</span>
          </button>

          <a
            href={university.officialWebsite}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
          >
            <span>Website</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {/* MAIN SCROLLABLE FULL-SCREEN CONTENT */}
      <div className="flex-1 pb-24 w-full max-w-full min-w-0 overflow-x-hidden">
        {/* 1. SLEEK HERO HEADER & COMPACT 2x2 KEY METRICS BENTO GRID */}
        <div className="bg-white border-b border-slate-200 shadow-2xs">
          <div className="max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 pb-4 space-y-3.5">
            {/* Sleek Dark Navy/Slate Hero Header Card */}
            <div className="bg-slate-900 text-white rounded-2xl p-5 shadow-sm border border-slate-800">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                  <UniversityLogo university={university} size="md" className="border border-slate-700 shadow-md shrink-0" />
                  <div className="space-y-1.5 min-w-0">
                    {/* Subtle Compact Accreditation Pill Badges */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {isIndia ? (
                        <>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400/95 text-slate-950 flex items-center gap-1">
                            <Award className="w-3 h-3" />
                            <span>NAAC {university.naacGrade}</span>
                          </span>
                          {university.nirfRanking && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-200 border border-slate-700">
                              {typeof university.nirfRanking === 'number' || /^\d+$/.test(String(university.nirfRanking))
                                ? `NIRF Ranking #${university.nirfRanking}`
                                : String(university.nirfRanking)}
                            </span>
                          )}
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                            <ShieldCheck className="w-3 h-3" />
                            <span>UGC &amp; Nepal Equivalency Approved</span>
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400/95 text-slate-950 flex items-center gap-1">
                            <CountryFlag country={countryMeta.code} size="xs" />
                            <span>{countryMeta.fullName}</span>
                          </span>
                          {intlRankBadge && (
                            <span
                              data-testid="uni-detail-qs-badge"
                              className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-200 border border-slate-700 flex items-center gap-1"
                            >
                              <Award className="w-3 h-3 text-amber-300" />
                              <span>{intlRankBadge} World Ranking</span>
                            </span>
                          )}
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                            <ShieldCheck className="w-3 h-3" />
                            <span>Globally Recognized University</span>
                          </span>
                        </>
                      )}
                    </div>

                    <h1
                      data-testid="uni-detail-title"
                      className="text-lg sm:text-xl font-bold tracking-tight text-white leading-snug"
                    >
                      {university.name}
                    </h1>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300">
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                        <span>
                          {university.city}, {university.state}, {isIndia ? 'India' : countryMeta.name}
                        </span>
                      </span>
                      <span>•</span>
                      <span>{university.type}</span>
                      <span>•</span>
                      <span>{university.campusSize === 'Global Campus' ? `Est. ${university.established}` : `${university.campusSize} Campus`}</span>
                    </div>
                  </div>
                </div>

                {/* Compact Intake Status Pill */}
                <div
                  data-testid="uni-detail-intake-badge"
                  className="bg-slate-800/90 border border-slate-700 rounded-xl px-3.5 py-2 shrink-0 self-start sm:self-center"
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-300">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>{isIndia ? '2027-2028 Intake Open' : (university.intakeMonths || countryMeta.intakeText)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* 2. COMPACT 2x2 KEY METRICS BENTO GRID (VIBRANT COLOR-THEMED CARDS & HIGHLIGHTED SUB-BADGES) */}
            <div
              data-testid="uni-detail-highlights-bar"
              className="grid grid-cols-2 gap-3 my-3"
            >
              {/* Card 1: Expected Annual Fee (Emerald / Green Financial Theme) */}
              <div
                data-testid="uni-stat-card-fee"
                className="p-3.5 rounded-xl bg-gradient-to-br from-emerald-50/90 to-teal-50/50 border border-emerald-200 shadow-xs"
              >
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 block">
                  {isIndia ? 'EXPECTED ANNUAL FEE' : 'YEARLY TUITION FEE (USD)'}
                </span>
                <div className="text-base sm:text-lg font-extrabold text-emerald-950 mt-0.5 leading-tight">
                  {isIndia ? feeSummary.expectedAnnualTuitionText : intlFeeDisplay}
                </div>
                <div className="flex flex-wrap items-center">
                  {isIndia ? (
                    <>
                      <span className="inline-block px-2 py-0.5 mt-1.5 mr-1.5 rounded-md bg-blue-100/90 text-blue-800 text-[11px] font-semibold border border-blue-200">
                        Hostel {feeSummary.expectedHostelAnnualText}
                      </span>
                      <span className="inline-block px-2 py-0.5 mt-1.5 rounded-md bg-amber-100/90 text-amber-900 text-[11px] font-semibold border border-amber-200">
                        Avg 4-Yr Pkg: {feeSummary.fourYearTotalPackageLakhText}
                      </span>
                    </>
                  ) : (
                    <span className="inline-block px-2 py-0.5 mt-1.5 rounded-md bg-emerald-100/90 text-emerald-800 text-[11px] font-semibold border border-emerald-200">
                      Estimated Tuition in USD / Year
                    </span>
                  )}
                </div>
              </div>

              {/* Card 2: Domestic Top Package (India) or Global Ranking (International) */}
              <div
                data-testid="uni-stat-card-package"
                className="p-3.5 rounded-xl bg-gradient-to-br from-indigo-50/90 to-violet-50/50 border border-indigo-200 shadow-xs"
              >
                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 block">
                  {isIndia ? 'DOMESTIC TOP PACKAGE' : 'QS WORLD RANKING'}
                </span>
                <div className="text-base sm:text-lg font-extrabold text-indigo-950 mt-0.5 leading-tight">
                  {isIndia
                    ? `₹${university.placementStats.highestDomesticPackageLPA || university.placementStats.highestPackageLPA} LPA`
                    : (intlRankBadge || 'Globally Ranked')}
                </div>
                <div>
                  <span className="inline-block px-2 py-0.5 mt-1.5 rounded-md bg-indigo-100/90 text-indigo-800 text-[11px] font-semibold border border-indigo-200">
                    {isIndia
                      ? `Avg Package ₹${university.placementStats.averagePackageLPA} LPA (${university.placementStats.placementRatePercent}% Placement)`
                      : `${countryMeta.name} • Est. ${university.established}`}
                  </span>
                </div>
              </div>

              {/* Card 3: Scholarship Waiver (Amber / Orange Gold Merit Theme) */}
              <div
                data-testid="uni-stat-card-scholarship"
                className="p-3.5 rounded-xl bg-gradient-to-br from-amber-50/90 to-orange-50/50 border border-amber-200 shadow-xs"
              >
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 block">
                  SCHOLARSHIP WAIVER
                </span>
                <div
                  data-testid="uni-bento-scholarship-text"
                  className="text-sm sm:text-base font-extrabold text-amber-950 mt-0.5 leading-snug"
                >
                  {isIndia ? topScholarshipWaiver : (university.scholarshipsAvailable?.[0] || 'Merit Scholarships Available')}
                </div>
                <div>
                  <span className="inline-block px-2 py-0.5 mt-1.5 rounded-md bg-orange-100/80 text-orange-800 text-[11px] font-semibold border border-orange-200">
                    {isIndia
                      ? `${university.shortName || university.name} International Merit & SAARC Quota`
                      : `${university.scholarshipsAvailable?.length || 1}+ International Aid Options`}
                  </span>
                </div>
              </div>

              {/* Card 4: Community / Intake */}
              <div
                data-testid="uni-stat-card-community"
                className="p-3.5 rounded-xl bg-gradient-to-br from-sky-50/90 to-blue-50/50 border border-sky-200 shadow-xs"
              >
                <span className="text-[10px] font-bold uppercase tracking-wider text-sky-700 block">
                  {isIndia ? 'NEPALI COMMUNITY' : 'MAIN INTAKES'}
                </span>
                <div
                  data-testid="uni-bento-community-text"
                  className="text-base sm:text-lg font-extrabold text-sky-950 mt-0.5 leading-tight"
                >
                  {isIndia
                    ? `🇳🇵 ${university.nepalSupport.nepaliStudentCount}+ Students`
                    : (university.intakeMonths || countryMeta.intakeText)}
                </div>
                <div>
                  <span className="inline-block px-2 py-0.5 mt-1.5 rounded-md bg-sky-100/90 text-sky-800 text-[11px] font-semibold border border-sky-200">
                    {isIndia
                      ? university.nepalSupport.nepaliAssociation
                      : `${university.nepalSupport.nepaliStudentCount}+ International Peers`}
                  </span>
                </div>
              </div>
            </div>

            {/* Compact Tuition Fee Accuracy Disclaimer Banner */}
            <div
              data-testid="uni-tuition-disclaimer-top"
              className="px-3 py-2 rounded-xl bg-amber-50/90 border border-amber-200/80 text-[11px] sm:text-xs text-amber-950 leading-snug"
            >
              <span>⚠️ {isIndia ? NEPALI_FEE_DISCLAIMER_TEXT : 'Note: Displayed tuition figures are estimated annual international fees in USD before scholarships and may vary by program and intake.'} For confirmed {isIndia ? 'seat letters' : 'fee quotes'}, click </span>
              <button
                type="button"
                onClick={() => handleApplyClick()}
                className="font-extrabold text-orange-700 underline hover:text-orange-800 cursor-pointer"
              >
                Apply Now
              </button>
              <span> or contact the </span>
              <strong className="font-extrabold text-slate-900">UniKhoj Team</strong>.
            </div>
          </div>
        </div>

        {/* SECTION FILTER PILLS (STATIC & ANCHORED BELOW HIGHLIGHT CARDS — NO STICKY/FLOATING OVERLAP) */}
        <div
          data-testid="uni-detail-section-tabs"
          className="bg-white border-b border-slate-200 relative static w-full max-w-full overflow-hidden"
        >
          <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 flex flex-wrap items-center gap-1.5 py-2.5 w-full max-w-full">
            {[
              { id: 'all', label: 'Full Overview' },
              { id: 'courses', label: `Courses & Fees (${university.courses.length})` },
              { id: 'seniors', label: `Nepali Seniors (${matchedMentors.length})` },
              { id: 'scholarships', label: 'Scholarships & Eligibility' },
              { id: 'campus', label: isIndia ? 'Hostel, Mess & Placements' : 'Tuition, Intakes & Careers' }
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                data-testid={`uni-tab-btn-${tab.id}`}
                onClick={() => setActiveSectionTab(tab.id as any)}
                className={`px-3 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  activeSectionTab === tab.id
                    ? 'bg-[#0B2545] text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* 3. STRUCTURED CONTENT SECTIONS */}
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 w-full max-w-full min-w-0 overflow-x-hidden">
          {/* University Overview Card */}
          {activeSectionTab === 'all' && (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-2">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <Building2 className="w-5 h-5 text-blue-600" />
                <span>About {university.name}</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {university.overview}
              </p>
            </div>
          )}

          {/* SECTION A: POPULAR COURSES & FEE BREAKDOWN */}
          {(activeSectionTab === 'all' || activeSectionTab === 'courses') && (
            <div 
              data-testid="uni-section-courses"
              className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-2xs space-y-4 min-w-0 w-full max-w-full overflow-hidden"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3 min-w-0">
                <div className="min-w-0">
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                    <GraduationCap className="w-5 h-5 text-orange-500 shrink-0" />
                    <span>Popular Courses &amp; Complete Fee Breakdown</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {isIndia
                      ? 'Expected annual tuition fees, hostel & mess charges, duration, and NEB +2 eligibility.'
                      : 'Estimated annual international tuition fees in USD, intake windows, and entry requirements.'}
                  </p>
                </div>

                {/* Interactive NEB +2 Eligibility Checker */}
                <div className="flex flex-wrap items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 max-w-full">
                  <span className="text-[11px] font-bold text-slate-700">Your NEB +2 %:</span>
                  <input
                    type="number"
                    min="40"
                    max="99"
                    value={nebPercentInput}
                    onChange={(e) => setNebPercentInput(Number(e.target.value) || 60)}
                    className="w-14 px-2 py-0.5 rounded-lg border border-slate-300 text-xs font-bold text-center bg-white"
                  />
                  <select
                    value={nebStreamInput}
                    onChange={(e) => setNebStreamInput(e.target.value)}
                    className="text-xs font-semibold bg-transparent text-slate-700 focus:outline-hidden"
                  >
                    <option value="NEB +2 Science">+2 Science</option>
                    <option value="NEB +2 Management">+2 Mgmt</option>
                    <option value="Bachelor">Bachelor</option>
                  </select>
                </div>
              </div>

              {/* Compact Tuition Fee Accuracy Disclaimer Banner (Above Courses List) */}
              <div
                data-testid="uni-tuition-disclaimer-courses"
                className="px-3 py-2 rounded-xl bg-amber-50/90 border border-amber-200/80 text-[11px] sm:text-xs text-amber-950 leading-snug"
              >
                <span>⚠️ {isIndia ? NEPALI_FEE_DISCLAIMER_TEXT : 'Note: Displayed tuition figures are estimated annual international fees in USD before scholarships and may vary by program and intake.'} For confirmed {isIndia ? 'seat letters' : 'fee quotes'}, click </span>
                <button
                  type="button"
                  onClick={() => handleApplyClick()}
                  className="font-extrabold text-orange-700 underline hover:text-orange-800 cursor-pointer"
                >
                  Apply Now
                </button>
                <span> or contact the </span>
                <strong className="font-extrabold text-slate-900">UniKhoj Team</strong>.
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 min-w-0">
                {university.courses.map(course => {
                  const elig = checkCourseEligibility(course, nebPercentInput, nebStreamInput);
                  const durationYears = parseInt(course.duration, 10) || 4;
                  const courseTotalPkgLakhs = (((course.annualTuitionINR + university.hostelFeesAnnualINR.nonAc) * durationYears) / 100000).toFixed(2);
                  return (
                    <div
                      key={course.id}
                      data-testid="uni-course-card"
                      className="p-4 rounded-xl border border-slate-200 bg-white shadow-2xs hover:border-blue-300 transition-all flex flex-col justify-between gap-2.5 min-w-0"
                    >
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-blue-50 text-blue-900 border border-blue-200/70 shrink-0">
                            {course.degree} • {course.duration}
                          </span>
                          <span
                            data-testid="uni-course-scholarship-badge"
                            className="bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-1 rounded-md text-xs font-medium whitespace-normal leading-snug"
                          >
                            Scholarship: {course.scholarshipUpTo}
                          </span>
                        </div>

                        <h3 className="font-bold text-slate-900 text-sm leading-snug">
                          {course.name}
                        </h3>

                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="p-2 rounded-lg bg-slate-50 border border-slate-200/80">
                            <span className="text-[10px] text-slate-500 font-bold uppercase block">
                              {isIndia ? 'EXPECTED ANNUAL FEE' : 'ANNUAL TUITION (USD)'}
                            </span>
                            <span className="font-bold text-slate-900 text-xs sm:text-sm">
                              {isIndia
                                ? `~${formatCurrency(course.annualTuitionINR, currency)} / yr`
                                : `${formatUsdAmount(course.annualTuitionUSD || university.yearlyFeeMin)} / yr`}
                            </span>
                          </div>
                          <div className="p-2 rounded-lg bg-slate-50 border border-slate-200/80">
                            <span className="text-[10px] text-slate-500 font-semibold block">
                              {isIndia ? 'Avg. Hostel & Mess' : 'Intake Window'}
                            </span>
                            <span className="font-bold text-slate-800 text-xs sm:text-sm">
                              {isIndia
                                ? feeSummary.expectedHostelAnnualText
                                : (university.intakeMonths || countryMeta.intakeText)}
                            </span>
                          </div>
                        </div>

                        {isIndia && (
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className="text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded font-semibold">
                              Hostel: {feeSummary.expectedHostelAnnualText}
                            </span>
                            <span className="text-slate-400">•</span>
                            <span className="text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded font-semibold">
                              Avg. {course.duration} Package (with Hostel): ~₹{Number(courseTotalPkgLakhs)} Lakh
                            </span>
                          </div>
                        )}

                        <p className="text-[11px] text-slate-600 leading-snug">
                          <strong>Eligibility:</strong> {course.eligibility}
                          {isIndia ? ` (Min ${course.minPercentageNEB}% in NEB)` : ''}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                        <span className={`text-[11px] font-bold flex items-center gap-1 ${
                          elig.isEligible ? 'text-emerald-700' : 'text-amber-700'
                        }`}>
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>{elig.isEligible ? `Eligible with ${nebPercentInput}%` : `Needs ${course.minPercentageNEB}%`}</span>
                        </span>

                        <button
                          type="button"
                          onClick={() => handleApplyClick(course)}
                          className="px-3 py-1.5 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
                        >
                          Apply for {course.degree} →
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* SECTION B: AUTOMATIC UNIVERSITY-TO-STUDENT MENTOR (CWS) LINKING */}
          {(activeSectionTab === 'all' || activeSectionTab === 'seniors') && (
            <div 
              ref={seniorsSectionRef}
              data-testid="uni-section-cws-mentors"
              className="bg-white rounded-3xl border border-purple-200/90 p-4 sm:p-6 shadow-2xs space-y-4 min-w-0 w-full max-w-full overflow-hidden"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-purple-100 pb-3 min-w-0">
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-purple-100 text-purple-800 mb-1 max-w-full">
                    <Users className="w-3 h-3 shrink-0" />
                    <span className="truncate">CONNECT WITH STUDENTS (CWS) • VERIFIED PEER NETWORK</span>
                  </div>
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                    Talk to Verified Nepali Seniors at {university.name}
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Get honest, first-hand answers from Nepali students currently studying at {university.shortName || university.name} about hostel food, faculty, and campus safety.
                  </p>
                </div>

                <div className="px-3 py-1.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-1.5 shrink-0 self-start sm:self-center">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>
                    {displayMentors.length > 0
                      ? `${displayMentors.length} Active Senior Mentor${displayMentors.length > 1 ? 's' : ''}`
                      : 'Peer Network Request Open'}
                  </span>
                </div>
              </div>

              {displayMentors.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 min-w-0">
                  {displayMentors.map((mentor) => (
                    <div
                      key={mentor.id}
                      data-testid={`uni-cws-mentor-card-${mentor.id}`}
                      className="p-4 rounded-2xl border border-slate-200 hover:border-blue-300 bg-slate-50/40 hover:bg-white transition-all flex flex-col justify-between gap-3 shadow-2xs min-w-0 overflow-hidden"
                    >
                      <div className="space-y-2.5 min-w-0">
                        <div className="flex items-start gap-3.5 min-w-0">
                          <div className="relative shrink-0">
                            <img
                              src={
                                mentor.avatarUrl?.trim() ||
                                'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80'
                              }
                              alt={mentor.name}
                              className="w-14 h-14 rounded-2xl object-cover ring-2 ring-blue-100"
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80';
                              }}
                            />
                            <span
                              className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-500 ring-2 ring-white"
                              title="Online & Verified Senior"
                            />
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-1.5 flex-wrap">
                              <h3 className="font-bold text-slate-900 text-sm sm:text-base truncate">
                                {mentor.name}
                              </h3>
                              <span
                                data-testid={`uni-mentor-country-badge-${mentor.id}`}
                                className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-orange-50 text-orange-700 border border-orange-200/70"
                              >
                                {formatMentorCountryOnly(mentor.fromCityNepal)}
                              </span>
                            </div>
                            <div className="text-xs font-semibold text-slate-600">
                              {mentor.course} • {mentor.yearOfStudy}
                            </div>
                            <div className="flex flex-wrap items-center gap-1 pt-0.5">
                              {mentor.languages.map(lang => (
                                <span key={lang} className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 text-[9px] font-semibold">
                                  {lang}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div>
                          <div className="inline-flex items-center gap-1.5 bg-blue-50 text-blue-900 border border-blue-200/80 px-3 py-1 rounded-lg text-xs font-extrabold tracking-tight my-1.5 shadow-2xs max-w-full">
                            <Building2 className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                            <span className="truncate">{mentor.currentUniversity}</span>
                          </div>
                        </div>

                        <p className="text-xs text-slate-600 italic bg-white p-3 rounded-xl border border-slate-200/80 leading-relaxed">
                          &ldquo;{mentor.about}&rdquo;
                        </p>
                      </div>

                      <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[11px] font-bold text-emerald-700">
                          ✓ Verified Campus Senior
                        </span>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            data-testid={`ask-senior-btn-${mentor.id}`}
                            onClick={() => handleOpenMentorQuestion(mentor)}
                            className="px-4 py-2 rounded-xl font-semibold text-xs text-white bg-[#1d4ed8] hover:bg-blue-800 shadow-xs active:scale-95 transition-all cursor-pointer"
                          >
                            💬 Connect
                          </button>

                          <a
                            href={`https://wa.me/9779805007407?text=${encodeURIComponent(
                              `Namaste ${mentor.name} (${university.shortName || university.name}), I am a student from Nepal exploring ${university.name} on UniKhoj and would love your 1-on-1 senior guidance.`
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1 transition-colors shrink-0"
                          >
                            <span>WhatsApp</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div
                  data-testid="uni-cws-fallback-card"
                  className="p-4 sm:p-5 rounded-2xl border border-purple-200 bg-purple-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-purple-900">
                      <span>🇳🇵 {university.nepalSupport.nepaliStudentCount}+ Nepali Students at {university.name}</span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Want to ask about faculty, hostel food, or campus safety at <strong>{university.name}</strong>? Submit a direct connect request and our team will link you with a verified Nepali senior studying at this university.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      data-testid="request-generic-senior-btn"
                      onClick={handleOpenGenericSeniorRequest}
                      className="px-4 py-2.5 rounded-xl font-bold text-xs text-white bg-purple-600 hover:bg-purple-700 shadow-xs active:scale-95 transition-all cursor-pointer whitespace-nowrap"
                    >
                      💬 Connect with Nepali Student
                    </button>
                    <a
                      href={`https://wa.me/9779805007407?text=${encodeURIComponent(
                        `Namaste UniKhoj Team, I want to connect with a Nepali senior studying at ${university.name} to ask about faculty, hostel food, and campus life.`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="py-2.5 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1 transition-colors shrink-0"
                    >
                      <span>WhatsApp</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SECTION C: SCHOLARSHIPS & ELIGIBILITY */}
          {(activeSectionTab === 'all' || activeSectionTab === 'scholarships') && (
            <div 
              data-testid="uni-section-scholarships"
              className="bg-white rounded-3xl border border-slate-200/80 p-4 sm:p-6 shadow-2xs space-y-4 min-w-0 w-full max-w-full overflow-hidden"
            >
              {isIndia ? (
                <>
                  <div>
                    <h2 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-amber-500" />
                      <span>Nepali Student Scholarships &amp; Eligibility Criteria</span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Verified SAARC merit fee waivers, Embassy COMPEX/ICCR seats, and NEB (+2) GPA conversion slabs.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-1.5">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800 bg-amber-100 px-2 py-0.5 rounded">
                        Slab 1 • NEB A+ (3.61 - 4.00 GPA)
                      </span>
                      <div className="text-sm font-black text-slate-900">
                        50% to 100% Tuition Waiver
                      </div>
                      <p className="text-xs text-slate-600">
                        Students with 90%+ equivalent in NEB +2 qualify for top-tier SAARC merit scholarships and COMPEX scheme seats.
                      </p>
                    </div>

                    <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-1.5">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-blue-800 bg-blue-100 px-2 py-0.5 rounded">
                        Slab 2 • NEB A / B+ (2.81 - 3.60 GPA)
                      </span>
                      <div className="text-sm font-black text-slate-900">
                        25% to 50% SAARC Merit Waiver
                      </div>
                      <p className="text-xs text-slate-600">
                        Direct tuition concession applied on annual academic fees for Nepali citizens with 70%–89% in Class 12.
                      </p>
                    </div>

                    <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">
                        1950 Treaty &amp; Equivalence
                      </span>
                      <div className="text-sm font-black text-slate-900">
                        No Student Visa Required
                      </div>
                      <p className="text-xs text-slate-600">
                        Admit directly with Nepali Citizenship or Passport. Full TU Curriculum Development Centre (CDC) equivalence support.
                      </p>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <h2 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-amber-500" />
                      <span>International Scholarships, Visa &amp; Requirements ({countryMeta.name})</span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Available merit grants, English proficiency requirements, and student visa guidance for {countryMeta.fullName}.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-1.5">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800 bg-amber-100 px-2 py-0.5 rounded">
                        Merit &amp; Need-Based Aid
                      </span>
                      <div className="text-sm font-black text-slate-900">
                        International Tuition Scholarships
                      </div>
                      <p className="text-xs text-slate-600">
                        Partial to full scholarships available for strong academic profiles applying early to {countryMeta.name} intakes ({university.intakeMonths || countryMeta.intakeText}).
                      </p>
                    </div>

                    <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-1.5">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-blue-800 bg-blue-100 px-2 py-0.5 rounded">
                        Language &amp; Academics
                      </span>
                      <div className="text-sm font-black text-slate-900">
                        IELTS / TOEFL / PTE Accepted
                      </div>
                      <p className="text-xs text-slate-600">
                        Standard entry requires NEB +2 / Bachelor transcripts, Statement of Purpose, letters of recommendation, and proof of English proficiency.
                      </p>
                    </div>

                    <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">
                        Student Visa &amp; NOC
                      </span>
                      <div className="text-sm font-black text-slate-900">
                        Full Application &amp; Visa Counseling
                      </div>
                      <p className="text-xs text-slate-600">
                        UniKhoj assists Nepali applicants with offer letters, Nepal MoE No Objection Certificate (NOC), financial documentation, and {countryMeta.name} visa filing.
                      </p>
                    </div>
                  </div>
                </>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                {university.scholarshipsAvailable.map((sch, idx) => (
                  <span
                    key={idx}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-bold text-slate-800 flex items-center gap-1.5"
                  >
                    <Award className="w-3.5 h-3.5 text-orange-500" />
                    <span>{sch}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* SECTION D: CAMPUS LIFE, HOSTEL, MESS & PLACEMENTS */}
          {(activeSectionTab === 'all' || activeSectionTab === 'campus') && (
            <div 
              data-testid="uni-section-campus"
              className="grid grid-cols-1 lg:grid-cols-2 gap-6 min-w-0 w-full max-w-full"
            >
              {isIndia ? (
                /* Hostel, Mess & Border Connectivity Card (India) */
                <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-2xs space-y-4 min-w-0 overflow-hidden">
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                    <Home className="w-5 h-5 text-orange-500" />
                    <span>Hostel, Mess &amp; Nepal Connectivity</span>
                  </h2>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[11px] font-bold text-slate-500 block">Non-AC Hostel (Annual)</span>
                      <span className="text-base sm:text-lg font-black text-slate-900 font-display">
                        {formatCurrency(university.hostelFeesAnnualINR.nonAc, currency)}
                      </span>
                      <span className="text-[10px] text-slate-500 block mt-0.5">Includes 4-time daily mess</span>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[11px] font-bold text-slate-500 block">AC Hostel (Annual)</span>
                      <span className="text-base sm:text-lg font-black text-blue-700 font-display">
                        {formatCurrency(university.hostelFeesAnnualINR.ac, currency)}
                      </span>
                      <span className="text-[10px] text-slate-500 block mt-0.5">24/7 power backup &amp; Wi-Fi</span>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-orange-50/60 border border-orange-200/80 space-y-1.5">
                    <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Utensils className="w-4 h-4 text-orange-600" />
                      <span>Nepali-Friendly Mess &amp; Dining</span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {university.messDetails}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-blue-50/50 border border-blue-200/80 space-y-1">
                    <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Train className="w-4 h-4 text-blue-600" />
                      <span>Travel from Nepal Border &amp; Airports</span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {university.nepalSupport.borderPickupAvailable
                        ? 'Direct international student reception desk & seasonal pickup coordination from Raxaul/Gorakhpur/New Delhi transit hubs.'
                        : 'International Student Cell assists Nepali students with direct airport/railway pickup upon arrival in ' + university.city + '.'}
                    </p>
                  </div>
                </div>
              ) : (
                /* Global Campus Overview & Intakes Card (International) */
                <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-2xs space-y-4 min-w-0 overflow-hidden">
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                    <Home className="w-5 h-5 text-orange-500" />
                    <span>Tuition, Housing &amp; Intakes ({countryMeta.name})</span>
                  </h2>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[11px] font-bold text-slate-500 block">Estimated Yearly Tuition</span>
                      <span className="text-sm sm:text-base font-black text-slate-900 font-display">
                        {intlFeeDisplay}
                      </span>
                      <span className="text-[10px] text-slate-500 block mt-0.5">USD estimate before scholarships</span>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[11px] font-bold text-slate-500 block">Main Intakes</span>
                      <span className="text-sm sm:text-base font-black text-blue-700 font-display">
                        {university.intakeMonths || countryMeta.intakeText}
                      </span>
                      <span className="text-[10px] text-slate-500 block mt-0.5">{countryMeta.highlightTag}</span>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-orange-50/60 border border-orange-200/80 space-y-1.5">
                    <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Utensils className="w-4 h-4 text-orange-600" />
                      <span>Campus Accommodation &amp; Student Life</span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {university.messDetails || `University residences, dining halls, and international student support services available in ${university.city}, ${countryMeta.fullName}.`}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-blue-50/50 border border-blue-200/80 space-y-1">
                    <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-blue-600" />
                      <span>International Student Support</span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      UniKhoj guides Nepali students with shortlisting, application submission, scholarship documentation, and pre-departure orientation for {university.city}, {countryMeta.fullName}.
                    </p>
                  </div>
                </div>
              )}

              {/* Placements & Top Recruiters + Campus Facilities Card */}
              <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-2xs space-y-4 min-w-0">
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <Briefcase className="w-5 h-5 text-blue-600" />
                  <span>{isIndia ? 'Placements & Campus Facilities' : 'Global Careers & Campus Facilities'}</span>
                </h2>

                {isIndia ? (
                  /* Sleek 3-Column Placement KPI Mini-Cards (India) */
                  <div className="grid grid-cols-3 gap-2.5 text-center">
                    <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                      <span className="text-[10px] text-slate-500 font-semibold block">Avg. Package</span>
                      <span className="text-sm sm:text-base font-bold text-slate-900 mt-0.5 block">
                        ₹{university.placementStats.averagePackageLPA} LPA
                      </span>
                    </div>
                    <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                      <span className="text-[10px] text-blue-800 font-semibold block">Domestic Top Package</span>
                      <span className="text-sm sm:text-base font-bold text-blue-700 mt-0.5 block">
                        ₹{university.placementStats.highestDomesticPackageLPA || university.placementStats.highestPackageLPA} LPA
                      </span>
                    </div>
                    <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                      <span className="text-[10px] text-emerald-800 font-semibold block">Placement Rate</span>
                      <span className="text-sm sm:text-base font-bold text-emerald-700 mt-0.5 block">
                        {university.placementStats.placementRatePercent}%
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2.5 text-center">
                    <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                      <span className="text-[10px] text-slate-500 font-semibold block">World Ranking</span>
                      <span className="text-sm sm:text-base font-bold text-slate-900 mt-0.5 block">
                        {intlRankBadge || 'Global'}
                      </span>
                    </div>
                    <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                      <span className="text-[10px] text-blue-800 font-semibold block">Destination</span>
                      <span className="text-sm sm:text-base font-bold text-blue-700 mt-0.5 block">
                        {countryMeta.name}
                      </span>
                    </div>
                    <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                      <span className="text-[10px] text-emerald-800 font-semibold block">Employability</span>
                      <span className="text-sm sm:text-base font-bold text-emerald-700 mt-0.5 block">
                        {university.placementStats.placementRatePercent || 92}%
                      </span>
                    </div>
                  </div>
                )}

                {/* Top Recruiting Companies with Official Logos */}
                <div>
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-2">
                    {isIndia ? 'Top Recruiting Companies' : 'Notable Global Employers & Partners'}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {university.placementStats.topRecruiters.map((rec, i) => (
                      <RecruiterLogoChip key={i} company={rec} />
                    ))}
                  </div>
                </div>

                {/* Verified Campus Infrastructure (Zero Text Clipping) */}
                <div>
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-2">
                    Verified Campus Infrastructure
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {university.facilities.map((fac, idx) => (
                      <div
                        key={idx}
                        data-testid="uni-facility-item"
                        className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-start gap-2"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span className="whitespace-normal leading-relaxed text-xs text-slate-700 break-words">
                          {fac}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* HIGH-INTENT ADMISSION FAQ SECTION */}
          <section
            data-testid="uni-detail-faq-section"
            aria-label={`Frequently Asked Questions about ${university.name} for Nepali Students`}
            className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-3 mt-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                  {isIndia ? 'Verified Nepali Student Admission Guide' : `${countryMeta.fullName} International Admission Guide`}
                </span>
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 mt-1">
                  {isIndia
                    ? `Frequently Asked Questions — ${university.name} (SAARC Fees, NOC & Eligibility)`
                    : `Frequently Asked Questions — ${university.name} (Tuition, Intakes & Visa)`}
                </h2>
              </div>
            </div>
            <div className="space-y-2.5">
              {(isIndia
                ? universityFaqItems
                : [
                    {
                      question: `What is the estimated yearly tuition fee at ${university.name}?`,
                      answer: `Estimated international yearly tuition at ${university.name} is ${intlFeeDisplay} before scholarships. Exact tuition varies by degree and program; apply via UniKhoj for a personalized fee quote.`
                    },
                    {
                      question: `What is the ranking of ${university.name}?`,
                      answer: `${university.name} holds ${intlRankBadge || 'global recognition'} and is a verified destination listed in UniKhoj's ${countryMeta.fullName} catalog.`
                    },
                    {
                      question: `When are the main admission intakes for ${university.name}?`,
                      answer: `Main intakes are ${university.intakeMonths || countryMeta.intakeText}. We recommend starting your application 4 to 6 months ahead to complete English tests, scholarships, NOC, and visa processing.`
                    },
                    {
                      question: `How can Nepali students apply to ${university.name}?`,
                      answer: `Click "Apply Now" on this page to submit your profile to UniKhoj. Our counselors help prepare your documents, apply to ${university.name}, track offer letters, and guide your ${countryMeta.name} student visa process.`
                    }
                  ]
              ).map((faq, idx) => (
                <div
                  key={idx}
                  data-testid={`uni-faq-item-${idx}`}
                  className="p-3 rounded-xl bg-slate-50/80 border border-slate-200/70 space-y-1"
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
        </div>
      </div>

      {/* 4. STICKY BOTTOM ACTION BAR */}
      <div 
        data-testid="uni-detail-sticky-bottom-bar"
        className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-2.5 sm:px-6 py-2.5 shadow-[0_-8px_25px_rgb(0,0,0,0.08)] w-full max-w-full overflow-hidden"
      >
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-1.5 sm:gap-3 w-full max-w-full min-w-0">
          {/* Action 1: [ Compare + ] */}
          <button
            type="button"
            data-testid="uni-detail-compare-btn"
            onClick={toggleCompare}
            className={`px-2.5 sm:px-4 py-2 sm:py-2.5 rounded-2xl text-[11px] sm:text-xs font-bold border flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap transition-all cursor-pointer shrink-0 ${
              isCompared
                ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200'
            }`}
          >
            {isCompared ? <Check className="w-3.5 h-3.5" /> : <Layers className="w-3.5 h-3.5" />}
            <span>{isCompared ? 'Comparing' : 'Compare +'}</span>
          </button>

          {/* Action 2: [ Chat with Senior ] */}
          <button
            type="button"
            data-testid="uni-detail-chat-senior-btn"
            onClick={() => {
              if (matchedMentors.length > 0) {
                handleOpenMentorQuestion(matchedMentors[0]);
              } else {
                handleOpenGenericSeniorRequest();
              }
            }}
            className="px-2.5 sm:px-4 py-2 sm:py-2.5 rounded-2xl text-[11px] sm:text-xs font-bold bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap transition-all cursor-pointer shrink-0"
          >
            <Users className="w-3.5 h-3.5 text-purple-600 shrink-0" />
            <span>Chat with Senior</span>
          </button>

          {/* Action 3: [ Apply Now (Free Tracking) -> ] */}
          <button
            type="button"
            data-testid="uni-detail-apply-btn"
            onClick={() => handleApplyClick()}
            className="flex-1 min-w-0 sm:flex-initial sm:min-w-[240px] py-2 sm:py-2.5 px-2.5 sm:px-6 rounded-2xl text-[11px] sm:text-sm font-extrabold text-white bg-[#F97316] hover:bg-[#EA580C] shadow-md shadow-orange-500/20 flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap transition-all cursor-pointer active:scale-98"
          >
            <span className="sm:hidden truncate">Apply Now</span>
            <span className="hidden sm:inline">Apply Now (Free Tracking)</span>
            <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          </button>
        </div>
      </div>

      {/* 1-ON-1 SENIOR MENTOR QUESTION / GUIDANCE MODAL (Case A: Matched Mentor OR Case B: Fallback University Senior Request) */}
      {isCwsModalOpen && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs"
          onClick={closeCwsModal}
        >
          <div 
            data-testid="cws-mentor-inquiry-modal"
            className="w-full max-w-md max-h-[90vh] overflow-hidden rounded-2xl bg-white shadow-2xl relative animate-in fade-in zoom-in-95 duration-200 border border-slate-200 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Single Sleek Combined Header Card */}
            <div className="bg-gradient-to-r from-[#0B2545] to-[#1E3A8A] text-white px-4 py-2.5 relative shrink-0">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-white bg-orange-500 px-2 py-0.5 rounded-md">
                    VERIFIED CWS SENIOR CONNECT
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-white/15 text-emerald-300 border border-white/20 text-[10px] font-bold">
                    {selectedMentorForQuestion ? formatMentorCountryOnly(selectedMentorForQuestion.fromCityNepal) : '🇳🇵 Nepal'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={closeCwsModal}
                  className="p-1 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0 transition-colors"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-3 min-w-0">
                {selectedMentorForQuestion ? (
                  <img
                    src={
                      selectedMentorForQuestion.avatarUrl?.trim() ||
                      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80'
                    }
                    alt={selectedMentorForQuestion.name}
                    className="w-10 h-10 rounded-xl object-cover border border-white/30 shrink-0"
                  />
                ) : (
                  <UniversityLogo university={university} size="sm" className="border border-white/30" />
                )}
                <div className="min-w-0">
                  <h3
                    data-testid="cws-modal-title"
                    className="text-base sm:text-lg font-extrabold leading-tight text-white truncate"
                  >
                    {selectedMentorForQuestion
                      ? `Connect with ${selectedMentorForQuestion.name}`
                      : 'Connect with Nepali Student'}
                  </h3>
                  <p
                    data-testid="cws-modal-subtitle"
                    className="text-[11px] opacity-90 text-blue-100 font-medium truncate mt-0.5"
                  >
                    {selectedMentorForQuestion
                      ? `${selectedMentorForQuestion.currentUniversity || university.name} • ${selectedMentorForQuestion.course}`
                      : university.name}
                  </p>
                </div>
              </div>
            </div>

            <div className="px-4 py-3 overflow-y-auto flex-1">
              {questionSentSuccess ? (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-3">
                  <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                  <div className="space-y-1">
                    <h4 className="text-sm font-bold text-emerald-950">
                      {selectedMentorForQuestion
                        ? `Request Sent! Team UniKhoj will connect you with ${selectedMentorForQuestion.name} on WhatsApp shortly.`
                        : `Request Sent! Team UniKhoj will connect you with a verified Nepali senior at ${university.name} on WhatsApp shortly.`}
                    </h4>
                    <p className="text-xs text-emerald-800">
                      Reference: <strong className="font-mono">{mentorRequestLeadId}</strong>.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <a
                      href={`https://wa.me/9779805007407?text=${encodeURIComponent(
                        selectedMentorForQuestion
                          ? `Namaste ${selectedMentorForQuestion.name} (${university.shortName || university.name}), I am ${studentAskName || 'a student from Nepal'} (${studentAskStream}). ${studentQuestionText}`
                          : `Namaste UniKhoj Team, I am ${studentAskName || 'a student from Nepal'} (${studentAskStream}). ${studentQuestionText}`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Open WhatsApp Chat</span>
                    </a>
                    <button
                      type="button"
                      onClick={closeCwsModal}
                      className="py-2.5 px-4 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSendMentorQuestion} className="space-y-2">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5 truncate">Full Name *</label>
                      <input
                        type="text"
                        name="student_name"
                        required
                        value={studentAskName}
                        onChange={(e) => setStudentAskName(e.target.value)}
                        placeholder="Your full name"
                        className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs focus:border-purple-600 focus:outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5 truncate">WhatsApp Number *</label>
                      <input
                        type="tel"
                        inputMode="tel"
                        name="whatsapp_number"
                        required
                        maxLength={getNepalPhoneMaxLength(studentAskPhone)}
                        value={studentAskPhone}
                        onChange={(e) => setStudentAskPhone(sanitizeNepalPhoneInput(e.target.value))}
                        placeholder="98XXXXXXXX or +97798XXXXXXXX"
                        className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs focus:border-purple-600 focus:outline-hidden"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5 truncate">Email Address *</label>
                      <input
                        type="email"
                        name="email"
                        required
                        value={studentAskEmail}
                        onChange={(e) => setStudentAskEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs focus:border-purple-600 focus:outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5 truncate">Current Education *</label>
                      <select
                        name="current_education"
                        required
                        value={studentAskStream}
                        onChange={(e) => setStudentAskStream(e.target.value)}
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-xs bg-white focus:border-purple-600 focus:outline-hidden"
                      >
                        <option value="+2 Science">+2 Science</option>
                        <option value="+2 Management">+2 Management</option>
                        <option value="A-Levels">A-Levels</option>
                        <option value="Bachelor's">Bachelor&apos;s</option>
                        <option value="3-Year Diploma (CTEVT)">3-Year Diploma (CTEVT)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                      {selectedMentorForQuestion
                        ? `Question for ${selectedMentorForQuestion.name} *`
                        : `Question for Nepali Senior (${university.name}) *`}
                    </label>
                    <textarea
                      name="question_or_message"
                      data-testid="cws-modal-question-textarea"
                      rows={3}
                      required
                      value={studentQuestionText}
                      onChange={(e) => setStudentQuestionText(e.target.value)}
                      placeholder="e.g., hostel life, placement, admission process..."
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:border-purple-600 focus:outline-hidden resize-none"
                    />
                  </div>

                  <div className="sticky bottom-0 bg-white pt-2 pb-1 border-t border-slate-100 flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={isSendingMentorRequest}
                      data-testid="submit-mentor-question-btn"
                      className="flex-1 h-10 px-4 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{isSendingMentorRequest ? 'Sending Request...' : 'Send Connect Request'}</span>
                    </button>
                    <a
                      href={`https://wa.me/9779805007407?text=${encodeURIComponent(
                        selectedMentorForQuestion
                          ? `Namaste ${selectedMentorForQuestion.name} (${university.shortName || university.name}), ${studentQuestionText}`
                          : studentQuestionText
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-10 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1"
                    >
                      <span>WhatsApp</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
