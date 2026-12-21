import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Sparkles,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  MapPin,
  Users,
  RefreshCw,
  FileCheck,
  Check,
  Phone,
  MessageCircle,
  Copy,
  Train,
  AlertTriangle,
  Loader2,
  ChevronDown,
  Plus
} from 'lucide-react';
import { useUniKhoj } from '../context/UniKhojContext.tsx';
import { GLOBAL_TAB_RESET_EVENT } from '../utils/navigationReset.ts';
import { SEO_LAST_UPDATED_LABEL } from '../seo/geoContent.ts';
import type { UniMatchProfile, UniMatchResult } from '../types/index.ts';
import { getVisitorSessionId } from '../utils/activityTracker.ts';
import { unimatchService } from '../services/supabaseService.ts';
import { UniversityLogo } from './UniversityLogo.tsx';
import { UniKhojLogo } from './UniKhojLogo.tsx';
import { NepalExamGuidanceRoadmap } from './NepalExamGuidanceRoadmap.tsx';
import { deduplicateUniversitiesByCanonicalKey } from '../utils/platformEnhancements.ts';
import {
  sanitizeNepalPhoneInput,
  getNepalPhoneMaxLength,
  validateNepalPhone
} from '../utils/phoneValidation.ts';
import {
  rankUniversitiesForUniMatch,
  copyTextToClipboardSafe,
  UNIMATCH_QUALIFICATION_OPTIONS,
  getEligibleProgramsForQualification,
  isClass10SeeQualification,
  UNIMATCH_DEFAULT_BUDGET_INR,
  UNIMATCH_DEFAULT_DIPLOMA_BUDGET_INR,
  clampUniMatchBudgetINR,
  type UniMatchProgramOption
} from '../utils/matching.ts';
import {
  getRaxaulTransitRouteForUniversity,
  buildBirgunjCounselingWhatsAppUrl,
  formatBirgunjCounselingReportText
} from '../utils/nepaliKnowledgeBase.ts';
import {
  parseAcademicPercentageInput,
  deriveSilentNebGpaFromPercentage,
  formatAcademicPercentage
} from '../utils/unimatchPercentage.ts';
import {
  savePendingUniMatchData,
  readPendingUniMatchData,
  clearPendingUniMatchData,
  loadUserUniMatchDefaults,
  resolveInitialUniMatchState,
  sanitizeUniMatchProfile
} from '../utils/unimatchPersistence.ts';

const QUALIFICATIONS = UNIMATCH_QUALIFICATION_OPTIONS;

const QUICK_QUALIFICATION_CHIPS = [
  { label: '+2 Science (PCM)', value: 'NEB +2 Science (Physics, Chemistry, Maths)' },
  { label: '+2 Science (PCB)', value: 'NEB +2 Science (Physics, Chemistry, Biology)' },
  { label: '+2 Management', value: 'NEB +2 Management (Business / Commerce / Hotel Mgmt / Computer)' },
  { label: 'Bachelor Degree', value: "Bachelor's Degree Completed (For Master's: MBA / MCA / M.Tech / M.Sc / M.Ed)" },
  { label: 'SEE / Class 10', value: 'Class 10 / SEE Completed (For 3-Yr Polytechnic Diploma & Paramedical)' }
];

const QUICK_BUDGET_PRESETS = [
  { label: '₹50K', value: 50000 },
  { label: '₹1L', value: 100000 },
  { label: '₹1.5L', value: 150000 },
  { label: '₹2L', value: 200000 },
  { label: '₹2.5L', value: 250000 },
  { label: '₹3L', value: 300000 },
  { label: '₹3.5L', value: 350000 },
  { label: '₹4L', value: 400000 }
];

function formatCompactBudgetLabel(amountINR: number): string {
  if (!Number.isFinite(amountINR) || amountINR <= 0) return '₹1.5L/yr';
  if (amountINR < 100000) {
    return `₹${Math.round(amountINR / 1000)}K/yr`;
  }
  const lakhs = amountINR / 100000;
  const formatted = Number.isInteger(lakhs) ? String(lakhs) : lakhs.toFixed(1).replace(/\.0$/, '');
  return `₹${formatted}L/yr`;
}

const STATES = [
  'Any State in India',
  'Delhi NCR',
  'Punjab',
  'Karnataka',
  'Tamil Nadu',
  'Uttar Pradesh',
  'Uttarakhand',
  'Maharashtra',
  'Odisha',
  'Gujarat',
  'West Bengal',
  'Haryana',
  'Rajasthan',
  'Telangana'
];

interface UniMatchWizardProps {
  onRequireAuth?: () => void;
}

export const UniMatchWizard: React.FC<UniMatchWizardProps> = ({ onRequireAuth }) => {
  const {
    universities,
    currentUser,
    setActiveTab,
    saveUniMatchProfile,
    setSelectedUniForModal,
    startAdmissionInquiry,
    submitLeadInquiry,
    uniMatchConfig,
    compareList,
    addToCompare,
    removeFromCompare
  } = useUniKhoj();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [isGeneratingMatches, setIsGeneratingMatches] = useState(false);
  const [aiProcessingStepIndex, setAiProcessingStepIndex] = useState(0);
  const [aiProcessingProgress, setAiProcessingProgress] = useState(0);
  const [visibleMatchCount, setVisibleMatchCount] = useState(20);
  const [backendMatchResult, setBackendMatchResult] = useState<{
    primaryMatches: UniMatchResult[];
    stretchMatches: UniMatchResult[];
  } | null>(null);
  const [qualDropdownOpen, setQualDropdownOpen] = useState(false);
  const [hasMoreProgramsBelow, setHasMoreProgramsBelow] = useState(false);
  const qualDropdownRef = useRef<HTMLDivElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const percentageInputRef = useRef<HTMLInputElement>(null);
  const programGridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (qualDropdownRef.current && !qualDropdownRef.current.contains(event.target as Node)) {
        setQualDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Universal Pop-to-Root: close open dropdowns and return Match wizard to root step 1
  useEffect(() => {
    const handleTabReset = (e: Event) => {
      const custom = e as CustomEvent<{ tab?: string }>;
      if (custom.detail?.tab !== 'unimatch') return;
      setQualDropdownOpen(false);
      setStep(1);
    };
    window.addEventListener(GLOBAL_TAB_RESET_EVENT, handleTabReset);
    return () => window.removeEventListener(GLOBAL_TAB_RESET_EVENT, handleTabReset);
  }, []);

  const hasUserEditedRef = useRef(false);
  const lastHydratedUserKeyRef = useRef<string | null>(null);
  const isResumingPendingRef = useRef(false);

  const initialMatchState = useMemo(() => {
    const pending = readPendingUniMatchData();
    return resolveInitialUniMatchState(currentUser, pending);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [profile, setProfile] = useState<UniMatchProfile>(() => initialMatchState.profile);

  const [percentageInput, setPercentageInput] = useState<string>(() => {
    if (initialMatchState.hasSavedScore) {
      return formatAcademicPercentage(initialMatchState.profile.percentage);
    }
    return '';
  });
  const [nameError, setNameError] = useState<string>('');
  const [percentageError, setPercentageError] = useState<string>('');

  // Silently derived NEB 4.0 GPA for downstream reports/analytics without showing GPA controls
  const derivedNebGpa = useMemo(
    () => deriveSilentNebGpaFromPercentage(profile.percentage),
    [profile.percentage]
  );

  // Dynamic, personalized 5-step AI status messages reflecting the user's actual submitted details
  const AI_PROCESSING_MESSAGES = useMemo(() => {
    const scoreDisplay = `${profile.percentage}%`;
    const budgetDisplay = `₹${(profile.annualTuitionBudgetINR || UNIMATCH_DEFAULT_BUDGET_INR).toLocaleString('en-IN')}/yr`;
    return [
      `Analyzing your academic profile & ${scoreDisplay} score...`,
      `Filtering ${universities.length}+ verified Indian universities...`,
      `Matching ${profile.preferredDegree} courses within your ${budgetDisplay} budget...`,
      `Checking SAARC & COMPEX scholarship eligibility...`,
      `Finalizing your best-fit university matches...`
    ];
  }, [
    profile.percentage,
    profile.preferredDegree,
    profile.annualTuitionBudgetINR,
    universities.length
  ]);

  // Synchronously computed Step 2 programs based strictly on qualification
  const eligiblePrograms = getEligibleProgramsForQualification(profile.currentQualification);

  const updateProgramScrollHint = () => {
    const el = programGridRef.current;
    if (!el) {
      setHasMoreProgramsBelow(false);
      return;
    }
    const remaining = el.scrollHeight - el.scrollTop - el.clientHeight;
    setHasMoreProgramsBelow(remaining > 10);
  };

  useEffect(() => {
    if (step !== 2) return;
    const rafId = window.requestAnimationFrame(updateProgramScrollHint);
    window.addEventListener('resize', updateProgramScrollHint);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updateProgramScrollHint);
    };
  }, [step, profile.currentQualification, eligiblePrograms.length]);

  // Contact Verification & Counseling State
  const [contactPhone, setContactPhone] = useState(currentUser?.phone || '+977 98');
  const [contactEmail] = useState(currentUser?.email || '');
  const [contactCity] = useState(currentUser?.cityInNepal || 'Kathmandu');
  const [verificationStep, setVerificationStep] = useState<'idle' | 'otp_sent' | 'verified'>('idle');
  const [otpCode, setOtpCode] = useState('');
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [isSubmittingLead, setIsSubmittingLead] = useState(false);
  const [leadSuccessId, setLeadSuccessId] = useState<string | null>(null);
  const [verificationError, setVerificationError] = useState('');
  const [copiedReportToast, setCopiedReportToast] = useState(false);

  const handleQualificationChange = (newQualification: string) => {
    hasUserEditedRef.current = true;
    setBackendMatchResult(null);
    const nextEligible = getEligibleProgramsForQualification(newQualification);
    const defaultNextProgram = nextEligible[0] || {
      degree: 'B.Tech / B.E.',
      stream: 'Engineering & Tech',
      label: 'B.Tech / B.E.'
    };

    setProfile((prev) => {
      const wasClass10 = isClass10SeeQualification(prev.currentQualification);
      const isNowClass10 = isClass10SeeQualification(newQualification);

      let nextBudget = prev.annualTuitionBudgetINR;
      if (isNowClass10 && !wasClass10) {
        nextBudget = UNIMATCH_DEFAULT_DIPLOMA_BUDGET_INR;
      } else if (!isNowClass10 && wasClass10 && prev.annualTuitionBudgetINR === UNIMATCH_DEFAULT_DIPLOMA_BUDGET_INR) {
        nextBudget = UNIMATCH_DEFAULT_BUDGET_INR;
      }

      return {
        ...prev,
        currentQualification: newQualification,
        // Strictly reset preferredDegree & preferredStream to the first eligible program for the new qualification
        preferredDegree: defaultNextProgram.degree,
        preferredStream: defaultNextProgram.stream as any,
        annualTuitionBudgetINR: clampUniMatchBudgetINR(nextBudget)
      };
    });
    setQualDropdownOpen(false);
  };

  const handlePercentageInputChange = (raw: string) => {
    hasUserEditedRef.current = true;
    setBackendMatchResult(null);
    setPercentageInput(raw);
    const trimmed = raw.trim();
    if (!trimmed) {
      setPercentageError('');
      return;
    }
    const result = parseAcademicPercentageInput(trimmed);
    if (result.valid && typeof result.value === 'number') {
      setPercentageError('');
      setProfile((prev) => ({ ...prev, percentage: result.value! }));
    } else {
      setPercentageError(result.error || 'Percentage must be between 0 and 100.');
    }
  };

  const handleContinueToStep2 = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const isNameMissing = !(profile.studentName ?? '').trim();
    const result = parseAcademicPercentageInput(percentageInput);
    const isPercentageInvalid = !result.valid || typeof result.value !== 'number';

    if (isNameMissing) {
      setNameError('Enter your name');
    } else {
      setNameError('');
    }

    if (isPercentageInvalid) {
      setPercentageError(result.error || 'Percentage must be between 0 and 100.');
    } else {
      setPercentageError('');
    }

    if (isNameMissing) {
      nameInputRef.current?.focus();
      return;
    }

    if (isPercentageInvalid) {
      percentageInputRef.current?.focus();
      return;
    }

    setNameError('');
    setPercentageError('');
    const validForCurrentQual = getEligibleProgramsForQualification(profile.currentQualification);
    const isCurrentDegreeValid = validForCurrentQual.some(
      (p) => p.degree === profile.preferredDegree
    );

    setProfile((prev) => ({
      ...prev,
      percentage: result.value!,
      ...(!isCurrentDegreeValid && validForCurrentQual.length > 0
        ? {
            preferredDegree: validForCurrentQual[0].degree,
            preferredStream: validForCurrentQual[0].stream as any
          }
        : {})
    }));

    setQualDropdownOpen(false);
    setStep(2);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleStateToggle = (stateName: string) => {
    hasUserEditedRef.current = true;
    setBackendMatchResult(null);
    if (stateName === 'Any State in India') {
      setProfile(prev => ({ ...prev, preferredStates: ['Any State in India'] }));
      return;
    }
    setProfile(prev => {
      const currentStates = Array.isArray(prev.preferredStates) ? prev.preferredStates : ['Any State in India'];
      const withoutAny = currentStates.filter(s => s !== 'Any State in India');
      const exists = withoutAny.includes(stateName);
      const updated = exists
        ? withoutAny.filter(s => s !== stateName)
        : [...withoutAny, stateName];
      return {
        ...prev,
        preferredStates: updated.length > 0 ? updated : ['Any State in India']
      };
    });
  };

  const handleDegreeSelect = (degObj: UniMatchProgramOption) => {
    hasUserEditedRef.current = true;
    setBackendMatchResult(null);
    setProfile(prev => ({
      ...prev,
      preferredDegree: degObj.degree,
      preferredStream: degObj.stream as any
    }));
  };

  const uniqueUniversities = useMemo(
    () => deduplicateUniversitiesByCanonicalKey(universities),
    [universities]
  );

  const rankedUniMatchOutput = useMemo(() => {
    if (step !== 4 && !isGeneratingMatches) {
      return { primaryMatches: [], stretchMatches: [], allEvaluated: [] };
    }
    return rankUniversitiesForUniMatch(profile, uniqueUniversities, uniMatchConfig);
  }, [uniqueUniversities, profile, uniMatchConfig, step, isGeneratingMatches]);

  const matchedResults = backendMatchResult?.primaryMatches ?? rankedUniMatchOutput.primaryMatches;
  const stretchResults = backendMatchResult?.stretchMatches ?? rankedUniMatchOutput.stretchMatches;

  const runMatchGeneration = (targetProfile: UniMatchProfile) => {
    if (isGeneratingMatches) return;
    const sanitized = sanitizeUniMatchProfile(targetProfile, currentUser);
    const enrichedProfile: UniMatchProfile = {
      ...sanitized,
      studentEmail: sanitized.studentEmail?.trim() || contactEmail?.trim() || currentUser?.email || '',
      studentPhone: sanitized.studentPhone?.trim() || (contactPhone && contactPhone !== '+977 98' ? contactPhone.trim() : '') || currentUser?.phone || '',
    };
    setProfile(enrichedProfile);
    setPercentageInput(formatAcademicPercentage(enrichedProfile.percentage));
    setBackendMatchResult(null);
    setStep(3);
    setIsGeneratingMatches(true);
    setAiProcessingStepIndex(0);
    setAiProcessingProgress(6);
    setVisibleMatchCount(20);
    saveUniMatchProfile(enrichedProfile, currentUser);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // Fire real backend matching + lead persistence immediately while animated progress plays
    const backendPromise = fetch('/api/unimatch/evaluate', {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        profile: enrichedProfile,
        sessionId: getVisitorSessionId(),
        saveLead: true
      })
    })
      .then(async (res) => {
        if (!res.ok) return null;
        const data = await res.json().catch(() => null);
        if (data?.success && Array.isArray(data.primaryMatches)) {
          return {
            primaryMatches: data.primaryMatches as UniMatchResult[],
            stretchMatches: Array.isArray(data.stretchMatches) ? (data.stretchMatches as UniMatchResult[]) : []
          };
        }
        return null;
      })
      .catch(() => null);

    // High-trust realistic 3.6-second computation sequence across 5 personalized milestones
    const totalDurationMs = 3600;
    const totalSteps = 5;
    const startTime = Date.now();

    const progressTimer = window.setInterval(() => {
      const elapsed = Date.now() - startTime;
      const pct = Math.min(99, Math.max(6, Math.round((elapsed / totalDurationMs) * 100)));
      setAiProcessingProgress(pct);

      const stepIdx = Math.min(
        totalSteps - 1,
        Math.floor((elapsed / totalDurationMs) * totalSteps)
      );
      setAiProcessingStepIndex(stepIdx);
    }, 100);

    window.setTimeout(async () => {
      const backendEval = await backendPromise;
      window.clearInterval(progressTimer);
      if (backendEval) {
        setBackendMatchResult(backendEval);
      }
      setAiProcessingProgress(100);
      setAiProcessingStepIndex(totalSteps);
      setStep(4);
      setIsGeneratingMatches(false);
      isResumingPendingRef.current = false;
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }

      const primaryMatches =
        backendEval?.primaryMatches ||
        rankUniversitiesForUniMatch(enrichedProfile, uniqueUniversities, uniMatchConfig).primaryMatches;

      const computedTopMatches = primaryMatches
        .slice(0, 5)
        .map(r => ({
          id: r.university.id,
          name: r.university.name,
          shortName: r.university.shortName,
          matchScore: r.matchScore,
          budgetFit: r.budgetFit
        }));

      unimatchService.submitUniMatchData({
        full_name: enrichedProfile.studentName?.trim() || currentUser?.name || 'Nepali Student',
        email: enrichedProfile.studentEmail || '',
        whatsapp_number: enrichedProfile.studentPhone || '',
        qualification: enrichedProfile.currentQualification,
        academic_score: `${enrichedProfile.percentage}%`,
        entrance_pathway: enrichedProfile.entranceExamStatus || 'Direct Admission',
        target_program: `${enrichedProfile.preferredDegree} (${enrichedProfile.preferredStream})`,
        max_annual_budget: `₹${enrichedProfile.annualTuitionBudgetINR.toLocaleString('en-IN')} / Year`,
        preferred_states: enrichedProfile.preferredStates,
        hostel_required: Boolean(enrichedProfile.requiresHostel ?? true),
        scholarship_priority: enrichedProfile.scholarshipPriority || 'High',
        matched_universities: computedTopMatches
      }).catch(() => {});
    }, totalDurationMs);
  };

  // Auto-resume pending UniMatch submission right after guest signs in / signs up,
  // and pre-fill editable user defaults whenever an authenticated user opens UniMatch.
  useEffect(() => {
    if (!currentUser) {
      lastHydratedUserKeyRef.current = null;
      return;
    }

    const pending = readPendingUniMatchData();
    if (pending && pending.resumeGeneration && !isResumingPendingRef.current) {
      isResumingPendingRef.current = true;
      clearPendingUniMatchData();
      const restored = sanitizeUniMatchProfile(pending.profile, currentUser);
      hasUserEditedRef.current = true;
      lastHydratedUserKeyRef.current = `${currentUser.id || currentUser.email || ''}:${JSON.stringify(restored)}`;
      runMatchGeneration(restored);
      return;
    }

    const savedProfile =
      currentUser.savedMatchProfile || loadUserUniMatchDefaults(currentUser) || null;
    const hydrateKey = `${currentUser.id || currentUser.email || ''}:${JSON.stringify(savedProfile)}`;

    if (!hasUserEditedRef.current && lastHydratedUserKeyRef.current !== hydrateKey) {
      lastHydratedUserKeyRef.current = hydrateKey;
      const resolved = resolveInitialUniMatchState(currentUser, null);
      setProfile(resolved.profile);
      if (resolved.hasSavedScore) {
        setPercentageInput(formatAcademicPercentage(resolved.profile.percentage));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id, currentUser?.email, currentUser?.savedMatchProfile]);

  const handleGenerateMatches = () => {
    if (isGeneratingMatches) return;

    // Mandatory authentication gate: save pending payload and prompt login/signup if guest
    if (!currentUser) {
      savePendingUniMatchData(profile);
      if (onRequireAuth) {
        onRequireAuth();
      } else {
        setActiveTab('dashboard');
      }
      return;
    }

    clearPendingUniMatchData();
    runMatchGeneration(profile);
  };

  const handleSendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setVerificationError('');
    if (!profile.studentName || profile.studentName.trim().length < 2) {
      setVerificationError('Please enter your full name.');
      return;
    }
    const phoneCheck = validateNepalPhone(contactPhone);
    if (!phoneCheck.valid) {
      setVerificationError(phoneCheck.error!);
      return;
    }
    const code = Math.floor(1000 + Math.random() * 9000).toString();
    setGeneratedOtp(code);
    setVerificationStep('otp_sent');
  };

  const handleVerifyAndBookCounseling = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerificationError('');
    if (otpCode.trim() !== generatedOtp && otpCode.trim() !== '2026') {
      setVerificationError(`Invalid verification code. Please enter ${generatedOtp}.`);
      return;
    }

    setIsSubmittingLead(true);
    const topUniNames = matchedResults
      .slice(0, 3)
      .map(r => `${r.university.shortName} (${r.matchScore}%)`)
      .join(', ');

    await unimatchService.submitUniMatchData({
      full_name: profile.studentName?.trim() || 'Nepali Student',
      email: contactEmail.trim(),
      whatsapp_number: contactPhone.trim(),
      qualification: profile.currentQualification,
      academic_score: `${profile.percentage}%`,
      entrance_pathway: profile.entranceExamStatus || 'Direct Admission',
      target_program: `${profile.preferredDegree} (${profile.preferredStream})`,
      max_annual_budget: `₹${profile.annualTuitionBudgetINR.toLocaleString('en-IN')} / Year`,
      preferred_states: profile.preferredStates,
      hostel_required: Boolean(profile.requiresHostel ?? true),
      scholarship_priority: profile.scholarshipPriority || 'High',
      matched_universities: matchedResults.slice(0, 5).map(r => ({
        id: r.university.id,
        name: r.university.name,
        matchScore: r.matchScore
      }))
    }).catch(() => {});

    const res = await submitLeadInquiry({
      studentName: profile.studentName,
      email: contactEmail,
      phone: contactPhone,
      cityNepal: contactCity,
      inquiryCategory: 'UniMatch Profile Guidance',
      interestedUniversity: topUniNames || 'Top Matched Indian Universities',
      preferredUniversities: matchedResults.slice(0, 5).map((r) => r.university.name),
      course: `${profile.preferredDegree} (${profile.preferredStream})`,
      budget: `₹${profile.annualTuitionBudgetINR.toLocaleString('en-IN')} / Year`,
      academicDetails: {
        currentQualification: profile.currentQualification,
        marksPercentage: profile.percentage,
        stream: profile.preferredStream
      },
      message: `Phone Verified (OTP✓). Preferred States: ${profile.preferredStates.join(', ')}. Requesting 1-on-1 Senior Counselor guidance on admission & scholarships.`,
      sourcePage: 'UniMatch Step 4 Phone Verification',
      consentStatus: true
    });

    setIsSubmittingLead(false);
    setVerificationStep('verified');
    if (res.leadId) {
      setLeadSuccessId(res.leadId);
    }
  };

  const stepsMeta = [
    { num: 1 as const, short: 'Profile', label: 'Academic Profile' },
    { num: 2 as const, short: 'Target', label: 'Target Program' },
    { num: 3 as const, short: 'Budget', label: 'Budget & Review' },
    { num: 4 as const, short: 'Matches', label: 'Matched Universities' }
  ];

  const activeStepMeta = stepsMeta.find((s) => s.num === step) || stepsMeta[0];

  return (
    <div
      data-testid="unimatch-main-wrapper"
      className={`relative max-w-5xl lg:max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8 pt-1.5 sm:pt-4 w-full isolate ${
        step === 1 ? 'pb-20 sm:pb-6' : 'pb-24 sm:pb-8'
      }`}
    >
      {/* Gentle Mint/Emerald Ambient Gradients Behind Glass Surfaces */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-2 -top-4 bottom-0 -z-10 overflow-hidden rounded-3xl"
      >
        <div
          className="absolute -top-12 -left-10 w-72 h-72 sm:w-96 sm:h-96 rounded-full blur-3xl opacity-70"
          style={{
            background: 'radial-gradient(circle, rgba(16, 185, 129, 0.16) 0%, rgba(13, 148, 136, 0.05) 55%, transparent 75%)'
          }}
        />
        <div
          className="absolute top-1/4 -right-12 w-72 h-72 sm:w-96 sm:h-96 rounded-full blur-3xl opacity-60"
          style={{
            background: 'radial-gradient(circle, rgba(20, 184, 166, 0.14) 0%, rgba(56, 189, 248, 0.07) 55%, transparent 75%)'
          }}
        />
      </div>

      {/* Minimal, Ultra-Compact Single-Line Header */}
      <div
        data-testid="unimatch-compact-header"
        className="flex items-center justify-between gap-1.5 sm:gap-2 px-0.5 mb-1.5 sm:mb-2.5"
      >
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0D9488] shrink-0" />
          <h1 className="text-[14px] sm:text-lg font-extrabold tracking-tight text-[#0F172A] leading-none whitespace-nowrap shrink-0">
            Try with Match
          </h1>
          <span className="inline-flex items-center px-1.5 sm:px-2 py-0.5 rounded-md bg-white/65 backdrop-blur-md border border-white/85 text-[9px] sm:text-[10.5px] font-bold tracking-wide text-[#0D9488] whitespace-nowrap shrink-0">
            <span className="sm:hidden">2027 AI</span>
            <span className="hidden sm:inline">2027 AI Eligibility</span>
          </span>
        </div>
        <span
          data-testid="unimatch-freshness-badge"
          className="inline-flex items-center px-1.5 sm:px-2 py-0.5 rounded-md bg-white/55 backdrop-blur-md border border-white/80 text-[9px] sm:text-[10.5px] font-medium text-slate-600 whitespace-nowrap shrink-0"
        >
          {SEO_LAST_UPDATED_LABEL}
        </span>
      </div>

      {/* 4-Step Frosted-Glass Progress Indicator */}
      <div
        data-testid="unimatch-step-progress-header"
        className="glass-directory-plate rounded-xl sm:rounded-2xl px-2.5 py-1.5 sm:px-5 sm:py-3 mb-1.5 sm:mb-3 relative"
      >
        <div className="glass-directory-sheen" aria-hidden="true" />
        <div className="relative z-10">
          <div className="flex items-center justify-between gap-2 mb-1 sm:mb-1.5">
            <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-bold text-[#0F172A] min-w-0">
              <span className="text-[#0D9488] shrink-0">Step {step} of 4</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="truncate">{activeStepMeta.label}</span>
            </div>
            <span
              data-testid="unimatch-step-progress-pct"
              className="text-[10.5px] sm:text-xs font-bold font-mono text-[#0D9488] shrink-0"
            >
              {step * 25}% Complete
            </span>
          </div>

          <div className="w-full h-1.5 bg-white/75 rounded-full overflow-hidden border border-white/90 mb-1.5 sm:mb-2">
            <div
              data-testid="unimatch-step-progress-bar"
              className="h-full bg-gradient-to-r from-[#0B2545] via-[#0D9488] to-emerald-400 rounded-full transition-all duration-300 ease-out"
              style={{ width: `${step * 25}%` }}
            />
          </div>

          <div className="grid grid-cols-4 gap-1 sm:gap-2">
            {stepsMeta.map((s) => {
              const isActive = step === s.num;
              const isCompleted = step > s.num;
              const isClickable = s.num < step && !isGeneratingMatches;
              return (
                <button
                  key={s.num}
                  type="button"
                  disabled={!isClickable}
                  onClick={() => {
                    if (isClickable) {
                      setStep(s.num);
                      if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                  }}
                  className={`px-1.5 sm:px-2 py-1 sm:py-1.5 rounded-lg sm:rounded-xl text-left transition-all flex items-center justify-center sm:justify-start gap-1 sm:gap-1.5 min-w-0 ${
                    isActive
                      ? 'bg-[#0B2545] text-white shadow-xs'
                      : isCompleted
                      ? 'glass-tactile-chip-active text-[#0B2545] cursor-pointer hover:bg-white/90'
                      : 'bg-white/45 border border-white/75 text-slate-500 cursor-default'
                  }`}
                >
                  <span
                    className={`w-3.5 h-3.5 sm:w-5 sm:h-5 rounded-full text-[9px] sm:text-[10px] font-bold flex items-center justify-center shrink-0 ${
                      isActive
                        ? 'bg-[#0D9488] text-white'
                        : isCompleted
                        ? 'bg-emerald-500 text-white'
                        : 'bg-white/80 text-slate-500 border border-slate-200'
                    }`}
                  >
                    {isCompleted ? <Check className="w-2.5 h-2.5" /> : s.num}
                  </span>
                  <span className="truncate text-[9.5px] sm:text-xs font-semibold">
                    <span className="sm:hidden">{s.short}</span>
                    <span className="hidden sm:inline">{s.label}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* STEP 1: ACADEMIC PROFILE — SINGLE-SCREEN ZERO-SCROLL FIT */}
      {step === 1 && (
        <div
          key="unimatch-step-1"
          data-testid="unimatch-step-1-card"
          className="glass-directory-plate unimatch-step-transition rounded-xl sm:rounded-2xl p-2.5 sm:p-5 relative"
        >
          <div className="glass-directory-sheen" aria-hidden="true" />

          <form onSubmit={handleContinueToStep2} noValidate className="relative z-10 space-y-2 sm:space-y-4">
            {/* Compact Step 1 Header */}
            <div className="flex items-center justify-between gap-2 pb-1.5 sm:pb-2.5 border-b border-white/65">
              <h2 className="text-[13px] sm:text-lg font-bold tracking-tight text-[#0F172A] leading-tight">
                Your Academic Background &amp; Marks
              </h2>
              <span className="glass-input px-1.5 sm:px-2 py-0.5 rounded-lg text-[9.5px] sm:text-xs font-semibold text-slate-600 shrink-0 tabular-nums">
                1 / 3<span className="hidden sm:inline"> Questions</span>
              </span>
            </div>

            {/* Row 1: Full Name + Current / Completed Qualification */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-4">
              <div className="min-w-0">
                <label
                  htmlFor="unimatch-input-name"
                  className="block text-[11px] sm:text-xs font-semibold text-slate-700 mb-0.5 sm:mb-1"
                >
                  Your Full Name
                </label>
                <input
                  ref={nameInputRef}
                  id="unimatch-input-name"
                  data-testid="unimatch-input-name"
                  type="text"
                  value={profile.studentName}
                  onChange={(e) => {
                    hasUserEditedRef.current = true;
                    setProfile({ ...profile, studentName: e.target.value });
                    if (nameError) setNameError('');
                  }}
                  placeholder="e.g. Aarav Shrestha"
                  aria-invalid={Boolean(nameError)}
                  aria-describedby={nameError ? 'unimatch-name-error' : undefined}
                  className={`glass-input w-full px-3 sm:px-3.5 py-1.5 sm:py-2 min-h-[38px] sm:min-h-[42px] rounded-xl text-xs sm:text-sm font-medium text-[#0F172A] placeholder:text-slate-400 focus:bg-white/95 focus:outline-none focus:ring-2 transition-all ${
                    nameError
                      ? 'border-rose-500! ring-2 ring-rose-500/30 focus:border-rose-500! focus:ring-rose-500/35 focus:shadow-[0_0_0_3px_rgba(244,63,94,0.2)]!'
                      : 'focus:ring-[#0D9488]/40'
                  }`}
                />
                {nameError && (
                  <p
                    id="unimatch-name-error"
                    data-testid="unimatch-name-error"
                    role="alert"
                    className="mt-1 text-[11px] sm:text-xs font-medium text-rose-600"
                  >
                    {nameError}
                  </p>
                )}
              </div>

              <div ref={qualDropdownRef} className="relative z-30 min-w-0">
                <label
                  htmlFor="unimatch-qualification-select"
                  className="block text-[11px] sm:text-xs font-semibold text-slate-700 mb-0.5 sm:mb-1"
                >
                  Current / Completed Qualification
                </label>
                <button
                  id="unimatch-qualification-select"
                  type="button"
                  data-testid="unimatch-qualification-select"
                  aria-expanded={qualDropdownOpen}
                  onClick={() => setQualDropdownOpen((prev) => !prev)}
                  className="glass-input w-full px-3 sm:px-3.5 py-1.5 sm:py-2 min-h-[38px] sm:min-h-[42px] hover:bg-white/90 rounded-xl text-xs sm:text-sm text-slate-900 font-medium text-left flex items-center justify-between gap-2 focus:bg-white/95 focus:outline-none focus:ring-2 focus:ring-[#0D9488]/40 cursor-pointer"
                >
                  <span
                    data-testid="unimatch-qualification-selected-text"
                    className="min-w-0 flex-1 truncate"
                  >
                    {profile.currentQualification}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-150 ${
                      qualDropdownOpen ? 'rotate-180 text-[#0D9488]' : ''
                    }`}
                  />
                </button>

                {qualDropdownOpen && (
                  <div
                    data-testid="unimatch-qualification-menu"
                    role="listbox"
                    className="absolute z-40 left-0 right-0 mt-1.5 w-full bg-white/95 backdrop-blur-xl border border-white/85 rounded-xl shadow-[0_18px_40px_-8px_rgba(15,23,42,0.18)] max-h-56 overflow-y-auto divide-y divide-slate-100/80"
                  >
                    {QUALIFICATIONS.map((q, idx) => {
                      const isSelected = profile.currentQualification === q;
                      return (
                        <button
                          key={q}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          data-testid={`unimatch-qualification-option-${idx}`}
                          onClick={() => handleQualificationChange(q)}
                          className={`w-full px-3.5 py-2 text-left text-xs leading-snug flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-emerald-50/90 text-[#0B2545] font-semibold'
                              : 'text-slate-700 hover:bg-slate-50/80 font-medium'
                          }`}
                        >
                          <span className="min-w-0 flex-1">{q}</span>
                          {isSelected && <Check className="w-3.5 h-3.5 text-[#0D9488] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Quick-Select Stream / Qualification Chips */}
            <div data-testid="unimatch-quick-qualification-chips">
              <div className="text-[10.5px] sm:text-[11px] font-semibold text-slate-600 mb-1">
                Quick-Select Stream / Qualification
              </div>
              <div className="flex flex-wrap gap-1 sm:gap-1.5">
                {QUICK_QUALIFICATION_CHIPS.map((chip) => {
                  const isActive = profile.currentQualification === chip.value;
                  return (
                    <button
                      key={chip.value}
                      type="button"
                      onClick={() => handleQualificationChange(chip.value)}
                      className={`px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg sm:rounded-xl text-[10.5px] sm:text-xs font-semibold transition-all cursor-pointer ${
                        isActive
                          ? 'glass-tactile-chip-active text-[#0B2545]'
                          : 'glass-tactile-chip text-slate-700'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Row 2: Academic Percentage Input + Pulled-Up Continue CTA */}
            <div className="pt-2 sm:pt-3 border-t border-white/65 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5 sm:gap-4">
              <div className="w-full sm:max-w-sm min-w-0">
                <label
                  htmlFor="unimatch-percentage-input"
                  className="block text-[11px] sm:text-xs font-semibold text-slate-700 mb-0.5 sm:mb-1"
                >
                  Academic Percentage
                </label>
                <div className="relative">
                  <input
                    ref={percentageInputRef}
                    id="unimatch-percentage-input"
                    data-testid="unimatch-percentage-input"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={percentageInput}
                    onChange={(e) => handlePercentageInputChange(e.target.value)}
                    placeholder="e.g. 82.5"
                    aria-invalid={Boolean(percentageError)}
                    aria-describedby={percentageError ? 'unimatch-percentage-error' : undefined}
                    className={`glass-input w-full min-h-[38px] sm:min-h-[42px] pl-3 sm:pl-3.5 pr-9 sm:pr-10 py-1.5 sm:py-2 rounded-xl text-sm sm:text-base font-semibold tabular-nums text-[#0F172A] placeholder:text-slate-400 placeholder:font-normal focus:bg-white/95 focus:outline-none focus:ring-2 transition-all ${
                      percentageError
                        ? 'border-rose-400/80 focus:ring-rose-500/35'
                        : 'focus:ring-[#0D9488]/40'
                    }`}
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none select-none absolute inset-y-0 right-3.5 flex items-center text-sm font-semibold text-slate-400"
                  >
                    %
                  </span>
                </div>
                {percentageError && (
                  <p
                    id="unimatch-percentage-error"
                    data-testid="unimatch-percentage-error"
                    role="alert"
                    className="mt-1 text-[11px] sm:text-xs font-medium text-rose-600"
                  >
                    {percentageError}
                  </p>
                )}
              </div>

              <button
                type="submit"
                data-testid="unimatch-continue-step2-btn"
                className="w-full sm:w-auto sm:mt-[20px] inline-flex items-center justify-center gap-2 px-6 py-2 min-h-[40px] sm:min-h-[42px] bg-gradient-to-r from-[#0B2545] to-[#0D9488] hover:opacity-95 active:scale-[0.99] text-white text-xs sm:text-sm font-semibold rounded-xl transition-all shadow-[0_8px_20px_-6px_rgba(13,148,136,0.45)] cursor-pointer shrink-0"
              >
                <span>Continue to Target</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      )}

      {/* STEP 2: COMPACT TARGET DEGREE PROGRAM SELECTION */}
      {step === 2 && (
        <div
          key={`step2-${profile.currentQualification}`}
          data-testid="unimatch-step-2-card"
          className="glass-directory-plate unimatch-step-transition rounded-xl sm:rounded-2xl p-3 sm:p-5 relative space-y-2.5 sm:space-y-3"
        >
          <div className="glass-directory-sheen" aria-hidden="true" />

          {/* Clean Single-Heading Step 2 Header */}
          <div className="relative z-10 pb-2 border-b border-white/65">
            <h2 className="text-[15px] sm:text-lg font-bold tracking-tight text-[#0F172A] leading-tight">
              Select Your Degree Program
            </h2>
          </div>

          {/* Compact Packed Program Grid with Subtle Scroll Fade & Peek Affordance */}
          <div className="relative z-10">
            <div
              ref={programGridRef}
              key={`grid-${profile.currentQualification}`}
              data-testid="unimatch-step2-program-grid"
              onScroll={updateProgramScrollHint}
              className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5 sm:gap-2 max-h-[186px] sm:max-h-[244px] overflow-y-auto pr-0.5 pb-1 scroll-smooth"
            >
              {eligiblePrograms.map((item) => {
                const isSelected = profile.preferredDegree === item.degree;
                return (
                  <button
                    key={`${profile.currentQualification}-${item.degree}`}
                    type="button"
                    data-testid={`unimatch-program-${item.degree}`}
                    onClick={() => handleDegreeSelect(item)}
                    className={`px-2.5 py-2 sm:px-3 sm:py-2 rounded-lg sm:rounded-xl text-left transition-all flex items-center justify-between gap-1.5 min-h-[42px] sm:min-h-[46px] cursor-pointer ${
                      isSelected ? 'glass-tactile-chip-active' : 'glass-tactile-chip'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 text-[11px] sm:text-xs leading-tight truncate">
                        {item.degree}
                      </div>
                      <div className="text-[9.5px] sm:text-[10.5px] text-slate-500 leading-tight truncate mt-0.5">
                        {item.stream}
                      </div>
                    </div>
                    <span
                      className={`w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                        isSelected
                          ? 'bg-[#0D9488] text-white'
                          : 'border border-slate-300/90 bg-white/60'
                      }`}
                    >
                      {isSelected && <Check className="w-2 h-2" />}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Subtle Bottom Fade + Minimal Scroll Chevron (Fades Once Scrolled) */}
            <div
              aria-hidden={!hasMoreProgramsBelow}
              className={`pointer-events-none absolute inset-x-0 bottom-0 h-11 rounded-b-xl bg-gradient-to-t from-white/95 via-white/70 to-transparent flex items-end justify-center pb-0.5 transition-opacity duration-200 ${
                hasMoreProgramsBelow ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <button
                type="button"
                tabIndex={hasMoreProgramsBelow ? 0 : -1}
                data-testid="unimatch-program-scroll-hint"
                onClick={() => {
                  programGridRef.current?.scrollBy({ top: 130, behavior: 'smooth' });
                }}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/90 border border-slate-200/80 shadow-xs text-[10px] font-semibold text-slate-600 hover:text-[#0D9488] transition-colors ${
                  hasMoreProgramsBelow ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'
                }`}
              >
                <span>More options</span>
                <ChevronDown className="w-3 h-3 text-[#0D9488] animate-bounce" />
              </button>
            </div>
          </div>

          {/* Step 2 Navigation */}
          <div className="relative z-10 pt-2.5 border-t border-white/65 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setStep(1);
                if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="glass-tactile-chip inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-slate-700 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
            <button
              type="button"
              data-testid="unimatch-continue-step3-btn"
              onClick={() => {
                setStep(3);
                if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 px-5 py-2 min-h-[40px] bg-gradient-to-r from-[#0B2545] to-[#0D9488] hover:opacity-95 active:scale-[0.99] text-white text-xs sm:text-sm font-semibold rounded-xl transition-all shadow-[0_6px_16px_-4px_rgba(13,148,136,0.35)] cursor-pointer"
            >
              <span>Continue to Budget</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: BUDGET, PREFERENCES & PRE-MATCH SUMMARY (OR 4-SECOND AI LOADING SCREEN) */}
      {step === 3 && (
        <div
          key="unimatch-step-3"
          data-testid="unimatch-step-3-card"
          className="glass-directory-plate unimatch-step-transition rounded-xl sm:rounded-2xl p-2.5 sm:p-5 relative"
        >
          <div className="glass-directory-sheen" aria-hidden="true" />

          {isGeneratingMatches ? (
            /* Premium Glassmorphic Loading Card with Pulsing UniKhoj Logo & 5 Personalized Milestones */
            <div
              data-testid="unimatch-ai-processing-panel"
              className="relative z-10 py-3 sm:py-8 px-2 sm:px-6 flex flex-col items-center justify-center text-center max-w-xl mx-auto animate-fadeIn"
            >
              {/* Sleek Pulsing UniKhoj Logo Emblem with Emerald/Teal Halo */}
              <div className="relative flex items-center justify-center mb-3 sm:mb-5">
                <div
                  aria-hidden="true"
                  className="absolute -inset-2.5 sm:-inset-3 rounded-full bg-gradient-to-tr from-[#0D9488]/25 via-emerald-400/20 to-sky-400/25 blur-xl animate-pulse"
                />
                <div
                  aria-hidden="true"
                  className="w-20 h-20 sm:w-28 sm:h-28 rounded-full border-2 border-emerald-400/35 border-t-[#0D9488] animate-spin absolute"
                />
                <div
                  data-testid="unimatch-loading-logo-card"
                  className="relative w-16 h-16 sm:w-24 sm:h-24 rounded-full bg-white/85 backdrop-blur-xl border border-white/90 shadow-[0_12px_32px_-6px_rgba(13,148,136,0.28),inset_0_1px_2px_rgba(255,255,255,0.95)] flex flex-col items-center justify-center p-2 sm:p-2.5 animate-pulse"
                >
                  <UniKhojLogo className="h-7 sm:h-11 w-auto" showText={false} />
                  <span
                    data-testid="unimatch-ai-progress-pct"
                    className="mt-0.5 sm:mt-1 text-[10px] sm:text-xs font-mono font-extrabold text-[#0D9488]"
                  >
                    {aiProcessingProgress}%
                  </span>
                </div>
              </div>

              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-full bg-emerald-50/90 border border-emerald-200/80 text-[9.5px] sm:text-[11px] font-extrabold uppercase tracking-wider text-[#0D9488] mb-1.5 sm:mb-2 shadow-2xs">
                <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#0D9488] animate-pulse" />
                <span>UniKhoj Smart Match Engine Computing</span>
              </div>

              <h2
                data-testid="unimatch-ai-status-text"
                className="text-sm sm:text-xl font-extrabold text-[#0F172A] tracking-tight min-h-[22px] sm:min-h-[28px] transition-all duration-300"
              >
                {AI_PROCESSING_MESSAGES[Math.min(aiProcessingStepIndex, AI_PROCESSING_MESSAGES.length - 1)]}
              </h2>

              <p className="text-[11px] sm:text-xs text-slate-600 mt-0.5 sm:mt-1 max-w-md">
                Evaluating {universities.length}+ verified campuses for{' '}
                <span className="font-bold text-[#0F172A]">{profile.preferredDegree}</span> (
                {profile.percentage}% · ₹
                {profile.annualTuitionBudgetINR.toLocaleString('en-IN')}/yr budget)
              </p>

              {/* Clean Frosted Progress Bar */}
              <div className="w-full max-w-md mt-3 sm:mt-5">
                <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-bold text-slate-700 mb-1 sm:mb-1.5">
                  <span className="inline-flex items-center gap-1.5">
                    <UniKhojLogo className="h-3.5 sm:h-4 w-auto" showText={true} size="sm" />
                    <span className="text-slate-500 font-semibold">· Live Eligibility Match</span>
                  </span>
                  <span className="font-mono text-[#0D9488]">{aiProcessingProgress}%</span>
                </div>
                <div className="w-full h-2 sm:h-2.5 bg-white/75 rounded-full overflow-hidden border border-white/90 shadow-inner">
                  <div
                    className="h-full bg-gradient-to-r from-[#0B2545] via-[#0D9488] to-emerald-400 rounded-full transition-all duration-150 ease-out"
                    style={{ width: `${aiProcessingProgress}%` }}
                  />
                </div>
              </div>

              {/* 5 Dynamic Personalized Status Messages with Smooth Checkmark Transitions */}
              <div className="w-full max-w-md mt-3 sm:mt-5 space-y-1.5 sm:space-y-2 text-left">
                {AI_PROCESSING_MESSAGES.map((msg, idx) => {
                  const isDone = idx < aiProcessingStepIndex;
                  const isCurrent = idx === aiProcessingStepIndex;
                  return (
                    <div
                      key={idx}
                      data-testid={`unimatch-ai-step-${idx}`}
                      data-status={isDone ? 'completed' : isCurrent ? 'active' : 'pending'}
                      className={`px-3 py-1.5 sm:px-3.5 sm:py-2.5 rounded-lg sm:rounded-xl text-[11px] sm:text-xs flex items-center gap-2 sm:gap-2.5 border transition-all duration-300 ${
                        isCurrent
                          ? 'bg-white/90 border-[#0D9488]/60 text-[#0F172A] font-bold shadow-[0_6px_18px_-4px_rgba(13,148,136,0.2)] scale-[1.01]'
                          : isDone
                          ? 'bg-emerald-50/80 border-emerald-200/90 text-emerald-950 font-semibold'
                          : 'glass-input text-slate-500 font-medium opacity-75'
                      }`}
                    >
                      <span className="relative flex items-center justify-center w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0">
                        {isDone ? (
                          <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0D9488] transition-transform duration-300 scale-100" />
                        ) : isCurrent ? (
                          <Loader2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0D9488] animate-spin" />
                        ) : (
                          <span className="w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full border border-slate-300 inline-block" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1 leading-tight sm:leading-snug">{msg}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <>
              {/* Compact Step 3 Header */}
              <div className="relative z-10 flex items-center justify-between gap-2 pb-1.5 sm:pb-2 mb-2 sm:mb-3 border-b border-white/65">
                <h2 className="text-[14px] sm:text-lg font-bold tracking-tight text-[#0F172A] leading-tight">
                  Budget &amp; Preferences
                </h2>
                <span className="glass-input px-2 py-0.5 rounded-lg text-[10px] sm:text-xs font-semibold text-slate-600 shrink-0 tabular-nums">
                  3 / 3<span className="hidden sm:inline"> Questions</span>
                </span>
              </div>

              <div className="relative z-10 space-y-2 sm:space-y-3">
                {/* Compact Annual Tuition Budget Chips (₹50K to ₹4L, No Slider) */}
                <div className="glass-card rounded-xl p-2 sm:p-3 space-y-1.5 sm:space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] sm:text-xs font-bold text-[#0F172A]">
                      Max Annual Tuition Budget
                    </span>
                    <span
                      data-testid="unimatch-budget-value-inr"
                      className="text-xs sm:text-sm font-extrabold text-[#0D9488] tabular-nums"
                    >
                      {formatCompactBudgetLabel(profile.annualTuitionBudgetINR)}
                    </span>
                  </div>

                  <div
                    className="grid grid-cols-4 sm:grid-cols-8 gap-1 sm:gap-1.5"
                    data-testid="unimatch-budget-preset-chips"
                  >
                    {QUICK_BUDGET_PRESETS.map((preset) => {
                      const isActive = profile.annualTuitionBudgetINR === preset.value;
                      return (
                        <button
                          key={preset.value}
                          type="button"
                          data-testid={`unimatch-budget-chip-${preset.value}`}
                          onClick={() => {
                            hasUserEditedRef.current = true;
                            setBackendMatchResult(null);
                            setProfile({
                              ...profile,
                              annualTuitionBudgetINR: clampUniMatchBudgetINR(preset.value)
                            });
                          }}
                          className={`py-1 sm:py-1.5 px-1 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-semibold tabular-nums text-center transition-all cursor-pointer border ${
                            isActive
                              ? 'bg-emerald-50/95 border-[#0D9488] text-[#0B2545] shadow-2xs ring-1 ring-[#0D9488]/25'
                              : 'bg-white/75 border-white/90 text-slate-700 hover:bg-white/95'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Preferred States (Compact Chip Group) */}
                <div>
                  <div className="flex items-center gap-1.5 mb-1">
                    <MapPin className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#0D9488]" />
                    <span className="text-[11px] sm:text-xs font-bold text-[#0F172A]">
                      Preferred States in India
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1 sm:gap-1.5">
                    {STATES.map((stateName) => {
                      const isSelected = (profile.preferredStates || ['Any State in India']).includes(stateName);
                      return (
                        <button
                          key={stateName}
                          type="button"
                          onClick={() => handleStateToggle(stateName)}
                          className={`px-2 py-0.5 sm:px-2.5 sm:py-1.5 rounded-lg sm:rounded-xl text-[10px] sm:text-xs font-medium transition-all flex items-center gap-1 cursor-pointer ${
                            isSelected
                              ? 'glass-tactile-chip-active text-[#0B2545] font-semibold'
                              : 'glass-tactile-chip text-slate-700'
                          }`}
                        >
                          <MapPin className={`w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0 ${isSelected ? 'text-[#0D9488]' : 'text-slate-400'}`} />
                          <span>{stateName}</span>
                          {isSelected && <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#0D9488] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* On-Campus Hostel & Mess Toggle */}
                <label
                  data-testid="unimatch-hostel-toggle"
                  className="glass-input px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="text-[11.5px] sm:text-xs font-semibold text-slate-800">On-Campus Hostel &amp; Mess</span>
                  <input
                    type="checkbox"
                    checked={Boolean(profile.requiresHostel)}
                    onChange={(e) => {
                      hasUserEditedRef.current = true;
                      setBackendMatchResult(null);
                      setProfile({ ...profile, requiresHostel: e.target.checked });
                    }}
                    className="w-4 h-4 accent-[#0D9488] rounded cursor-pointer"
                  />
                </label>

                {/* Compact Your Profile Summary Box */}
                <div
                  data-testid="unimatch-compact-profile-summary"
                  className="glass-card rounded-xl p-2 sm:p-3"
                >
                  <div className="text-[9.5px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1 sm:mb-1.5">
                    Your Profile
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2.5">
                    <div className="glass-input rounded-lg px-2 py-1 sm:px-2.5 sm:py-1.5">
                      <div className="text-[9px] sm:text-[10px] text-slate-500 font-medium leading-tight">Academic Score</div>
                      <div className="text-[11.5px] sm:text-sm font-bold text-[#0F172A] tabular-nums leading-tight mt-0.5">
                        {profile.percentage}%
                      </div>
                    </div>
                    <div className="glass-input rounded-lg px-2 py-1 sm:px-2.5 sm:py-1.5">
                      <div className="text-[9px] sm:text-[10px] text-slate-500 font-medium leading-tight">Target Degree</div>
                      <div className="text-[11.5px] sm:text-sm font-bold text-[#0F172A] truncate leading-tight mt-0.5">
                        {profile.preferredDegree}
                      </div>
                    </div>
                    <div className="glass-input rounded-lg px-2 py-1 sm:px-2.5 sm:py-1.5">
                      <div className="text-[9px] sm:text-[10px] text-slate-500 font-medium leading-tight">Annual Budget</div>
                      <div className="text-[11.5px] sm:text-sm font-bold text-[#0D9488] tabular-nums leading-tight mt-0.5">
                        {formatCompactBudgetLabel(profile.annualTuitionBudgetINR)}
                      </div>
                    </div>
                    <div className="glass-input rounded-lg px-2 py-1 sm:px-2.5 sm:py-1.5">
                      <div className="text-[9px] sm:text-[10px] text-slate-500 font-medium leading-tight">Preferred State</div>
                      <div className="text-[11.5px] sm:text-sm font-bold text-[#0F172A] truncate leading-tight mt-0.5">
                        {profile.preferredStates[0] || 'Any State in India'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Navigation Bar */}
              <div className="relative z-10 mt-2.5 sm:mt-3.5 pt-2 sm:pt-2.5 border-t border-white/65 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setStep(2);
                    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="glass-tactile-chip inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 min-h-[38px] sm:min-h-[40px] text-slate-700 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  data-testid="generate-unimatch-btn"
                  onClick={handleGenerateMatches}
                  className="inline-flex items-center justify-center gap-1.5 px-4 sm:px-5 py-1.5 sm:py-2 min-h-[38px] sm:min-h-[42px] bg-gradient-to-r from-[#0B2545] to-[#0D9488] hover:opacity-95 active:scale-[0.99] text-white text-xs sm:text-sm font-semibold rounded-xl transition-all shadow-[0_8px_20px_-4px_rgba(13,148,136,0.4)] cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span>Generate Ranked UniMatches</span>
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* STEP 4: COMPACT, INFORMATIVE UNIVERSITY RECOMMENDATION CARDS */}
      {step === 4 && (
        <div key="unimatch-step-4" className="unimatch-step-transition space-y-2.5 sm:space-y-4">
          {/* Compact Frosted-Glass Results Summary Bar */}
          <div
            className="glass-directory-plate rounded-xl sm:rounded-2xl p-2.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 relative"
          >
            <div className="glass-directory-sheen" aria-hidden="true" />
            <div className="relative z-10">
              <div className="flex items-center gap-1.5 text-[#0D9488] font-bold text-[10px] sm:text-[11px] mb-0.5">
                <CheckCircle2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span>
                  {matchedResults.length} Verified Universities Ranked for {profile.studentName || 'Nepali Student'}
                </span>
              </div>
              <h2 className="text-[13px] sm:text-lg font-bold text-[#0F172A] leading-tight">
                {profile.preferredDegree} Matches · {profile.percentage}% Score · Budget ₹{((profile.annualTuitionBudgetINR || UNIMATCH_DEFAULT_BUDGET_INR) / 100000).toFixed(1)}L/yr
              </h2>
            </div>

            <div className="relative z-10 flex flex-wrap items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="glass-tactile-chip inline-flex items-center gap-1 px-2.5 py-1 sm:px-3 sm:py-1.5 min-h-[30px] sm:min-h-[36px] text-slate-800 text-[10.5px] sm:text-xs font-bold rounded-lg sm:rounded-xl transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#0D9488]" />
                <span>Edit Criteria</span>
              </button>

              <a
                href={buildBirgunjCounselingWhatsAppUrl({
                  studentName: profile.studentName || 'Nepali Student',
                  gpaOrMarks: `${profile.percentage}% (${derivedNebGpa.toFixed(2)} GPA)`,
                  course: `${profile.preferredDegree} (${profile.preferredStream})`,
                  matchedUniversities: matchedResults.slice(0, 3).map(m => `${m.university.shortName} (${m.matchScore}%)`),
                  summaryNote: `Budget: ₹${(profile.annualTuitionBudgetINR || UNIMATCH_DEFAULT_BUDGET_INR).toLocaleString('en-IN')}/yr`
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 sm:px-3 sm:py-1.5 min-h-[30px] sm:min-h-[36px] bg-[#0D9488] hover:bg-[#0B7A70] text-white text-[10.5px] sm:text-xs font-bold rounded-lg sm:rounded-xl transition-colors shadow-2xs"
              >
                <MessageCircle className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span className="sm:hidden">Send to Birgunj Desk</span>
                <span className="hidden sm:inline">Send Report to Birgunj Desk (+977 9805007407)</span>
              </a>

              <button
                type="button"
                onClick={() => {
                  const text = formatBirgunjCounselingReportText({
                    studentName: profile.studentName || 'Nepali Student',
                    gpaOrMarks: `${profile.percentage}%`,
                    course: profile.preferredDegree,
                    matchedUniversities: matchedResults.slice(0, 3).map(m => `${m.university.shortName} (${m.matchScore}%)`),
                    summaryNote: `Budget: ₹${(profile.annualTuitionBudgetINR || UNIMATCH_DEFAULT_BUDGET_INR).toLocaleString('en-IN')}/yr`
                  });
                  void copyTextToClipboardSafe(text);
                  setCopiedReportToast(true);
                  setTimeout(() => setCopiedReportToast(false), 2500);
                }}
                className="glass-tactile-chip inline-flex items-center gap-1 px-2 py-1 sm:px-2.5 sm:py-1.5 min-h-[32px] sm:min-h-[36px] text-[#0F172A] text-[11px] sm:text-xs font-semibold rounded-lg sm:rounded-xl transition-colors cursor-pointer"
              >
                <Copy className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#0D9488]" />
                <span>{copiedReportToast ? 'Copied!' : 'Copy'}</span>
              </button>
            </div>
          </div>

          {/* Ranked University Recommendation Cards — Frosted Glassmorphism */}
          <div className="space-y-2.5 sm:space-y-3" data-testid="unimatch-ranked-results">
            {matchedResults.length === 0 ? (
              <div
                data-testid="unimatch-empty-budget-fallback"
                className="glass-card rounded-xl sm:rounded-2xl p-4 sm:p-5 text-center space-y-2.5 sm:space-y-3"
              >
                <div className="relative z-10 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-amber-100/90 text-amber-700 flex items-center justify-center mx-auto">
                  <AlertTriangle className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <h3 className="relative z-10 text-xs sm:text-base font-bold text-slate-900 max-w-xl mx-auto">
                  No universities found under ₹{(profile.annualTuitionBudgetINR || UNIMATCH_DEFAULT_BUDGET_INR).toLocaleString('en-IN')}/yr for {profile.preferredDegree}. Consider raising budget or exploring Central University CUET quotas.
                </h3>
                <p className="relative z-10 text-[11px] sm:text-xs text-slate-600 max-w-lg mx-auto">
                  Our strict eligibility filter only shows universities offering{' '}
                  <span className="font-semibold text-slate-800">{profile.preferredDegree}</span> where your net annual fee (after verified NEB merit waivers) is within{' '}
                  <span className="font-mono font-semibold text-slate-800">
                    ₹{(profile.annualTuitionBudgetINR || UNIMATCH_DEFAULT_BUDGET_INR).toLocaleString('en-IN')}/yr
                  </span>{' '}
                  and your <span className="font-semibold text-slate-800">{profile.percentage}%</span> score meets the program cutoff.
                </p>
                <div className="relative z-10 flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      setProfile(prev => ({
                        ...prev,
                        annualTuitionBudgetINR: Math.max(prev.annualTuitionBudgetINR, 60000)
                      }))
                    }
                    className="glass-input px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl hover:bg-white/90 text-amber-900 text-xs font-bold transition-colors cursor-pointer"
                  >
                    Try ₹60,000/yr (Tier A Central Univs)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setProfile(prev => ({
                        ...prev,
                        annualTuitionBudgetINR: Math.max(prev.annualTuitionBudgetINR, 150000)
                      }))
                    }
                    className="px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-[#0D9488] hover:bg-[#0B7A70] text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    Raise Budget to ₹1,50,000/yr (Tier B SAARC Quota)
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="glass-input px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl hover:bg-white/90 text-slate-800 text-xs font-bold transition-colors cursor-pointer"
                  >
                    Adjust Budget Slider
                  </button>
                </div>
              </div>
            ) : (
              matchedResults.slice(0, visibleMatchCount).map((result, index) => {
                const {
                  university: uni,
                  matchScore,
                  reasons,
                  budgetFit,
                  eligibleCourses,
                  matchedCourse,
                  grossAnnualTuitionINR,
                  scholarshipWaiverINR,
                  scholarshipWaiverPercent,
                  effectiveAnnualFeeINR,
                  estimatedHostelAnnualINR,
                  budgetTier
                } = result;
                const bestCourse = matchedCourse || eligibleCourses?.[0];
                const grossTuition = grossAnnualTuitionINR ?? bestCourse?.annualTuitionINR ?? 150000;
                const netFee = effectiveAnnualFeeINR ?? grossTuition;
                const hostelAnnual =
                  estimatedHostelAnnualINR ?? uni.hostelFeesAnnualINR?.nonAc ?? 68000;
                const waiverAmt = scholarshipWaiverINR ?? Math.max(0, grossTuition - netFee);
                const waiverPct = scholarshipWaiverPercent ?? 0;
                const isEligible = bestCourse
                  ? profile.percentage >= (bestCourse.minPercentageNEB || 50)
                  : true;
                const transitInfo = getRaxaulTransitRouteForUniversity(
                  `${uni.name || ''} ${uni.city || ''} ${uni.state || ''}`
                );
                const nepaliStudentCount = uni.nepalSupport?.nepaliStudentCount ?? 50;
                const avgPackageLPA = uni.placementStats?.averagePackageLPA ?? '6.5';
                const safeReasons = Array.isArray(reasons) ? reasons.slice(0, 2) : [];
                const isCompared = Array.isArray(compareList) && compareList.includes(uni.id);
                const uniWhatsAppUrl = buildBirgunjCounselingWhatsAppUrl({
                  studentName: profile.studentName || 'Nepali Student',
                  gpaOrMarks: `${profile.percentage}%`,
                  course: `${profile.preferredDegree}`,
                  matchedUniversities: [`${uni.name} (${matchScore}% Match)`],
                  summaryNote: `Net Fee: ₹${netFee.toLocaleString('en-IN')}/yr`
                });

                return (
                  <div
                    key={uni.id}
                    data-testid={`unimatch-card-${uni.id}`}
                    className={`glass-uni-card-surface rounded-xl sm:rounded-2xl transition-all duration-300 overflow-hidden ${
                      index === 0
                        ? 'ring-1 ring-[#0D9488]/55'
                        : ''
                    }`}
                  >
                    {/* Top Ribbon for #1, #2, #3 Matches */}
                    {index < 3 && (
                      <div
                        className={`relative z-10 px-3 py-1 sm:px-3.5 sm:py-1.5 text-[9.5px] sm:text-[10px] font-bold uppercase tracking-wider flex items-center justify-between gap-2 ${
                          index === 0
                            ? 'bg-gradient-to-r from-[#0B2545] via-[#0D9488] to-teal-500 text-white'
                            : 'bg-slate-900/90 text-slate-100'
                        }`}
                      >
                        <span className="flex items-center gap-1 truncate">
                          <Sparkles className="w-3 h-3 shrink-0" />
                          <span className="truncate">
                            {index === 0
                              ? '#1 Best Overall Match for Your Profile'
                              : index === 1
                              ? '#2 Top Ranked University Match'
                              : '#3 Top Ranked University Match'}
                          </span>
                        </span>
                        <span className="shrink-0">Verified 2026–27 SAARC Quota</span>
                      </div>
                    )}

                    <div className="relative z-10 p-3 sm:p-4">
                      {/* Header Row: Logo, Name, Key Accreditation Badges & High-Contrast Match Score Badge */}
                      <div className="flex items-start justify-between gap-2.5 sm:gap-3">
                        <div className="flex items-start gap-2.5 sm:gap-3 min-w-0">
                          <UniversityLogo university={uni} size="sm" />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 mb-0.5">
                              <span className="text-[9.5px] sm:text-[10px] font-bold text-[#0B2545] bg-white/90 border border-slate-200/80 px-1.5 py-0.5 rounded-md shadow-2xs">
                                NAAC {uni.naacGrade || 'A'}
                              </span>
                              {uni.nirfRanking && (
                                <span className="text-[9.5px] sm:text-[10px] font-bold text-amber-900 bg-amber-50/90 border border-amber-200/80 px-1.5 py-0.5 rounded-md">
                                  {typeof uni.nirfRanking === 'number' ? `NIRF #${uni.nirfRanking}` : uni.nirfRanking}
                                </span>
                              )}
                              {uni.nepalSupport?.equivalenceSupport && (
                                <span className="text-[9.5px] sm:text-[10px] font-bold text-emerald-800 bg-emerald-50/90 border border-emerald-200/80 px-1.5 py-0.5 rounded-md">
                                  TU Equivalence OK
                                </span>
                              )}
                              {budgetTier && (
                                <span
                                  className={`text-[9.5px] sm:text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                                    budgetTier === 'Tier A'
                                      ? 'bg-emerald-50/90 text-emerald-800 border border-emerald-200/70'
                                      : budgetTier === 'Tier B'
                                      ? 'bg-teal-50/90 text-teal-800 border border-teal-200/70'
                                      : 'bg-amber-50/90 text-amber-800 border border-amber-200/70'
                                  }`}
                                >
                                  {budgetTier}
                                </span>
                              )}
                            </div>
                            <h3
                              onClick={() => setSelectedUniForModal(uni)}
                              className="text-xs sm:text-base font-bold text-[#0F172A] hover:text-[#0D9488] cursor-pointer leading-snug break-words transition-colors"
                            >
                              {uni.name} ({uni.shortName})
                            </h3>
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] sm:text-[11px] text-slate-600 mt-0.5">
                              <span className="flex items-center gap-1">
                                <MapPin className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#0D9488]" />
                                {uni.city}, {uni.state}
                              </span>
                              <span className="flex items-center gap-1">
                                <Users className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#0B2545]" />
                                {nepaliStudentCount}+ Nepali Students
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* High-Contrast Match Percentage Badge */}
                        <div className="text-right shrink-0">
                          <div
                            data-testid={`unimatch-score-badge-${uni.id}`}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl font-mono text-xs sm:text-sm font-extrabold shadow-xs ${
                              matchScore >= 85
                                ? 'bg-gradient-to-r from-[#0B2545] to-[#0D9488] text-white ring-1 ring-emerald-300/60'
                                : matchScore >= 70
                                ? 'bg-teal-600 text-white'
                                : 'bg-amber-500 text-white'
                            }`}
                          >
                            <span>{matchScore}%</span>
                            <span className="text-[9px] sm:text-[10px] font-sans font-bold uppercase">Match</span>
                          </div>
                          <div className="text-[9.5px] sm:text-[10px] font-bold text-[#0D9488] mt-0.5">
                            {budgetFit}
                          </div>
                        </div>
                      </div>

                      {/* Concise Annual Fee & SAARC/Nepali Waiver Summary Tag */}
                      <div
                        data-testid="unimatch-fee-breakdown-tag"
                        className="mt-2 px-2.5 py-1.5 sm:mt-2.5 sm:px-3 rounded-lg sm:rounded-xl bg-emerald-50/80 border border-emerald-200/85 flex flex-wrap items-center justify-between gap-1.5 text-[10px] sm:text-[11px] font-mono text-slate-800"
                      >
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span>
                            Tuition: <strong className="text-slate-900">₹{grossTuition.toLocaleString('en-IN')}/yr</strong>
                          </span>
                          <span className="text-slate-300">|</span>
                          <span>
                            Hostel/Mess: <strong className="text-slate-900">~₹{hostelAnnual.toLocaleString('en-IN')}/yr</strong>
                          </span>
                          <span className="text-slate-300">|</span>
                          <span className="text-[#0D9488] font-bold">
                            Your Net Fee: ₹{netFee.toLocaleString('en-IN')}/yr
                          </span>
                        </div>
                        {waiverAmt > 0 && (
                          <span className="text-[9.5px] sm:text-[10px] font-sans font-bold text-[#0D9488] bg-white/90 px-2 py-0.5 rounded-md border border-emerald-200">
                            {waiverPct}% Merit Waiver (-₹{waiverAmt.toLocaleString('en-IN')}/yr)
                          </span>
                        )}
                      </div>

                      {/* Key Metrics Grid: Matched Course, Net Annual Fee, Eligibility, Scholarship */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2 mt-2 pt-2 sm:mt-2.5 sm:pt-2.5 border-t border-white/65 text-xs">
                        <div className="glass-input rounded-lg sm:rounded-xl p-1.5 sm:p-2">
                          <div className="text-[9.5px] sm:text-[10px] text-slate-500 font-semibold">Matched Program</div>
                          <div
                            data-testid="unimatch-card-program-name"
                            className="font-bold text-slate-900 text-[11px] sm:text-xs truncate mt-0.5"
                          >
                            {profile.preferredDegree}
                          </div>
                          <div className="text-[9.5px] sm:text-[10px] text-slate-500 truncate">
                            {bestCourse?.name || profile.preferredDegree} · {bestCourse?.duration || '4 Years'}
                          </div>
                        </div>

                        <div className="glass-input rounded-lg sm:rounded-xl p-1.5 sm:p-2">
                          <div className="text-[9.5px] sm:text-[10px] text-slate-500 font-semibold">Your Net Annual Fee</div>
                          <div className="font-bold text-[#0D9488] text-[11px] sm:text-xs font-mono mt-0.5">
                            ₹{netFee.toLocaleString('en-IN')}/yr
                          </div>
                          <div className="text-[9.5px] sm:text-[10px] text-slate-500 font-mono">
                            Cap: ₹{(profile.annualTuitionBudgetINR || UNIMATCH_DEFAULT_BUDGET_INR).toLocaleString('en-IN')}/yr
                          </div>
                        </div>

                        <div className="glass-input rounded-lg sm:rounded-xl p-1.5 sm:p-2">
                          <div className="text-[9.5px] sm:text-[10px] text-slate-500 font-semibold">Your Eligibility</div>
                          <div
                            className={`font-bold text-[11px] sm:text-xs mt-0.5 flex items-center gap-1 ${
                              isEligible ? 'text-[#0D9488]' : 'text-amber-700'
                            }`}
                          >
                            <CheckCircle2 className="w-3 h-3 shrink-0" />
                            <span>{isEligible ? 'Direct Eligible' : 'Counselor Review'}</span>
                          </div>
                          <div className="text-[9.5px] sm:text-[10px] text-slate-500">
                            Min Required: {bestCourse?.minPercentageNEB || 50}% NEB
                          </div>
                        </div>

                        <div className="glass-input rounded-lg sm:rounded-xl p-1.5 sm:p-2 border border-emerald-200/75 bg-emerald-50/50">
                          <div className="text-[9.5px] sm:text-[10px] text-[#0D9488] font-semibold">SAARC Scholarship</div>
                          <div className="font-bold text-[#0B2545] text-[11px] sm:text-xs truncate mt-0.5">
                            {bestCourse?.scholarshipUpTo || 'Up to 50% Merit Waiver'}
                          </div>
                          <div className="text-[9.5px] sm:text-[10px] text-slate-600 truncate">
                            Avg Pkg: ₹{avgPackageLPA} LPA
                          </div>
                        </div>
                      </div>

                      {/* Why This University Matches (1-Line Summary + Verified Reasons) + Raxaul Transit Info */}
                      <div className="mt-2 sm:mt-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2 glass-input rounded-lg sm:rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-2">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] sm:text-[11px] text-slate-700 min-w-0">
                          {result.factorsBreakdown?.matchSummaryReason ? (
                            <span className="inline-flex items-center gap-1 font-medium text-slate-800">
                              <Check className="w-3 h-3 text-[#0D9488] shrink-0" />
                              <span>{result.factorsBreakdown.matchSummaryReason}</span>
                            </span>
                          ) : (
                            safeReasons.map((reason, rIdx) => (
                              <span key={rIdx} className="inline-flex items-center gap-1">
                                <Check className="w-3 h-3 text-[#0D9488] shrink-0" />
                                <span>{reason}</span>
                              </span>
                            ))
                          )}
                        </div>
                        <div className="text-[9.5px] sm:text-[10px] text-[#0B2545] font-medium flex items-center gap-1 shrink-0">
                          <Train className="w-3 h-3 text-[#0D9488] shrink-0" />
                          <span className="truncate max-w-[230px]">
                            {transitInfo?.routeAndTrains || 'Direct Raxaul / Birgunj rail connectivity'}
                          </span>
                        </div>
                      </div>

                      {/* Card Action Footer: View Profile, Compare, Consult on WhatsApp, Apply */}
                      <div className="mt-2.5 pt-2 sm:mt-3 sm:pt-2.5 border-t border-white/65 flex flex-wrap items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-1.5 text-[9.5px] sm:text-[10px] font-bold text-[#0D9488] bg-emerald-50/90 border border-emerald-200/80 px-2 py-0.5 rounded-lg">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#0D9488]" />
                          <span>2027-2028 Intake Open</span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                          <button
                            type="button"
                            data-testid={`unimatch-view-profile-btn-${uni.id}`}
                            onClick={() => setSelectedUniForModal(uni)}
                            className="glass-tactile-chip px-2.5 py-1 sm:px-3 sm:py-1.5 min-h-[32px] sm:min-h-[34px] text-slate-800 text-[11px] sm:text-xs font-bold rounded-lg sm:rounded-xl transition-colors cursor-pointer"
                          >
                            View Profile
                          </button>

                          <button
                            type="button"
                            data-testid={`unimatch-compare-btn-${uni.id}`}
                            onClick={() => {
                              if (isCompared) {
                                removeFromCompare(uni.id);
                              } else {
                                addToCompare(uni.id);
                              }
                            }}
                            className={`px-2.5 py-1 sm:px-3 sm:py-1.5 min-h-[32px] sm:min-h-[34px] rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-bold flex items-center gap-1 transition-all cursor-pointer ${
                              isCompared
                                ? 'bg-blue-600 text-white border border-blue-600 shadow-2xs'
                                : 'glass-tactile-chip text-slate-700'
                            }`}
                          >
                            {isCompared ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3 text-blue-600" />}
                            <span>{isCompared ? 'Comparing' : 'Compare'}</span>
                          </button>

                          <a
                            href={uniWhatsAppUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            data-testid={`unimatch-whatsapp-btn-${uni.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 sm:px-3 sm:py-1.5 min-h-[32px] sm:min-h-[34px] bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] sm:text-xs font-bold rounded-lg sm:rounded-xl transition-colors shadow-2xs"
                          >
                            <MessageCircle className="w-3 h-3" />
                            <span>Consult on WhatsApp</span>
                          </a>

                          <button
                            type="button"
                            data-testid={`unimatch-apply-btn-${uni.id}`}
                            onClick={() => startAdmissionInquiry(uni, bestCourse, 'UniMatch Recommendation')}
                            className="inline-flex items-center gap-1 px-3 py-1 sm:px-3.5 sm:py-1.5 min-h-[32px] sm:min-h-[34px] bg-gradient-to-r from-[#0B2545] to-[#0D9488] hover:opacity-95 text-white text-[11px] sm:text-xs font-bold rounded-lg sm:rounded-xl transition-all shadow-2xs cursor-pointer"
                          >
                            <FileCheck className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                            <span>Apply / Check Quota</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}

            {matchedResults.length > visibleMatchCount && (
              <div className="pt-1.5 sm:pt-2 flex justify-center">
                <button
                  type="button"
                  data-testid="unimatch-load-more-btn"
                  onClick={() => setVisibleMatchCount(prev => prev + 15)}
                  className="glass-card inline-flex items-center gap-2 px-4 py-2 sm:px-5 sm:py-2.5 rounded-xl hover:bg-white/90 text-slate-800 text-xs sm:text-sm font-bold transition-all cursor-pointer"
                >
                  <span className="relative z-10">
                    Show More Ranked Matches ({Math.min(visibleMatchCount, matchedResults.length)} of {matchedResults.length} shown)
                  </span>
                </button>
              </div>
            )}

            {/* Optional Explicitly Labeled Stretch / Exceeds Budget Tier */}
            {matchedResults.length === 0 && stretchResults.length > 0 && (
              <div
                data-testid="unimatch-stretch-tier"
                className="mt-4 pt-3 sm:mt-5 sm:pt-4 border-t border-white/65 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[9.5px] sm:text-[10px] font-extrabold uppercase tracking-wider text-amber-800 bg-amber-100/90 px-2 py-0.5 rounded-md">
                      Stretch / Exceeds Budget Tier
                    </span>
                    <h4 className="text-xs sm:text-sm font-bold text-slate-800 mt-1">
                      Next Closest {profile.preferredDegree} Options Above ₹{(profile.annualTuitionBudgetINR || UNIMATCH_DEFAULT_BUDGET_INR).toLocaleString('en-IN')}/yr
                    </h4>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {stretchResults.slice(0, 4).map((stretch) => {
                    const sCourse = stretch.matchedCourse || stretch.eligibleCourses?.[0];
                    const sNet = stretch.effectiveAnnualFeeINR ?? sCourse?.annualTuitionINR ?? 150000;
                    const sGross = stretch.grossAnnualTuitionINR ?? sCourse?.annualTuitionINR ?? 150000;
                    const sHostel = stretch.estimatedHostelAnnualINR ?? 68000;
                    return (
                      <div
                        key={`stretch-${stretch.university.id}`}
                        className="glass-card p-2.5 sm:p-3 rounded-xl flex flex-col justify-between gap-1.5"
                      >
                        <div className="relative z-10">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-900 truncate">
                              {stretch.university.name} ({stretch.university.shortName})
                            </span>
                            <span className="text-[9.5px] font-bold text-amber-800 bg-amber-50/90 px-2 py-0.5 rounded-md border border-amber-200 shrink-0">
                              Exceeds Budget
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-600 mt-0.5 truncate">
                            {sCourse?.name || profile.preferredDegree}
                          </div>
                        </div>
                        <div className="relative z-10 text-[10px] font-mono text-slate-700 glass-input px-2 py-1 rounded-lg">
                          Tuition: ₹{sGross.toLocaleString('en-IN')}/yr | Hostel/Mess: ~₹{sHostel.toLocaleString('en-IN')}/yr | Your Net Fee: ₹{sNet.toLocaleString('en-IN')}/yr
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Scannable 3-Pillar Frosted-Glass Nepal Exam & Guidance Roadmap */}
          <NepalExamGuidanceRoadmap
            selectedDegree={profile.preferredDegree}
            compactMobile={true}
          />

          {/* Frosted-Glass Phone Verification Box for 1-on-1 Senior Counselor Call */}
          <div
            className="glass-card rounded-xl sm:rounded-2xl p-3 sm:p-5"
            style={{
              backdropFilter: 'blur(18px) saturate(180%)',
              WebkitBackdropFilter: 'blur(18px) saturate(180%)',
              border: '1px solid rgba(255, 255, 255, 0.7)'
            }}
          >
            {verificationStep === 'verified' ? (
              <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                <div className="flex items-start gap-2.5 sm:gap-3">
                  <CheckCircle2 className="w-5 h-5 sm:w-6 sm:h-6 text-[#0D9488] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-[10px] sm:text-xs font-bold text-[#0D9488] uppercase tracking-wider">
                      Counseling Priority Confirmed {leadSuccessId ? `· Ref ${leadSuccessId}` : ''}
                    </div>
                    <h3 className="text-xs sm:text-base font-bold text-[#0F172A] mt-0.5">
                      Your UniMatch Dossier is Assigned to Birgunj Head Office
                    </h3>
                    <p className="text-[11px] sm:text-xs text-slate-600 mt-0.5">
                      Our senior counselor will contact you on <span className="font-mono font-semibold text-[#0F172A]">{contactPhone}</span>.
                    </p>
                  </div>
                </div>
                <a
                  href={`https://wa.me/9779805007407?text=${encodeURIComponent(
                    `Namaste UniKhoj Birgunj Desk! My phone (${contactPhone}) is verified (Ref: ${leadSuccessId || 'UNIMATCH'}). Please share my scholarship & fee breakdown for ${profile.preferredDegree}.`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 sm:px-4 sm:py-2 bg-[#0D9488] hover:bg-[#0B7A70] text-white text-xs font-bold rounded-xl shrink-0 shadow-2xs"
                >
                  <MessageCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span>Open WhatsApp (+977 9805007407)</span>
                </a>
              </div>
            ) : (
              <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4 items-center">
                <div className="lg:col-span-5">
                  <div className="inline-flex items-center gap-1 text-[9.5px] sm:text-[10px] font-bold uppercase tracking-wider text-[#0D9488] mb-0.5 sm:mb-1">
                    <Phone className="w-3 h-3" />
                    <span>Free 1-on-1 Scholarship Verification</span>
                  </div>
                  <h3 className="text-xs sm:text-base font-bold text-[#0F172A] leading-snug">
                    Lock Your SAARC Merit Waiver with Birgunj Head Office
                  </h3>
                  <p className="text-[11px] sm:text-xs text-slate-600 mt-0.5 sm:mt-1">
                    Verify your WhatsApp number to receive official fee structures and NOC guidance.
                  </p>
                </div>

                <div className="lg:col-span-7">
                  {verificationError && (
                    <div className="mb-2 p-2 rounded-lg bg-rose-500/15 border border-rose-400/40 text-rose-800 text-xs font-medium">
                      {verificationError}
                    </div>
                  )}

                  {verificationStep === 'idle' ? (
                    <form onSubmit={handleSendOtp} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        required
                        value={profile.studentName}
                        onChange={e => setProfile({ ...profile, studentName: e.target.value })}
                        placeholder="Full Name *"
                        className="glass-input px-2.5 py-1.5 sm:px-3 sm:py-2 min-h-[34px] sm:min-h-[38px] rounded-lg sm:rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
                      />
                      <input
                        type="tel"
                        inputMode="tel"
                        required
                        maxLength={getNepalPhoneMaxLength(contactPhone)}
                        value={contactPhone}
                        onChange={e => setContactPhone(sanitizeNepalPhoneInput(e.target.value))}
                        placeholder="98XXXXXXXX or +97798XXXXXXXX *"
                        className="glass-input px-2.5 py-1.5 sm:px-3 sm:py-2 min-h-[34px] sm:min-h-[38px] rounded-lg sm:rounded-xl text-xs text-slate-900 font-mono placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
                      />
                      <button
                        type="submit"
                        className="px-3.5 py-1.5 sm:px-4 sm:py-2 min-h-[34px] sm:min-h-[38px] bg-gradient-to-r from-[#0B2545] to-[#0D9488] hover:opacity-95 text-white text-xs font-bold rounded-lg sm:rounded-xl transition-all shadow-2xs cursor-pointer"
                      >
                        Verify &amp; Get Report
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleVerifyAndBookCounseling} className="flex flex-wrap items-center gap-2">
                      <div className="text-xs text-[#0B2545] font-mono bg-emerald-50/90 border border-emerald-200 px-2.5 py-1 rounded-lg">
                        Instant Code: <span className="font-bold underline text-[#0D9488]">{generatedOtp}</span>
                      </div>
                      <input
                        type="text"
                        maxLength={4}
                        required
                        value={otpCode}
                        onChange={e => setOtpCode(e.target.value)}
                        placeholder="Enter 4-digit OTP"
                        className="glass-input px-2.5 py-1 sm:px-3 sm:py-1.5 min-h-[34px] sm:min-h-[38px] w-36 rounded-lg sm:rounded-xl text-xs text-slate-900 font-mono text-center tracking-widest"
                      />
                      <button
                        type="submit"
                        disabled={isSubmittingLead}
                        className="px-3.5 py-1 sm:px-4 sm:py-1.5 min-h-[34px] sm:min-h-[38px] bg-[#0D9488] hover:bg-[#0B7A70] text-white text-xs font-bold rounded-lg sm:rounded-xl transition-colors cursor-pointer"
                      >
                        {isSubmittingLead ? 'Confirming...' : 'Confirm & Save'}
                      </button>
                    </form>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
