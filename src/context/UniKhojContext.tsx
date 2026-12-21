import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { getBehaviorSessionId, stitchBehaviorIdentity, trackLeadSubmit } from '../services/behaviorTracker.ts';
import { shouldSkipThrottledFetch } from '../utils/resilience.ts';
import { 
  University, 
  Scholarship, 
  SeniorMentor, 
  QuestionAnswer, 
  UserAccount, 
  AdmissionInquiry, 
  UniMatchProfile,
  UniversityCourse,
  StoryItem,
  UniMatchRuleConfig,
  WebsiteContentConfig
} from '../types/index.ts';
import type { StudentLead } from '../types/index.ts';
import { 
  BUSINESS_CONFIG, 
  DEFAULT_NEW_STUDENT_PHONE, 
  DEFAULT_EXISTING_STUDENT_PHONE, 
  DEFAULT_OFFICIAL_EMAIL 
} from '../config/business.ts';
import { getVisitorSessionId, trackStudentActivity } from '../utils/activityTracker.ts';
import { 
  INITIAL_UNIVERSITIES, 
  INITIAL_SCHOLARSHIPS, 
  INITIAL_MENTORS, 
  INITIAL_COMMUNITY_QA
} from '../data/mockData.ts';
import { INTERNATIONAL_UNIVERSITIES } from '../data/internationalUniversities.ts';

const COMBINED_SEED_UNIVERSITIES: University[] = [
  ...INITIAL_UNIVERSITIES,
  ...INTERNATIONAL_UNIVERSITIES
];
import {
  clearAllUserBrowserStorage,
  isRecordOwnedByUser,
  readScopedUserCache,
  writeScopedUserCache
} from '../utils/userDataIsolation.ts';
import { INITIAL_STORIES } from '../data/stories.ts';
import { normalizeStoryItem } from '../utils/liveStoryController.ts';
import { supabase } from '../services/supabaseClient.ts';
import {
  authService,
  mapSupabaseUserToUserAccount,
  catalogService,
  inquiryService,
  studentService,
  onlineAdmissionService,
  studentConnectService
} from '../services/supabaseService.ts';
import {
  isStudentProfileComplete,
  buildCareerAdviceWhatsAppUrl,
  buildCareerAdviceLeadPayloads,
  CAREER_ADVICE_NOTIFICATION_EMAIL
} from '../utils/careerAdviceFlow.ts';
import {
  mergeLeadAndStudentProfile,
  upsertDeduplicatedStudentLead
} from '../utils/authValidation.ts';
import {
  doesInquiryBelongToUser,
  getUserTrackedApplications,
  isLegacyMockInquiry
} from '../utils/applicationTrackingSync.ts';
import {
  saveUserUniMatchDefaults,
  loadUserUniMatchDefaults
} from '../utils/unimatchPersistence.ts';
import {
  filterPublishedRecords,
  getCanonicalUniversityInstitutionKey,
  normalizePublishStatus,
  reconcileInitialCatalogWithDeletions
} from '../utils/platformEnhancements.ts';
import { DEFAULT_UNIMATCH_RULES, sortUniversitiesByNirfRanking } from '../utils/matching.ts';
import { runWithDelayedLoader, HEAVY_TASK_LOADER_THRESHOLD_MS } from '../utils/performanceOptimization.ts';
import {
  GLOBAL_TAB_RESET_EVENT,
  resolveNavTabAction,
  shouldPushHistoryForTabClick,
  type PendingAuthAction
} from '../utils/navigationReset.ts';
import {
  filterActivePublicMentors,
  isLegacySeededMentorId,
  applyUniversityQuickToggle,
  applyCourseMutationToUniversities,
  sanitizeSafeUrl,
  type StandaloneCourseRecord
} from '../utils/adminControlCenter.ts';
import type { AdminRole } from '../components/admin/types.ts';

const MERGED_SESSION_CACHE_KEY = 'unikhoj_merged_universities_session_v4';
let memoryMergedCatalog: University[] | null = null;

export type NavigationTab = 
  | 'home' 
  | 'universities' 
  | 'compare' 
  | 'scholarships' 
  | 'unimatch' 
  | 'connect' 
  | 'admission' 
  | 'about'
  | 'dashboard' 
  | 'admin'
  | 'not-found';

export const DEFAULT_WEBSITE_CONTENT: WebsiteContentConfig = {
  aiWelcomeMessage: `Namaste Sathi 👋 Welcome to **UniKhoj AI** — Senior Education Counselor at **Birgunj Head Office (+977 9805007407)**!\nType in **English, Hindi, Hinglish, or Nepali** for 100% verified guidance on:\n\n• **NEB (+2) GPA to Indian % & SAARC Scholarships** (A+ 90%+ up to 100% Waiver at VIT, SRM, Manipal, LPU, Sharda, CU)\n• **Nepal Council Recognition & NOC Guardrail** (**NEC, NMC, NPC, NNC/NHPC** & **noc.moest.gov.np**)\n• **COMPEX (Embassy of India) & ICCR (₹18,000–₹25,000/mo Stipend)**\n• **Official Fee Guidance**, **Nepal SBI / Everest / Nabil Bank Wire**, & **Raxaul Direct Trains (15273 / 14007)**`,
  aiApprovedGuidanceNotes: [
    'Always verify Nepal Engineering Council (NEC), NMC, NPC, or NNC recognition before paying admission deposits.',
    'Nepali citizens do not need a passport/visa for land/rail transit via Birgunj-Raxaul; carry original Nepali Citizenship Certificate (Nagarikta).',
    'Official fee transfers must be made via Nepal SBI, Everest, or Nabil Bank to the university institutional bank account after obtaining MoEST NOC (noc.moest.gov.np).'
  ],
  aiAssistantEnabled: true,
  aiRagEnabled: true,
  aiFeeCalculatorEnabled: true,
  aiModel: 'gemini-4-hydrogen',
  announcementBannerText: '2026–27 SAARC Merit & Embassy COMPEX Scholarship Guidance Desk Open at Birgunj Head Office (+977 9805007407)',
  announcementBannerActive: true,
  heroTagline: 'One Dream | One Journey | One Khoj',
  supportOfficeHours: 'Sun – Fri: 9:00 AM – 6:00 PM NPT (Birgunj Head Office)',
  faqs: [
    {
      id: 'faq-1',
      question: 'Do Nepali students need a passport or visa to study in India?',
      answer: 'Under the 1950 Indo-Nepal Treaty, Nepali citizens do not require a visa to study in India. For land/rail entry via Birgunj-Raxaul, an original Nepali Citizenship Certificate (Nagarikta) is valid; for air travel, a valid Passport or Voter ID is required.',
      category: 'Border & Transit'
    },
    {
      id: 'faq-2',
      question: 'When is the MoEST No Objection Certificate (NOC) mandatory?',
      answer: 'An official NOC from noc.moest.gov.np (Sanothimi, Bhaktapur) is mandatory before remitting tuition fees in INR via Nepali commercial banks and for sitting in Nepal Council licensing exams (NEC, NMC, NPC, NNC).',
      category: 'Equivalence & NOC'
    },
    {
      id: 'faq-3',
      question: 'How is NEB (+2) GPA converted to Indian percentage for scholarships?',
      answer: 'Most Indian universities convert NEB 4.0 scale GPA as: A+ (3.61–4.00) = 90%+ (eligible for 50%–100% SAARC scholarship), A (3.21–3.60) = 80%–89% (35%–50% scholarship), and B+ (2.81–3.20) = 70%–79% (25%–35% scholarship).',
      category: 'Scholarships'
    }
  ]
};

export interface AdminAuditEntry {
  id: string;
  action: string;
  details: string;
  actor: string;
  timestamp: string;
}

interface UniKhojContextType {
  businessConfig: typeof BUSINESS_CONFIG;
  studentLeads: StudentLead[];
  submitLeadInquiry: (leadData: Partial<StudentLead>) => Promise<{
    success: boolean;
    leadId?: string;
    lead?: StudentLead;
    error?: string;
    duplicate?: boolean;
    existingLead?: any;
    emailDelivered?: boolean;
    message?: string;
  }>;
  adminToken: string | null;
  ensureOwnerSession: () => Promise<string | null>;
  refreshCatalogFromBackend: () => Promise<void>;
  adminRole: AdminRole;
  adminActorName: string;
  setAdminRole: (role: AdminRole) => void;
  adminLogin: (email: string, pass: string, role?: AdminRole, actorName?: string) => Promise<{ success: boolean; error?: string }>;
  adminLogout: () => void;
  clearUserSessionState: () => void;
  fetchAdminLeads: (filters?: { status?: string; category?: string; search?: string }) => Promise<void>;
  fetchAdminStudents: () => Promise<void>;
  updateLeadStatus: (
    leadId: string,
    status: any,
    notes?: string,
    assignedStaff?: string,
    followUpDate?: string,
    extra?: { contactStatus?: string; verificationStatus?: string }
  ) => Promise<boolean>;
  retryLeadEmail: (leadId: string) => Promise<{ success: boolean; message: string }>;
  exportLeadsCsv: () => Promise<void>;
  universities: University[];
  allUniversities: University[];
  courses: StandaloneCourseRecord[];
  scholarships: Scholarship[];
  allScholarships: Scholarship[];
  uniMatchConfig: UniMatchRuleConfig;
  updateUniMatchConfig: (cfg: UniMatchRuleConfig) => void;
  websiteContent: WebsiteContentConfig;
  updateWebsiteContent: (cfg: WebsiteContentConfig) => void;
  registeredStudents: UserAccount[];
  adminAuditLogs: AdminAuditEntry[];
  recordAdminAudit: (action: string, details: string) => void;
  mentors: SeniorMentor[];
  allMentors: SeniorMentor[];
  addMentor: (mentor: SeniorMentor) => void;
  updateMentor: (mentor: SeniorMentor) => void;
  toggleMentorActive: (id: string, nextActive?: boolean) => void;
  deleteMentor: (id: string) => void;
  questions: QuestionAnswer[];
  currency: 'INR' | 'NPR';
  setCurrency: (c: 'INR' | 'NPR') => void;
  currentUser: UserAccount | null;
  setCurrentUser: React.Dispatch<React.SetStateAction<UserAccount | null>>;
  isAdmin: boolean;
  toggleAdminMode: (stayOnPage?: boolean) => void;
  whatsappConfig: {
    newStudentPhone: string;
    existingStudentPhone: string;
    officialEmail: string;
  };
  updateWhatsappConfig: (cfg: { newStudentPhone: string; existingStudentPhone: string; officialEmail?: string }) => void;
  resetWhatsappConfig: () => void;
  stories: StoryItem[];
  storiesLoaded: boolean;
  refreshStories: () => Promise<StoryItem[]>;
  addStory: (story: StoryItem) => Promise<{ success: boolean; error?: string }>;
  updateStory: (story: StoryItem) => Promise<{ success: boolean; error?: string }>;
  deleteStory: (id: string) => Promise<{ success: boolean; error?: string }>;
  compareList: string[];
  addToCompare: (id: string) => boolean;
  removeFromCompare: (id: string) => void;
  clearCompare: () => void;
  savedUniversities: string[];
  toggleSaveUniversity: (id: string) => void;
  savedScholarships: string[];
  toggleSaveScholarship: (id: string) => void;
  activeTab: NavigationTab;
  isTabTransitioning: boolean;
  tabResetKeys: Partial<Record<NavigationTab, number>>;
  setActiveTab: (tab: NavigationTab, updateUrl?: boolean) => void;
  handleNavTabClick: (tab: NavigationTab, updateUrl?: boolean) => void;
  resetTabToRoot: (tab: NavigationTab) => void;
  navigateToHome: () => void;
  pendingAuthAction: PendingAuthAction;
  setPendingAuthAction: (action: PendingAuthAction) => void;
  clearPendingAuthAction: () => void;
  currentPath: string;
  selectedUniForModal: University | null;
  setSelectedUniForModal: (u: University | null) => void;
  selectedScholarshipForModal: Scholarship | null;
  setSelectedScholarshipForModal: (s: Scholarship | null) => void;
  inquiryPreselected: { uni: University | null; course: UniversityCourse | null };
  admissionViewMode: 'new' | 'tracking';
  setAdmissionViewMode: (mode: 'new' | 'tracking') => void;
  openOnlineAdmissionTracker: () => void;
  startAdmissionInquiry: (uni?: University, course?: UniversityCourse, source?: string) => void;
  submitInquiry: (inquiry: Omit<AdmissionInquiry, 'id' | 'createdAt' | 'updatedAt' | 'missingDocumentsCount'> & { id?: string }) => AdmissionInquiry;
  updateInquiryStatus: (inquiryId: string, status: any, notes?: string) => void;
  deleteInquiry: (inquiryId: string) => void;
  uploadDocumentToInquiry: (inquiryId: string, docId: string, fileData: { fileName: string; fileSize: string }) => void;
  saveUniMatchProfile: (profile: UniMatchProfile, targetUser?: UserAccount | null) => void;
  addUniversity: (uni: University) => void;
  updateUniversity: (uni: University) => void;
  toggleUniversityFeatured: (id: string, nextFeatured?: boolean) => void;
  toggleUniversityPublic: (id: string, nextStatus?: University['publishStatus']) => void;
  deleteUniversity: (id: string) => void;
  addCourse: (course: StandaloneCourseRecord) => Promise<void>;
  updateCourse: (course: StandaloneCourseRecord & { previousUniversityId?: string }) => Promise<void>;
  deleteCourse: (courseId: string, universityId: string) => Promise<void>;
  addScholarship: (sch: Scholarship) => void;
  updateScholarship: (sch: Scholarship) => void;
  deleteScholarship: (id: string) => void;
  addQuestion: (question: string, category: any, askedBy: string) => void;
  addAnswer: (questionId: string, answerText: string, mentorName?: string) => void;
  resetToSampleData: () => void;
  allInquiries: AdmissionInquiry[];
  userApplications: AdmissionInquiry[];
  admissionInquiryState: {
    isOpen: boolean;
    mode: 'admission' | 'free_advice';
    targetUniversity: string;
    targetUniversityId?: string;
    targetCountryCode?: string;
    targetCountryName?: string;
    targetCourse?: string;
    sourceFeature: string;
  };
  openAdmissionInquiry: (
    targetUniversity: string,
    sourceFeature?: string,
    targetCourse?: string,
    meta?: { universityId?: string; countryCode?: string; countryName?: string }
  ) => void;
  openFreeAdviceModal: (sourceFeature?: string) => void;
  closeAdmissionInquiry: () => void;
  executeCareerAdviceWithProfile: (user: UserAccount, sourceLabel?: string) => Promise<{
    leadId: string;
    whatsappUrl: string;
  }>;
  careerAdviceDispatch: {
    isOpen: boolean;
    whatsappUrl: string;
    leadId: string;
    studentName: string;
    phone: string;
    email: string;
    address: string;
    qualification: string;
    courseInterest: string;
    notifiedEmail: string;
  } | null;
  dismissCareerAdviceDispatch: () => void;
  isPasswordRecoveryMode: boolean;
  setIsPasswordRecoveryMode: (val: boolean) => void;
}

const UniKhojContext = createContext<UniKhojContextType | undefined>(undefined);

const STORAGE_KEYS = {
  UNIVERSITIES: 'unikhoj_universities_v2',
  FEATURED_UNIVERSITIES: 'unikhoj_featured_universities_v1',
  DELETED_UNIVERSITIES: 'unikhoj_deleted_universities_v1',
  SCHOLARSHIPS: 'unikhoj_scholarships_v3',
  DELETED_SCHOLARSHIPS: 'unikhoj_deleted_scholarships_v1',
  UNIMATCH_CONFIG: 'unikhoj_unimatch_config_v1',
  WEBSITE_CONTENT: 'unikhoj_website_content_v1',
  ADMIN_ROLE: 'unikhoj_admin_role_v1',
  ADMIN_ACTOR: 'unikhoj_admin_actor_v1',
  ADMIN_AUDIT: 'unikhoj_admin_audit_v1',
  MENTORS: 'unikhoj_mentors_v1',
  QUESTIONS: 'unikhoj_questions_v1',
  USER: 'unikhoj_auth_user_v2',
  CURRENCY: 'unikhoj_currency_v1',
  COMPARE: 'unikhoj_compare_user_v3',
  ALL_INQUIRIES: 'unikhoj_all_inquiries_v3',
  STORIES: 'unikhoj_stories_v3',
  WHATSAPP_CONFIG: 'unikhoj_whatsapp_config_v1'
};

function getUserCompareStorageKey(user: UserAccount | null | undefined): string {
  const userIdent = (user?.id || user?.email || '').trim().toLowerCase();
  if (!userIdent) {
    return `${STORAGE_KEYS.COMPARE}_guest`;
  }
  return `${STORAGE_KEYS.COMPARE}_${userIdent.replace(/[^a-z0-9._-]/g, '_')}`;
}

function readUserCompareList(user: UserAccount | null | undefined): string[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    // Clean up legacy global default compare list if present
    localStorage.removeItem('unikhoj_compare_v2');
    const key = getUserCompareStorageKey(user);
    const saved = localStorage.getItem(key);
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

interface FeaturedOverrideMeta {
  isFeatured: boolean;
  featuredPriority?: number;
  featuredAt?: string;
  publishStatus?: University['publishStatus'];
  tuitionFeeText?: string;
  courses?: UniversityCourse[];
  overview?: string;
  placementStats?: University['placementStats'];
  hostelFeesAnnualINR?: University['hostelFeesAnnualINR'];
  scholarshipsAvailable?: string[];
  updatedAt?: string;
  updatedBy?: string;
}

function normalizeUniOverrideKey(name?: string): string {
  return (name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function readFeaturedOverridesMap(): Record<string, FeaturedOverrideMeta> {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.FEATURED_UNIVERSITIES);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function writeFeaturedOverridesMap(map: Record<string, FeaturedOverrideMeta>): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEYS.FEATURED_UNIVERSITIES, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

function registerOverrideKeysForUniversity(
  overrides: Record<string, FeaturedOverrideMeta>,
  uni: Pick<University, 'id' | 'name' | 'shortName'>,
  entry: FeaturedOverrideMeta
): void {
  if (uni.id) {
    overrides[uni.id] = entry;
  }
  const normName = normalizeUniOverrideKey(uni.name);
  if (normName) {
    overrides[`name:${normName}`] = entry;
  }
  const canon = getCanonicalUniversityInstitutionKey(uni.name || '', uni.shortName);
  if (canon) {
    overrides[`canon:${canon}`] = entry;
  }
}

function broadcastCmsLiveUpdate(type: string, payload?: any): void {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
  try {
    const ch = new BroadcastChannel('unikhoj_cms_live_sync');
    ch.postMessage({ type, payload, timestamp: Date.now() });
    ch.close();
  } catch {
    // ignore BroadcastChannel errors
  }
}

function applyFeaturedOverridesToList(list: University[]): University[] {
  const overrides = readFeaturedOverridesMap();
  const hasActiveOverrides = Object.keys(overrides).length > 0;
  const safeList = (Array.isArray(list) ? list : []).filter(
    (u): u is University => Boolean(u && typeof u === 'object')
  );
  return safeList.map((u) => {
    const normNameKey = `name:${normalizeUniOverrideKey(u.name)}`;
    const canonKey = `canon:${getCanonicalUniversityInstitutionKey(u.name || '', u.shortName)}`;
    const ov = overrides?.[u.id] || overrides?.[normNameKey] || overrides?.[canonKey];
    const resolvedStatus = normalizePublishStatus(ov?.publishStatus ?? u.publishStatus);
    const resolvedFeatured =
      ov !== undefined
        ? Boolean(ov.isFeatured)
        : hasActiveOverrides
        ? Boolean((u as any).is_featured === true)
        : Boolean(
            (u as any).is_featured === true ||
              (u.isFeatured === true && Boolean(u.updatedBy || u.featuredAt))
          );
    return {
      ...u,
      isFeatured: resolvedFeatured,
      featuredPriority: resolvedFeatured ? (ov?.featuredPriority ?? u.featuredPriority ?? 0) : undefined,
      featuredAt: resolvedFeatured ? (ov?.featuredAt ?? u.featuredAt) : undefined,
      publishStatus: resolvedStatus,
      admissionDeadlines: {
        session: '2027-2028 Intake Open',
        deadlineDate: '',
        isOngoing: true
      },
      ...(ov
        ? {
            tuitionFeeText: ov.tuitionFeeText ?? u.tuitionFeeText,
            courses: Array.isArray(ov.courses) && ov.courses.length > 0 ? ov.courses : u.courses,
            overview: ov.overview ?? u.overview,
            placementStats: ov.placementStats ?? u.placementStats,
            hostelFeesAnnualINR: ov.hostelFeesAnnualINR ?? u.hostelFeesAnnualINR,
            scholarshipsAvailable: ov.scholarshipsAvailable ?? u.scholarshipsAvailable,
            updatedAt: ov.updatedAt ?? u.updatedAt,
            updatedBy: ov.updatedBy ?? u.updatedBy
          }
        : {})
    };
  });
}

const pathToTab = (pathname: string): NavigationTab => {
  if (typeof window !== 'undefined' && window.location.hostname.startsWith('admin.')) {
    return 'admin';
  }
  const path = (pathname || '/').replace(/\/$/, '') || '/';
  if (path === '/' || path === '' || path === '/home' || path === '/index.html') return 'home';
  if (
    path === '/universities' ||
    path === '/university' ||
    path === '/explore' ||
    path.startsWith('/university/') ||
    path.startsWith('/universities/')
  ) {
    return 'universities';
  }
  if (path === '/compare') return 'compare';
  if (
    path === '/scholarships' ||
    path === '/scholarship' ||
    path.startsWith('/scholarship/') ||
    path.startsWith('/scholarships/')
  ) {
    return 'scholarships';
  }
  if (
    path === '/unimatch' ||
    path === '/match' ||
    path === '/smart-match' ||
    path === '/try-with-match' ||
    path === '/match-wizard'
  ) {
    return 'unimatch';
  }
  if (path === '/connect' || path === '/cws') return 'connect';
  if (path === '/admission' || path === '/track' || path === '/tracking') return 'admission';
  if (path === '/about') return 'about';
  if (
    path === '/dashboard' ||
    path === '/account' ||
    path === '/profile' ||
    path.startsWith('/dashboard/') ||
    path.startsWith('/account/') ||
    path.startsWith('/profile/')
  ) {
    return 'dashboard';
  }
  if (path === '/admin' || path.startsWith('/admin/')) return 'admin';
  return 'not-found';
};

const tabToPath = (tab: NavigationTab): string => {
  if (tab === 'home' || tab === 'not-found') return '/';
  return `/${tab}`;
};

export const UniKhojProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [deletedUniversityIds, setDeletedUniversityIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.DELETED_UNIVERSITIES);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [deletedScholarshipIds, setDeletedScholarshipIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.DELETED_SCHOLARSHIPS);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  // Load all universities (from memory/sessionStorage cache first, then localStorage + INITIAL_UNIVERSITIES) while respecting deletions
  const [allUniversities, setAllUniversities] = useState<University[]>(() => {
    let delIds: string[] = [];
    try {
      const delSaved = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEYS.DELETED_UNIVERSITIES) : null;
      const parsedDel = delSaved ? JSON.parse(delSaved) : [];
      if (Array.isArray(parsedDel)) delIds = parsedDel;
    } catch {
      delIds = [];
    }

    if (memoryMergedCatalog && memoryMergedCatalog.length > 0) {
      return sortUniversitiesByNirfRanking(
        applyFeaturedOverridesToList(reconcileInitialCatalogWithDeletions(memoryMergedCatalog, COMBINED_SEED_UNIVERSITIES, delIds))
      );
    }
    if (typeof sessionStorage !== 'undefined') {
      try {
        const sessionCached = sessionStorage.getItem(MERGED_SESSION_CACHE_KEY);
        if (sessionCached) {
          const parsedSession: University[] = JSON.parse(sessionCached);
          if (Array.isArray(parsedSession) && parsedSession.length > 0) {
            const reconciled = sortUniversitiesByNirfRanking(
              applyFeaturedOverridesToList(reconcileInitialCatalogWithDeletions(parsedSession, COMBINED_SEED_UNIVERSITIES, delIds))
            );
            memoryMergedCatalog = reconciled;
            return reconciled;
          }
        }
      } catch {
        // ignore sessionStorage read issues
      }
    }

    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEYS.UNIVERSITIES) : null;
    if (!saved) return sortUniversitiesByNirfRanking(applyFeaturedOverridesToList(COMBINED_SEED_UNIVERSITIES));
    try {
      const parsed: University[] = JSON.parse(saved);
      if (!Array.isArray(parsed)) {
        return sortUniversitiesByNirfRanking(applyFeaturedOverridesToList(COMBINED_SEED_UNIVERSITIES));
      }
      return sortUniversitiesByNirfRanking(
        applyFeaturedOverridesToList(reconcileInitialCatalogWithDeletions(parsed, COMBINED_SEED_UNIVERSITIES, delIds))
      );
    } catch {
      return sortUniversitiesByNirfRanking(applyFeaturedOverridesToList(COMBINED_SEED_UNIVERSITIES));
    }
  });

  // Load all scholarships (including drafts/archived for CMS) while respecting deletions
  const [allScholarships, setAllScholarships] = useState<Scholarship[]>(() => {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEYS.SCHOLARSHIPS) : null;
    if (!saved) return INITIAL_SCHOLARSHIPS;
    try {
      const parsed: Scholarship[] = JSON.parse(saved);
      if (!Array.isArray(parsed)) return INITIAL_SCHOLARSHIPS;
      const delSaved = localStorage.getItem(STORAGE_KEYS.DELETED_SCHOLARSHIPS);
      const parsedDel = delSaved ? JSON.parse(delSaved) : [];
      const delIds: string[] = Array.isArray(parsedDel) ? parsedDel : [];
      return reconcileInitialCatalogWithDeletions(parsed, INITIAL_SCHOLARSHIPS, delIds);
    } catch {
      return INITIAL_SCHOLARSHIPS;
    }
  });

  // Public views only see published records (never draft or archived), ordered globally by NIRF Ranking (1 to 200)
  const universities = useMemo(
    () => sortUniversitiesByNirfRanking(filterPublishedRecords(allUniversities)),
    [allUniversities]
  );
  const scholarships = useMemo(() => filterPublishedRecords(allScholarships), [allScholarships]);

  const [uniMatchConfig, setUniMatchConfig] = useState<UniMatchRuleConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.UNIMATCH_CONFIG);
      const parsed = saved ? JSON.parse(saved) : null;
      return parsed && typeof parsed === 'object' ? { ...DEFAULT_UNIMATCH_RULES, ...parsed } : DEFAULT_UNIMATCH_RULES;
    } catch {
      return DEFAULT_UNIMATCH_RULES;
    }
  });

  const [websiteContent, setWebsiteContent] = useState<WebsiteContentConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.WEBSITE_CONTENT);
      const parsed = saved ? JSON.parse(saved) : null;
      if (parsed && typeof parsed === 'object') {
        return {
          ...DEFAULT_WEBSITE_CONTENT,
          ...parsed,
          faqs: Array.isArray(parsed.faqs) ? parsed.faqs : DEFAULT_WEBSITE_CONTENT.faqs
        };
      }
      return DEFAULT_WEBSITE_CONTENT;
    } catch {
      return DEFAULT_WEBSITE_CONTENT;
    }
  });

  const [registeredStudents, setRegisteredStudents] = useState<UserAccount[]>([]);

  const [adminAuditLogs, setAdminAuditLogs] = useState<AdminAuditEntry[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.ADMIN_AUDIT);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  // Live Stories — strictly backed by GET /api/stories as the single source of truth
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [storiesLoaded, setStoriesLoaded] = useState<boolean>(false);

  // Courses persisted directly in live backend DB (/api/courses)
  const [courses, setCourses] = useState<StandaloneCourseRecord[]>([]);

  // Strict Zero-Default Rule for Student Mentors: starts empty until Owner adds one via /admin
  const [allMentors, setAllMentors] = useState<SeniorMentor[]>([]);
  const mentors = useMemo(() => filterActivePublicMentors(allMentors), [allMentors]);

  const [questions, setQuestions] = useState<QuestionAnswer[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.QUESTIONS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // fallback to INITIAL_COMMUNITY_QA
    }
    return INITIAL_COMMUNITY_QA;
  });

  // Do NOT hydrate currentUser from global unscoped localStorage — auth session listener is single source of truth
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);

  // Do NOT hydrate applications from global unscoped localStorage — always start empty until scoped fetch completes
  const [allInquiries, setAllInquiries] = useState<AdmissionInquiry[]>([]);

  const userApplications = useMemo(
    () => getUserTrackedApplications(currentUser, allInquiries),
    [currentUser, allInquiries]
  );

  const [studentLeads, setStudentLeads] = useState<StudentLead[]>([]);
  // Memory-only Owner session token (never persisted in localStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const adminTokenRef = useRef<string | null>(null);
  const ownerSessionPromiseRef = useRef<Promise<string | null> | null>(null);

  const ensureOwnerSession = useCallback(async (): Promise<string | null> => {
    if (adminTokenRef.current) return adminTokenRef.current;
    if (ownerSessionPromiseRef.current) return ownerSessionPromiseRef.current;

    const reqPromise = fetch('/api/admin/owner/session', {
      method: 'POST',
      credentials: 'include',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' }
    })
      .then(async (res) => {
        if (!res.ok) return null;
        const data = await res.json().catch(() => null);
        if (data?.token && typeof data.token === 'string') {
          adminTokenRef.current = data.token;
          setAdminToken(data.token);
          return data.token as string;
        }
        return null;
      })
      .catch(() => null)
      .finally(() => {
        ownerSessionPromiseRef.current = null;
      });

    ownerSessionPromiseRef.current = reqPromise;
    return reqPromise;
  }, []);

  const [adminRole, setAdminRoleState] = useState<AdminRole>('owner');
  const [adminActorName, setAdminActorName] = useState<string>('UniKhoj Owner');

  const setAdminRole = (_role: AdminRole) => {
    setAdminRoleState('owner');
  };

  const [currency, setCurrency] = useState<'INR' | 'NPR'>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.CURRENCY);
    return saved === 'NPR' ? 'NPR' : 'INR';
  });

  const [compareList, setCompareList] = useState<string[]>(() => readUserCompareList(currentUser));

  const [whatsappConfig, setWhatsappConfig] = useState<{
    newStudentPhone: string;
    existingStudentPhone: string;
    officialEmail: string;
  }>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.WHATSAPP_CONFIG);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          const isLegacyPhone = (p?: string) => !p || /982927|980918|982527/.test(p);
          const isLegacyEmail = (e?: string) =>
            !e || /contact@unikhoj\.com|uniqueforce\.com|info\.unikhoj@gmail\.com/i.test(e);
          return {
            newStudentPhone: isLegacyPhone(parsed.newStudentPhone) ? DEFAULT_NEW_STUDENT_PHONE : parsed.newStudentPhone,
            existingStudentPhone: isLegacyPhone(parsed.existingStudentPhone) ? DEFAULT_EXISTING_STUDENT_PHONE : parsed.existingStudentPhone,
            officialEmail: isLegacyEmail(parsed.officialEmail) ? DEFAULT_OFFICIAL_EMAIL : parsed.officialEmail
          };
        }
      } catch {
        // fallback below
      }
    }
    return {
      newStudentPhone: DEFAULT_NEW_STUDENT_PHONE,
      existingStudentPhone: DEFAULT_EXISTING_STUDENT_PHONE,
      officialEmail: DEFAULT_OFFICIAL_EMAIL
    };
  });

  const updateWhatsappConfig = (cfg: { newStudentPhone: string; existingStudentPhone: string; officialEmail?: string }) => {
    const updated = {
      newStudentPhone: cfg.newStudentPhone.trim() || DEFAULT_NEW_STUDENT_PHONE,
      existingStudentPhone: cfg.existingStudentPhone.trim() || DEFAULT_EXISTING_STUDENT_PHONE,
      officialEmail: (cfg.officialEmail || whatsappConfig.officialEmail || DEFAULT_OFFICIAL_EMAIL).trim()
    };
    setWhatsappConfig(updated);
    localStorage.setItem(STORAGE_KEYS.WHATSAPP_CONFIG, JSON.stringify(updated));
  };

  const resetWhatsappConfig = () => {
    const defaults = {
      newStudentPhone: DEFAULT_NEW_STUDENT_PHONE,
      existingStudentPhone: DEFAULT_EXISTING_STUDENT_PHONE,
      officialEmail: DEFAULT_OFFICIAL_EMAIL
    };
    setWhatsappConfig(defaults);
    localStorage.removeItem(STORAGE_KEYS.WHATSAPP_CONFIG);
  };

  // Client-side routing with URL path support
  const [activeTab, setActiveTabState] = useState<NavigationTab>(() => {
    if (typeof window !== 'undefined') {
      return pathToTab(window.location.pathname);
    }
    return 'home';
  });
  const activeTabRef = useRef<NavigationTab>(activeTab);
  activeTabRef.current = activeTab;
  const tabScrollPositionsRef = useRef<Partial<Record<NavigationTab, number>>>({});
  const [tabResetKeys, setTabResetKeys] = useState<Partial<Record<NavigationTab, number>>>({});
  const [pendingAuthAction, setPendingAuthAction] = useState<PendingAuthAction>(null);
  const clearPendingAuthAction = useCallback(() => setPendingAuthAction(null), []);
  const [isTabTransitioning, setIsTabTransitioning] = useState(false);

  const [currentPath, setCurrentPath] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return window.location.pathname;
    }
    return '/';
  });

  const [selectedUniForModal, setSelectedUniForModal] = useState<University | null>(null);
  const [selectedScholarshipForModal, setSelectedScholarshipForModal] = useState<Scholarship | null>(null);

  const [inquiryPreselected, setInquiryPreselected] = useState<{
    uni: University | null;
    course: UniversityCourse | null;
  }>({ uni: null, course: null });

  const [admissionViewMode, setAdmissionViewMode] = useState<'new' | 'tracking'>('tracking');

  const openOnlineAdmissionTracker = useCallback(() => {
    setAdmissionViewMode('tracking');
    setInquiryPreselected({ uni: null, course: null });
    setSelectedUniForModal(null);
    setSelectedScholarshipForModal(null);
    setTabResetKeys((prev) => ({
      ...prev,
      admission: (prev.admission || 0) + 1
    }));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(GLOBAL_TAB_RESET_EVENT, { detail: { tab: 'admission' } })
      );
      const targetPath = tabToPath('admission');
      if (shouldPushHistoryForTabClick(window.location.pathname, targetPath)) {
        if (activeTabRef.current === 'admission') {
          window.history.replaceState({ tab: 'admission' }, '', targetPath);
        } else {
          window.history.pushState({ tab: 'admission' }, '', targetPath);
        }
        setCurrentPath(targetPath);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    setActiveTabState('admission');
  }, []);

  const [admissionInquiryState, setAdmissionInquiryState] = useState<{
    isOpen: boolean;
    mode: 'admission' | 'free_advice';
    targetUniversity: string;
    targetUniversityId?: string;
    targetCountryCode?: string;
    targetCountryName?: string;
    targetCourse?: string;
    sourceFeature: string;
  }>({
    isOpen: false,
    mode: 'admission',
    targetUniversity: '',
    targetCourse: '',
    sourceFeature: 'Explore Universities'
  });

  const openAdmissionInquiry = (
    targetUniversity: string,
    sourceFeature = 'Explore Universities',
    targetCourse = '',
    meta?: { universityId?: string; countryCode?: string; countryName?: string }
  ) => {
    setAdmissionInquiryState({
      isOpen: true,
      mode: 'admission',
      targetUniversity,
      targetUniversityId: meta?.universityId,
      targetCountryCode: meta?.countryCode,
      targetCountryName: meta?.countryName,
      sourceFeature,
      targetCourse
    });
  };

  const openFreeAdviceModal = useCallback((sourceFeature = 'Free Advice') => {
    setAdmissionInquiryState({
      isOpen: true,
      mode: 'free_advice',
      targetUniversity: 'Free Career Advice & Counseling',
      targetCourse: '',
      sourceFeature
    });
  }, []);

  const closeAdmissionInquiry = () => {
    setAdmissionInquiryState(prev => ({ ...prev, isOpen: false }));
  };

  const [careerAdviceDispatch, setCareerAdviceDispatch] = useState<{
    isOpen: boolean;
    whatsappUrl: string;
    leadId: string;
    studentName: string;
    phone: string;
    email: string;
    address: string;
    qualification: string;
    courseInterest: string;
    notifiedEmail: string;
  } | null>(null);

  const dismissCareerAdviceDispatch = () => {
    setCareerAdviceDispatch(null);
  };

  const [isPasswordRecoveryMode, setIsPasswordRecoveryMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const search = window.location.search || '';
      const hash = window.location.hash || '';
      return search.includes('reset_password=true') || hash.includes('type=recovery');
    }
    return false;
  });

  // Unified Lead Submission to Backend + Auto-Sync to Supabase Profiles & Student Account
  const submitLeadInquiry = async (leadData: Partial<StudentLead>) => {
    try {
      // Auto-sync and upsert lead details into Supabase `profiles` & `student_leads` if email is present
      const cleanEmail = (leadData.email || '').trim().toLowerCase();
      if (cleanEmail && cleanEmail.includes('@')) {
        const mergedProfile = mergeLeadAndStudentProfile(
          {
            full_name: leadData.studentName || currentUser?.name || 'Nepali Student',
            email: cleanEmail,
            phone: leadData.phone || currentUser?.phone || '+977 9805007407',
            city: leadData.cityNepal || currentUser?.address || currentUser?.cityInNepal || 'Kathmandu, Nepal',
            qualification:
              leadData.academicDetails?.currentQualification ||
              currentUser?.qualification ||
              'NEB +2 Science (PCM / PCB)',
            target_course: leadData.course || currentUser?.courseInterest || 'Undergraduate Program',
            source: leadData.sourcePage || 'Inquiry Form'
          },
          currentUser && (currentUser.email || '').trim().toLowerCase() === cleanEmail ? currentUser : null
        );

        // Persist into Supabase `profiles` and `student_leads`
        void studentService.syncStudentProfile(mergedProfile, true).catch(() => {});

        // If the current logged-in student submitted this form with their email, update their Account Profile in real time
        if (currentUser && (currentUser.email || '').trim().toLowerCase() === cleanEmail) {
          setCurrentUser(mergedProfile);
        }
      }

      const visitorSid = leadData.sessionId || getBehaviorSessionId() || getVisitorSessionId();
      const response = await fetch('/api/leads', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-analytics-session-id': visitorSid
        },
        body: JSON.stringify({
          ...leadData,
          sessionId: visitorSid || undefined
        })
      });

      const data = await response.json();

      if (response.status === 409) {
        return {
          success: false,
          duplicate: true,
          leadId: data.leadId,
          existingLead: data.existingLead,
          error: data.error || 'A duplicate inquiry was detected from this number.'
        };
      }

      if (!response.ok) {
        return {
          success: false,
          error: data.error || 'Failed to submit inquiry. Please try again.'
        };
      }

      if (data.lead) {
        setStudentLeads((prev) => upsertDeduplicatedStudentLead(prev, data.lead));
      }
      void stitchBehaviorIdentity({
        leadId: data.leadId || data.lead?.id || null,
        name: leadData.studentName || data.lead?.name || null,
        email: cleanEmail || data.lead?.email || null,
        phone: leadData.phone || data.lead?.phone || null
      });

      return {
        success: true,
        leadId: data.leadId,
        lead: data.lead,
        emailDelivered: data.emailDelivered,
        message: data.message
      };
    } catch (err: any) {
      console.error('[submitLeadInquiry] Network error:', err);
      return {
        success: false,
        error: 'Network connection issue. Please check your internet or reach us via WhatsApp.'
      };
    }
  };

  // Auto-clear careerAdviceDispatch whenever user navigates Back (popstate) or returns to tab
  useEffect(() => {
    const clearDispatchState = () => {
      setCareerAdviceDispatch(null);
    };
    window.addEventListener('popstate', clearDispatchState);
    window.addEventListener('pageshow', clearDispatchState);
    document.addEventListener('visibilitychange', clearDispatchState);
    return () => {
      window.removeEventListener('popstate', clearDispatchState);
      window.removeEventListener('pageshow', clearDispatchState);
      document.removeEventListener('visibilitychange', clearDispatchState);
    };
  }, []);

  // Free Expert Career Advice Automated Flow:
  // Silently logs/saves student profile & lead to Supabase in the background and redirects directly to WhatsApp without rendering a persistent debug banner.
  const executeCareerAdviceWithProfile = async (
    user: UserAccount,
    sourceLabel = 'Free Expert Career Advice'
  ): Promise<{ leadId: string; whatsappUrl: string }> => {
    // Ensure any previous dispatch state is cleared immediately
    setCareerAdviceDispatch(null);

    // 1. Sync student profile to Supabase
    const syncRes = await studentService.syncStudentProfile(user);
    const activeUser = syncRes.profile || user;
    setCurrentUser(activeUser);

    // 2. Build payloads for Supabase lead database & backend CRM / email notification
    const { apiLeadPayload, supabaseInquiryPayload } = buildCareerAdviceLeadPayloads(
      activeUser,
      sourceLabel
    );

    const [supabaseLeadRes, apiLeadRes] = await Promise.all([
      inquiryService.submitAdmissionInquiry(supabaseInquiryPayload),
      submitLeadInquiry(apiLeadPayload)
    ]);

    const resolvedLeadId =
      apiLeadRes.leadId ||
      supabaseLeadRes.data?.id ||
      `LEAD-2026-${Math.floor(1000 + Math.random() * 9000)}`;

    // 3. Refresh Admin Panel leads silently in background
    fetchAdminLeads().catch(() => {});

    // 4. Build reference WhatsApp URL without forcing an automatic redirect away from the portal
    const whatsappUrl = buildCareerAdviceWhatsAppUrl(activeUser, resolvedLeadId);

    setCareerAdviceDispatch(null);

    return { leadId: resolvedLeadId, whatsappUrl };
  };

  // Fetch Admin Leads
  const fetchAdminLeads = async (filters?: { status?: string; category?: string; search?: string }) => {
    try {
      const token = await ensureOwnerSession();
      if (!token) return;
      const params = new URLSearchParams();
      if (filters?.status) params.set('status', filters.status);
      if (filters?.category) params.set('category', filters.category);
      if (filters?.search) params.set('search', filters.search);

      const res = await fetch(`/api/admin/leads?${params.toString()}`, {
        credentials: 'include',
        cache: 'no-store',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (res.ok) {
        const data = await res.json();
        if (data.leads) {
          setStudentLeads(data.leads);
        }
      }
    } catch (err) {
      console.error('Error fetching leads:', err);
    }
  };

  // Fetch Registered Students (admin-authenticated endpoint only)
  const fetchAdminStudents = useCallback(async () => {
    try {
      const token = await ensureOwnerSession();
      if (!token) return;
      const res = await fetch('/api/admin/students', {
        credentials: 'include',
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.registeredStudents)) {
          setRegisteredStudents(data.registeredStudents);
        }
      }
    } catch {
      // ignore transient errors
    }
  }, [ensureOwnerSession]);

  // Record Admin Audit Log locally and on Backend
  const recordAdminAudit = useCallback((action: string, details: string) => {
    const entry: AdminAuditEntry = {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      action,
      details,
      actor: adminActorName || 'UniKhoj Owner',
      timestamp: new Date().toISOString()
    };
    setAdminAuditLogs(prev => {
      const updated = [entry, ...prev].slice(0, 150);
      try {
        localStorage.setItem(STORAGE_KEYS.ADMIN_AUDIT, JSON.stringify(updated));
      } catch {
        // ignore storage quota errors
      }
      return updated;
    });
    void ensureOwnerSession().then((token) => {
      if (!token) return;
      fetch('/api/admin/audit', {
        method: 'POST',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          action,
          details,
          actor: adminActorName || 'UniKhoj Owner'
        })
      }).catch(() => {});
    });
  }, [adminActorName, ensureOwnerSession]);

  // Live Database Catalog Sync (single-flight deduplicated, soft TTL throttled, 429 backoff)
  const catalogSyncInflightRef = useRef<Promise<void> | null>(null);
  const catalogSyncLastAtRef = useRef<number>(0);
  const catalogSyncBackoffUntilRef = useRef<number>(0);
  const storiesSyncInflightRef = useRef<Promise<StoryItem[]> | null>(null);
  const storiesSyncLastAtRef = useRef<number>(0);
  const storiesSyncBackoffUntilRef = useRef<number>(0);

  const refreshCatalogFromBackend = useCallback(async (force = false) => {
    const now = Date.now();
    if (now < catalogSyncBackoffUntilRef.current) return;
    if (!force && shouldSkipThrottledFetch(catalogSyncLastAtRef.current, now, 20_000)) {
      return;
    }
    if (catalogSyncInflightRef.current) {
      return catalogSyncInflightRef.current;
    }

    const task = (async () => {
    try {
      const res = await fetch('/api/cms/state', { cache: 'no-store' });
      if (res.status === 429) {
        catalogSyncBackoffUntilRef.current = Date.now() + 45_000;
        return;
      }
      if (!res.ok) return;
      const data = await res.json();
      if (!data) return;
      catalogSyncLastAtRef.current = Date.now();

      // Live Mentors from DB (strict zero-default: always trust backend array, strip any legacy IDs)
      if (Array.isArray(data.mentors)) {
        const cleanMentors: SeniorMentor[] = data.mentors.filter(
          (m: any) => m && typeof m === 'object' && m.id && !isLegacySeededMentorId(m.id)
        );
        setAllMentors(cleanMentors);
      }

      // Live Courses from DB
      const serverCourses: StandaloneCourseRecord[] = Array.isArray(data.courses) ? data.courses : [];
      setCourses(serverCourses);

      const cms = data.cmsState;
      const serverDeletedUniIds: string[] = Array.isArray(cms?.deletedUniversityIds)
        ? cms.deletedUniversityIds
        : [];
      if (cms && Array.isArray(cms.deletedUniversityIds)) {
        setDeletedUniversityIds(serverDeletedUniIds);
        try {
          localStorage.setItem(STORAGE_KEYS.DELETED_UNIVERSITIES, JSON.stringify(serverDeletedUniIds));
        } catch {
          // ignore
        }
      }

      const serverDeletedSchIds: string[] = Array.isArray(cms?.deletedScholarshipIds)
        ? cms.deletedScholarshipIds
        : [];
      if (cms && Array.isArray(cms.deletedScholarshipIds)) {
        setDeletedScholarshipIds(serverDeletedSchIds);
        try {
          localStorage.setItem(STORAGE_KEYS.DELETED_SCHOLARSHIPS, JSON.stringify(serverDeletedSchIds));
        } catch {
          // ignore
        }
      }

      // Backend featuredOverrides take priority over stale localStorage
      if (cms?.featuredOverrides && typeof cms.featuredOverrides === 'object') {
        const mergedOverrides = {
          ...readFeaturedOverridesMap(),
          ...cms.featuredOverrides
        };
        writeFeaturedOverridesMap(mergedOverrides);
      }

      if (
        (Array.isArray(cms?.universities) && cms.universities.length > 0) ||
        (cms?.featuredOverrides && typeof cms.featuredOverrides === 'object') ||
        serverCourses.length > 0 ||
        serverDeletedUniIds.length > 0
      ) {
        setAllUniversities(prev => {
          const serverUnis: University[] = Array.isArray(cms?.universities) ? cms.universities : [];
          const byId = new Map<string, University>();
          const byNormName = new Map<string, University>();
          for (const su of serverUnis) {
            if (su && su.id && !serverDeletedUniIds.includes(su.id)) {
              byId.set(su.id, su);
              byNormName.set(normalizeUniOverrideKey(su.name), su);
            }
          }
          const mergedPrev = prev
            .filter(u => !serverDeletedUniIds.includes(u.id))
            .map(u => {
              const match = byId.get(u.id) || byNormName.get(normalizeUniOverrideKey(u.name));
              if (!match) return u;
              byId.delete(match.id);
              byNormName.delete(normalizeUniOverrideKey(match.name));
              return { ...u, ...match, id: u.id };
            });
          const extraServerUnis = Array.from(byId.values()).filter(
            su =>
              Boolean(su.isFeatured) ||
              Boolean(su.updatedBy) ||
              normalizePublishStatus(su.publishStatus) !== 'published' ||
              su.dataSource !== 'Supabase Live Directory (2026)'
          );
          let reconciled = sortUniversitiesByNirfRanking(
            applyFeaturedOverridesToList(
              reconcileInitialCatalogWithDeletions(
                [...extraServerUnis, ...mergedPrev],
                COMBINED_SEED_UNIVERSITIES,
                serverDeletedUniIds
              )
            )
          );
          for (const c of serverCourses) {
            if (c && c.id && c.universityId) {
              reconciled = applyCourseMutationToUniversities(reconciled, 'upsert', c);
            }
          }
          memoryMergedCatalog = reconciled;
          return reconciled;
        });
      }

      // Backend scholarships always sync immediately to public & admin views
      if (Array.isArray(cms?.scholarships)) {
        const reconciledSchs =
          cms.scholarships.length > 0
            ? reconcileInitialCatalogWithDeletions(cms.scholarships, INITIAL_SCHOLARSHIPS, serverDeletedSchIds)
            : INITIAL_SCHOLARSHIPS.filter(s => !serverDeletedSchIds.includes(s.id));
        setAllScholarships(reconciledSchs);
      }

      const [rulesRes, aiConfigRes] = await Promise.allSettled([
        fetch('/api/unimatch/rules', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)),
        fetch('/api/ai/config', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null))
      ]);

      const liveRules =
        rulesRes.status === 'fulfilled' && rulesRes.value?.rules
          ? rulesRes.value.rules
          : cms?.uniMatchConfig;
      if (liveRules) {
        setUniMatchConfig({ ...DEFAULT_UNIMATCH_RULES, ...liveRules });
      }

      const liveAiConfig =
        aiConfigRes.status === 'fulfilled' && aiConfigRes.value?.config
          ? aiConfigRes.value.config
          : null;
      if (cms?.websiteContent || liveAiConfig) {
        setWebsiteContent({
          ...DEFAULT_WEBSITE_CONTENT,
          ...(cms?.websiteContent || {}),
          ...(liveAiConfig || {})
        });
      }
    } catch {
      // keep existing state on transient network failure
    } finally {
      catalogSyncInflightRef.current = null;
    }
    })();

    catalogSyncInflightRef.current = task;
    return task;
  }, []);

  // Sync CMS State from Backend ONCE on mount and softly refresh when switching key views (throttled via 20s TTL)
  useEffect(() => {
    if (
      activeTab === 'home' ||
      activeTab === 'universities' ||
      activeTab === 'scholarships' ||
      activeTab === 'unimatch' ||
      activeTab === 'connect' ||
      activeTab === 'admin'
    ) {
      void refreshCatalogFromBackend(false);
    } else if (catalogSyncLastAtRef.current === 0) {
      void refreshCatalogFromBackend(false);
    }
  }, [activeTab, refreshCatalogFromBackend]);

  // Fetch live stories directly from backend /api/stories (single-flight deduplicated + throttled)
  const refreshStories = useCallback(async (force = false): Promise<StoryItem[]> => {
    const now = Date.now();
    if (now < storiesSyncBackoffUntilRef.current) return [];
    if (!force && shouldSkipThrottledFetch(storiesSyncLastAtRef.current, now, 25_000)) {
      return [];
    }
    if (storiesSyncInflightRef.current) {
      return storiesSyncInflightRef.current;
    }

    const task = (async () => {
      try {
        const res = await fetch('/api/stories', { cache: 'no-store' });
        if (res.status === 429) {
          storiesSyncBackoffUntilRef.current = Date.now() + 45_000;
          setStoriesLoaded(true);
          return [];
        }
        if (!res.ok) {
          setStoriesLoaded(true);
          return [];
        }
        const data = await res.json();
        storiesSyncLastAtRef.current = Date.now();
        const liveList = Array.isArray(data?.stories)
          ? data.stories.map((item: any) => normalizeStoryItem(item))
          : [];
        setStories(liveList);
        setStoriesLoaded(true);
        return liveList;
      } catch {
        setStoriesLoaded(true);
        return [];
      } finally {
        storiesSyncInflightRef.current = null;
      }
    })();

    storiesSyncInflightRef.current = task;
    return task;
  }, []);

  useEffect(() => {
    void refreshStories(false);
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void refreshStories(false);
      }
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    return () => {
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [refreshStories]);

  // Lazy-load all 780+ live universities from Supabase ONLY when a directory/comparison/matching/admin view is opened (never on homepage startup)
  const hasFetchedSupabaseRef = useRef(false);
  useEffect(() => {
    const needsFullCatalog =
      activeTab === 'universities' ||
      activeTab === 'compare' ||
      activeTab === 'unimatch' ||
      activeTab === 'admin';
    if (!needsFullCatalog || hasFetchedSupabaseRef.current) return;
    hasFetchedSupabaseRef.current = true;

    let isMounted = true;
    runWithDelayedLoader(
      () => catalogService.fetchLiveSupabaseUniversities(COMBINED_SEED_UNIVERSITIES, deletedUniversityIds),
      (visible) => {
        if (isMounted) setIsTabTransitioning(visible);
      },
      HEAVY_TASK_LOADER_THRESHOLD_MS
    )
      .then((hydratedCatalog) => {
        if (!isMounted || !Array.isArray(hydratedCatalog) || hydratedCatalog.length === 0) return;
        setAllUniversities((prev) => {
          const customFeatured = prev.filter(
            (u) =>
              (u.dataSource !== 'Supabase Live Directory (2026)' ||
                Boolean(u.isFeatured) ||
                Boolean(u.updatedBy) ||
                normalizePublishStatus(u.publishStatus) !== 'published') &&
              !deletedUniversityIds.includes(u.id)
          );
          const baseFeatured = reconcileInitialCatalogWithDeletions(
            customFeatured,
            COMBINED_SEED_UNIVERSITIES,
            deletedUniversityIds
          );
          const seenIds = new Set(baseFeatured.map((u) => u.id));
          const seenNames = new Set(
            baseFeatured.map((u) => normalizeUniOverrideKey(u.name))
          );
          const seenCanon = new Set(
            baseFeatured.map((u) => getCanonicalUniversityInstitutionKey(u.name, u.shortName))
          );
          const appended = hydratedCatalog.filter((u) => {
            if (seenIds.has(u.id) || deletedUniversityIds.includes(u.id)) return false;
            const norm = normalizeUniOverrideKey(u.name);
            const canon = getCanonicalUniversityInstitutionKey(u.name, u.shortName);
            if (seenNames.has(norm) || (canon && seenCanon.has(canon))) return false;
            seenIds.add(u.id);
            seenNames.add(norm);
            if (canon) seenCanon.add(canon);
            return true;
          });
          const merged = sortUniversitiesByNirfRanking(applyFeaturedOverridesToList([...baseFeatured, ...appended]));
          memoryMergedCatalog = merged;
          if (typeof sessionStorage !== 'undefined') {
            try {
              sessionStorage.setItem(MERGED_SESSION_CACHE_KEY, JSON.stringify(merged));
            } catch {
              // ignore sessionStorage quota warning
            }
          }
          return merged;
        });
      })
      .catch((err) => {
        console.warn('[UniKhojContext] Live Supabase universities fetch warning:', err);
      });
    return () => {
      isMounted = false;
    };
  }, [activeTab, deletedUniversityIds]);

  const lastHydratedUserEmailRef = useRef<string>('');
  const hasSyncedAdmissionsRef = useRef<string>('');

  const clearUserSessionState = useCallback(() => {
    lastHydratedUserEmailRef.current = '';
    hasSyncedAdmissionsRef.current = '';
    setCurrentUser(null);
    setAllInquiries([]);
    setCompareList([]);
    setPendingAuthAction(null);
    setInquiryPreselected({ uni: null, course: null });
    setAdmissionViewMode('tracking');
    setTabResetKeys((prev) => ({
      ...prev,
      admission: (prev.admission || 0) + 1,
      dashboard: (prev.dashboard || 0) + 1
    }));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(GLOBAL_TAB_RESET_EVENT, { detail: { tab: 'admission', reason: 'signout' } }));
      window.dispatchEvent(new CustomEvent(GLOBAL_TAB_RESET_EVENT, { detail: { tab: 'dashboard', reason: 'signout' } }));
    }
    clearAllUserBrowserStorage();
  }, []);

  // Global Supabase Session & Auth State Management (`getSession` + `onAuthStateChange`)
  const hasInitializedAuthRef = useRef(false);
  useEffect(() => {
    if (hasInitializedAuthRef.current) return;
    hasInitializedAuthRef.current = true;

    let isMounted = true;

    authService
      .getSessionAndUser()
      .then(({ user }) => {
        if (!isMounted || !user) return;
        setCurrentUser((prev) => {
          // On account switch, immediately replace state with the newly authenticated user's clean record
          const isSameAccount =
            prev &&
            prev.id &&
            user.id &&
            prev.id === user.id &&
            prev.email.toLowerCase() === user.email.toLowerCase();
          if (!isSameAccount) {
            setAllInquiries([]);
            return {
              ...user,
              savedUniversityIds: Array.isArray(user.savedUniversityIds) ? user.savedUniversityIds : [],
              savedScholarshipIds: Array.isArray(user.savedScholarshipIds) ? user.savedScholarshipIds : [],
              compareListIds: Array.isArray(user.compareListIds) ? user.compareListIds : [],
              inquiries: (user.inquiries || []).filter((inq) => isRecordOwnedByUser(inq, user))
            };
          }
          if (prev.isVerified === user.isVerified && prev.name === user.name) {
            return prev;
          }
          return { ...prev, isVerified: user.isVerified, name: user.name || prev.name };
        });
      })
      .catch(() => {});

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!isMounted) return;

      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecoveryMode(true);
      }

      if (event === 'SIGNED_OUT') {
        lastHydratedUserEmailRef.current = '';
        hasSyncedAdmissionsRef.current = '';
        setAllInquiries([]);
        setCompareList([]);
        setPendingAuthAction(null);
        setInquiryPreselected({ uni: null, course: null });
        setAdmissionViewMode('tracking');
        setTabResetKeys((prev) => ({
          ...prev,
          admission: (prev.admission || 0) + 1,
          dashboard: (prev.dashboard || 0) + 1
        }));
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent(GLOBAL_TAB_RESET_EVENT, { detail: { tab: 'admission', reason: 'signout' } }));
          window.dispatchEvent(new CustomEvent(GLOBAL_TAB_RESET_EVENT, { detail: { tab: 'dashboard', reason: 'signout' } }));
        }
        clearAllUserBrowserStorage();
        setCurrentUser((prev) => (prev?.role === 'admin' ? prev : null));
        return;
      }

      if (session?.user) {
        if (!session.user.email_confirmed_at && event !== 'PASSWORD_RECOVERY') {
          return;
        }
        const mapped = mapSupabaseUserToUserAccount(session.user);
        const nextAccountKey = `${mapped.id}:${mapped.email.toLowerCase()}`;
        const prevAccountKey = lastHydratedUserEmailRef.current;
        const switchedAccount = Boolean(prevAccountKey && prevAccountKey !== nextAccountKey);

        if (switchedAccount) {
          lastHydratedUserEmailRef.current = '';
          hasSyncedAdmissionsRef.current = '';
          setAllInquiries([]);
        }

        setCurrentUser((prev) => {
          const isSameAccount =
            prev &&
            prev.id &&
            mapped.id &&
            prev.id === mapped.id &&
            prev.email.toLowerCase() === mapped.email.toLowerCase();
          if (!isSameAccount) {
            return {
              ...mapped,
              savedUniversityIds: Array.isArray(mapped.savedUniversityIds) ? mapped.savedUniversityIds : [],
              savedScholarshipIds: Array.isArray(mapped.savedScholarshipIds) ? mapped.savedScholarshipIds : [],
              compareListIds: Array.isArray(mapped.compareListIds) ? mapped.compareListIds : [],
              inquiries: (mapped.inquiries || []).filter((inq) => isRecordOwnedByUser(inq, mapped))
            };
          }
          if (
            prev.name === mapped.name &&
            prev.isVerified === mapped.isVerified
          ) {
            return prev;
          }
          return {
            ...prev,
            name: mapped.name || prev.name,
            isVerified: mapped.isVerified
          };
        });

        if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
          void studentService
            .fetchProfileByAuthId(session.user.id)
            .then((dbProfile) => {
              if (!isMounted || !dbProfile) return;
              setCurrentUser((prev) => {
                if (!prev || prev.id !== session.user.id) return prev;
                return {
                  ...prev,
                  name: dbProfile.name || prev.name,
                  phone: dbProfile.phone ?? prev.phone,
                  address: dbProfile.address || prev.address,
                  cityInNepal: dbProfile.cityInNepal || prev.cityInNepal,
                  qualification: dbProfile.qualification || prev.qualification,
                  currentEducation: dbProfile.currentEducation || prev.currentEducation,
                  courseInterest: dbProfile.courseInterest || prev.courseInterest,
                  isVerified: dbProfile.isVerified ?? prev.isVerified
                };
              });
            })
            .catch(() => {});
        }
      }
    });

    return () => {
      isMounted = false;
      authListener?.subscription?.unsubscribe();
    };
  }, []);

  // Lazy-load Scholarships from Supabase only when Scholarships or Admin tab is active
  const hasSyncedScholarshipsRef = useRef(false);
  useEffect(() => {
    if (activeTab !== 'scholarships' && activeTab !== 'admin') return;
    if (hasSyncedScholarshipsRef.current) return;
    hasSyncedScholarshipsRef.current = true;

    let isMounted = true;
    runWithDelayedLoader(
      () => catalogService.fetchScholarships(),
      (visible) => {
        if (isMounted) setIsTabTransitioning(visible);
      },
      HEAVY_TASK_LOADER_THRESHOLD_MS
    )
      .then((liveScholarships) => {
        if (!isMounted || !Array.isArray(liveScholarships) || liveScholarships.length === 0) return;
        setAllScholarships((prev) => {
          const seenIds = new Set(prev.map((s) => s.id));
          const additions = liveScholarships.filter(
            (s) => !seenIds.has(s.id) && !deletedScholarshipIds.includes(s.id)
          );
          if (additions.length === 0) return prev;
          return [...additions, ...prev];
        });
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [activeTab, deletedScholarshipIds]);

  // Hydrate the logged-in user's real applications & saved items strictly scoped to currentUser.id
  useEffect(() => {
    const cleanEmail = (currentUser?.email || '').trim().toLowerCase();
    const activeUserId = (currentUser?.id || '').trim();
    const hydrationKey = activeUserId ? `${activeUserId}:${cleanEmail}` : cleanEmail;
    if (!cleanEmail || !currentUser) {
      lastHydratedUserEmailRef.current = '';
      return;
    }
    if (lastHydratedUserEmailRef.current === hydrationKey) return;
    lastHydratedUserEmailRef.current = hydrationKey;

    let isMounted = true;
    studentService
      .fetchStudentDashboardData(currentUser)
      .then(({ profile, applications }) => {
        if (!isMounted) return;
        const validApps = (applications || []).filter(
          (a) => doesInquiryBelongToUser(a, currentUser) && isRecordOwnedByUser(a, currentUser)
        );
        setAllInquiries((prev) => {
          const mapById = new Map<string, AdmissionInquiry>();
          for (const app of validApps) {
            mapById.set(app.id.toUpperCase(), app);
          }
          for (const existing of prev) {
            if (isRecordOwnedByUser(existing, currentUser)) {
              const key = existing.id.toUpperCase();
              if (!mapById.has(key)) {
                mapById.set(key, existing);
              }
            }
          }
          return Array.from(mapById.values());
        });

        setCurrentUser((prev) => {
          if (!prev) return prev;
          if (prev.id !== currentUser.id || prev.email.toLowerCase() !== cleanEmail) {
            return prev;
          }
          const existingInquiries = (prev.inquiries || []).filter(
            (i) => doesInquiryBelongToUser(i, prev) && isRecordOwnedByUser(i, prev)
          );
          const seenIds = new Set(existingInquiries.map((i) => i.id.toUpperCase()));
          const mergedApps = [
            ...existingInquiries,
            ...validApps.filter((a) => !seenIds.has(a.id.toUpperCase()))
          ];
          return {
            ...prev,
            name: profile?.name || prev.name,
            phone: profile?.phone ?? prev.phone,
            address: profile?.address || prev.address,
            cityInNepal: profile?.cityInNepal || prev.cityInNepal,
            qualification: profile?.qualification || prev.qualification,
            currentEducation: profile?.currentEducation || prev.currentEducation,
            courseInterest: profile?.courseInterest || prev.courseInterest,
            avatar: profile?.avatar ?? prev.avatar,
            // Always accept empty arrays [] from backend profile (never retain stale/other user's saved items)
            savedUniversityIds: Array.isArray(profile?.savedUniversityIds)
              ? profile.savedUniversityIds
              : Array.isArray(prev.savedUniversityIds)
              ? prev.savedUniversityIds
              : [],
            savedScholarshipIds: Array.isArray(profile?.savedScholarshipIds)
              ? profile.savedScholarshipIds
              : Array.isArray(prev.savedScholarshipIds)
              ? prev.savedScholarshipIds
              : [],
            savedMatchProfile:
              profile?.savedMatchProfile ||
              prev.savedMatchProfile ||
              loadUserUniMatchDefaults(prev) ||
              undefined,
            inquiries: mergedApps
          };
        });
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [currentUser?.id, currentUser?.email]);

  // Lazy-load Online Admission Applications & Real-Time Channel Subscription only when Admission, Dashboard, or Admin tab is active
  useEffect(() => {
    const needsAdmissions =
      activeTab === 'admission' || activeTab === 'dashboard' || activeTab === 'admin';
    if (!needsAdmissions) return;

    let isMounted = true;
    const targetEmail =
      activeTab === 'admin' ? undefined : (currentUser?.email || '').trim().toLowerCase();
    const targetUserId = activeTab === 'admin' ? undefined : (currentUser?.id || '').trim();
    const syncKey = activeTab === 'admin' ? 'admin_all' : `user_${targetUserId}_${targetEmail}`;

    if (
      (activeTab === 'admin' || Boolean(targetEmail)) &&
      hasSyncedAdmissionsRef.current !== syncKey
    ) {
      hasSyncedAdmissionsRef.current = syncKey;
      runWithDelayedLoader(
        () => onlineAdmissionService.fetchOnlineAdmissionApplications(targetEmail, targetUserId),
        (visible) => {
          if (isMounted) setIsTabTransitioning(visible);
        },
        HEAVY_TASK_LOADER_THRESHOLD_MS
      )
        .then((liveApps) => {
          if (!isMounted || !Array.isArray(liveApps)) return;
          const scopedLiveApps =
            activeTab === 'admin'
              ? liveApps
              : liveApps.filter((item) => isRecordOwnedByUser(item, currentUser));
          setAllInquiries((prev) => {
            const mapById = new Map<string, AdmissionInquiry>();
            for (const item of scopedLiveApps) {
              if (!isLegacyMockInquiry(item, targetEmail, currentUser?.name)) {
                mapById.set(item.id.toUpperCase(), item);
              }
            }
            for (const existing of prev) {
              if (activeTab !== 'admin' && !isRecordOwnedByUser(existing, currentUser)) continue;
              const key = existing.id.toUpperCase();
              if (!mapById.has(key) && !isLegacyMockInquiry(existing, targetEmail, currentUser?.name)) {
                mapById.set(key, existing);
              }
            }
            return Array.from(mapById.values());
          });
        })
        .catch(() => {});
    }

    const unsubscribeRealtime = onlineAdmissionService.subscribeToOnlineAdmissions(
      ({ eventType, oldRow, mappedInquiry }) => {
        if (!isMounted) return;

        if (eventType === 'DELETE' && oldRow) {
          const targetId = String(oldRow.tracking_id || oldRow.id || '').toUpperCase();
          if (!targetId) return;
          setAllInquiries((prev) => prev.filter((item) => item.id.toUpperCase() !== targetId));
          setCurrentUser((prev) =>
            prev
              ? {
                  ...prev,
                  inquiries: (prev.inquiries || []).filter((item) => item.id.toUpperCase() !== targetId)
                }
              : prev
          );
          return;
        }

        if (mappedInquiry && !isLegacyMockInquiry(mappedInquiry, currentUser?.email, currentUser?.name)) {
          const belongsToActiveStudent =
            activeTab === 'admin' ||
            (Boolean(currentUser) &&
              doesInquiryBelongToUser(mappedInquiry, currentUser) &&
              isRecordOwnedByUser(mappedInquiry, currentUser));
          if (!belongsToActiveStudent) return;

          const targetId = mappedInquiry.id.toUpperCase();
          const mergeInquiryList = (list: AdmissionInquiry[]): AdmissionInquiry[] => {
            const exists = list.some((item) => item.id.toUpperCase() === targetId);
            if (exists) {
              return list.map((item) =>
                item.id.toUpperCase() === targetId
                  ? {
                      ...item,
                      status: mappedInquiry.status,
                      counselorNotes: mappedInquiry.counselorNotes || item.counselorNotes,
                      updatedAt: mappedInquiry.updatedAt
                    }
                  : item
              );
            }
            return [mappedInquiry, ...list];
          };

          setAllInquiries((prev) => mergeInquiryList(prev));
          setCurrentUser((prev) => {
            if (!prev) return prev;
            if (!doesInquiryBelongToUser(mappedInquiry, prev) || !isRecordOwnedByUser(mappedInquiry, prev)) {
              return prev;
            }
            return {
              ...prev,
              inquiries: mergeInquiryList(prev.inquiries || [])
            };
          });
        }
      }
    );

    return () => {
      isMounted = false;
      unsubscribeRealtime();
    };
  }, [activeTab, currentUser?.id, currentUser?.email, currentUser?.name]);

  // Push CMS State to Backend whenever Owner mutates catalog/configs
  const pushCmsStateToBackend = useCallback((
    partialState: Record<string, any>,
    auditAction?: string,
    auditDetails?: string
  ) => {
    void ensureOwnerSession().then((token) => {
      if (!token) return;
      fetch('/api/cms/state', {
        method: 'POST',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          cmsState: partialState,
          auditAction,
          auditDetails,
          actor: adminActorName || 'UniKhoj Owner'
        })
      }).catch(() => {});
    });
  }, [ensureOwnerSession, adminActorName]);

  // Hydrate admin leads only after an authenticated Owner session exists
  useEffect(() => {
    if (activeTab === 'admin' && adminToken) {
      void fetchAdminLeads();
    }
  }, [activeTab, adminToken]);

  // Owner Login (memory-only token + HttpOnly server cookie)
  const adminLogin = async (
    email: string,
    pass: string,
    _role: AdminRole = 'owner',
    actorName?: string
  ) => {
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        credentials: 'include',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: email, email, password: pass, role: 'owner', name: actorName })
      });
      const data = await res.json();
      if (res.ok && data.token) {
        const resolvedName: string = data.user?.name || actorName || email || 'UniKhoj Admin';
        adminTokenRef.current = data.token;
        setAdminToken(data.token);
        setAdminRoleState('owner');
        setAdminActorName(resolvedName);
        await Promise.allSettled([fetchAdminLeads(), fetchAdminStudents()]);
        return { success: true };
      }
      return { success: false, error: data.error || 'Invalid Admin ID or Password' };
    } catch {
      return { success: false, error: 'Could not connect to authentication server.' };
    }
  };

  const adminLogout = () => {
    recordAdminAudit('Admin Logged Out', `${adminActorName} signed out of the Admin Panel.`);
    void fetch('/api/admin/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
    adminTokenRef.current = null;
    setAdminToken(null);
    if (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin/')) {
      window.history.replaceState({}, '', '/admin');
    }
    setActiveTab('admin');
  };

  // Update lead status
  const updateLeadStatus = async (
    leadId: string,
    status: any,
    notes?: string,
    assignedStaff?: string,
    followUpDate?: string,
    extra?: { contactStatus?: string; verificationStatus?: string }
  ): Promise<boolean> => {
    try {
      const token = await ensureOwnerSession();
      if (!token) return false;
      const payload: Record<string, any> = {};
      if (status !== undefined && status !== null && String(status).trim() !== '') {
        payload.leadStatus = status;
      }
      if (notes !== undefined) payload.followUpNotes = notes;
      if (assignedStaff !== undefined) payload.assignedStaff = assignedStaff;
      if (followUpDate !== undefined) payload.followUpDate = followUpDate;
      if (extra?.contactStatus) payload.contactStatus = extra.contactStatus;
      if (extra?.verificationStatus) payload.verificationStatus = extra.verificationStatus;

      const res = await fetch(`/api/admin/leads/${encodeURIComponent(leadId)}`, {
        method: 'PATCH',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const data = await res.json();
        setStudentLeads(prev => prev.map(l => l.id === leadId ? data.lead : l));
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  // Retry lead notification email
  const retryLeadEmail = async (leadId: string) => {
    try {
      const token = await ensureOwnerSession();
      if (!token) return { success: false, message: 'Owner session required.' };
      const res = await fetch(`/api/admin/leads/${leadId}/retry-email`, {
        method: 'POST',
        cache: 'no-store',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await res.json();
      if (data.lead) {
        setStudentLeads(prev => prev.map(l => l.id === leadId ? data.lead : l));
      }
      return { success: data.success, message: data.message };
    } catch (err: any) {
      return { success: false, message: err.message };
    }
  };

  // Export CSV
  const exportLeadsCsv = async () => {
    try {
      const token = await ensureOwnerSession();
      if (!token) return;
      const res = await fetch('/api/admin/export-csv', {
        cache: 'no-store',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `unikhoj-leads-${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error('Error exporting CSV:', err);
    }
  };


  // Browser popstate listener for back/forward navigation
  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname;
      setCurrentPath(path);
      const matchedTab = pathToTab(path);
      setActiveTabState(matchedTab);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const resetTabToRoot = useCallback((tab: NavigationTab) => {
    // Always close shared modals/drawers associated with any section
    setSelectedUniForModal(null);
    setSelectedScholarshipForModal(null);
    setAdmissionInquiryState((prev) => (prev.isOpen ? { ...prev, isOpen: false } : prev));

    if (tab === 'admission') {
      setAdmissionViewMode('tracking');
      setInquiryPreselected({ uni: null, course: null });
    }

    tabScrollPositionsRef.current[tab] = 0;

    setTabResetKeys((prev) => ({
      ...prev,
      [tab]: (prev[tab] || 0) + 1
    }));

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(GLOBAL_TAB_RESET_EVENT, { detail: { tab } })
      );
      const rootPath = tabToPath(tab);
      if (shouldPushHistoryForTabClick(window.location.pathname, rootPath)) {
        try {
          window.history.replaceState({ tab }, '', rootPath);
        } catch {
          // ignore history errors
        }
        setCurrentPath(rootPath);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
      document.documentElement?.scrollTo?.({ top: 0, behavior: 'smooth' });
      document.body?.scrollTo?.({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleNavTabClick = useCallback((tab: NavigationTab, updateUrl = true) => {
    const decision = resolveNavTabAction(activeTabRef.current, tab);

    if (decision.action === 'reset_to_root') {
      resetTabToRoot(tab);
      return;
    }

    if (typeof window !== 'undefined') {
      tabScrollPositionsRef.current[activeTabRef.current] = 0;
    }

    // Close modals and reset target tab's stale nested states on tab switch too
    setSelectedUniForModal(null);
    setSelectedScholarshipForModal(null);
    setAdmissionInquiryState((prev) => (prev.isOpen ? { ...prev, isOpen: false } : prev));
    if (tab === 'admission') {
      setAdmissionViewMode('tracking');
      setInquiryPreselected({ uni: null, course: null });
    }
    setTabResetKeys((prev) => ({
      ...prev,
      [tab]: (prev[tab] || 0) + 1
    }));
    setActiveTabState(tab);

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(GLOBAL_TAB_RESET_EVENT, { detail: { tab } })
      );
      if (updateUrl) {
        const targetPath = tabToPath(tab);
        if (shouldPushHistoryForTabClick(window.location.pathname, targetPath)) {
          try {
            window.history.pushState({ tab }, '', targetPath);
          } catch {
            // ignore history errors
          }
          setCurrentPath(targetPath);
        }
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
      document.documentElement?.scrollTo?.({ top: 0, behavior: 'auto' });
      document.body?.scrollTo?.({ top: 0, behavior: 'auto' });
    }
  }, [resetTabToRoot]);

  const setActiveTab = useCallback((tab: NavigationTab, updateUrl = true) => {
    if (tab === activeTabRef.current) {
      resetTabToRoot(tab);
      return;
    }
    if (typeof window !== 'undefined') {
      tabScrollPositionsRef.current[activeTabRef.current] = window.scrollY;
    }
    setActiveTabState(tab);
    if (typeof window !== 'undefined') {
      if (updateUrl) {
        const targetPath = tabToPath(tab);
        if (shouldPushHistoryForTabClick(window.location.pathname, targetPath)) {
          try {
            window.history.pushState({ tab }, '', targetPath);
          } catch {
            // ignore history errors
          }
          setCurrentPath(targetPath);
        }
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [resetTabToRoot]);

  // Global Home Navigation: returns to "/" root from any page or modal, preserves user session
  const navigateToHome = useCallback(() => {
    handleNavTabClick('home', true);
  }, [handleNavTabClick]);

  // Silent activity tracking when student opens a university or scholarship profile modal
  useEffect(() => {
    if (!selectedUniForModal) return;
    trackStudentActivity({
      eventType: 'university_view',
      targetId: selectedUniForModal.id,
      targetName: selectedUniForModal.name,
      sourcePage: 'University Profile Modal',
      userId: currentUser?.id,
      studentEmail: currentUser?.email,
      studentPhone: currentUser?.phone,
      metadata: {
        universityName: selectedUniForModal.name,
        city: selectedUniForModal.city
      }
    });
  }, [selectedUniForModal?.id]);

  useEffect(() => {
    if (!selectedScholarshipForModal) return;
    trackStudentActivity({
      eventType: 'scholarship_view',
      targetId: selectedScholarshipForModal.id,
      targetName: selectedScholarshipForModal.title,
      sourcePage: 'Scholarship Profile Modal',
      userId: currentUser?.id,
      studentEmail: currentUser?.email,
      studentPhone: currentUser?.phone,
      metadata: {
        scholarshipTitle: selectedScholarshipForModal.title
      }
    });
  }, [selectedScholarshipForModal?.id]);

  // Sync featured/custom/edited/drafted universities to local storage (keep storage fast & under 5MB quota)
  useEffect(() => {
    try {
      const compactList = allUniversities.filter(
        (u) =>
          u.dataSource !== 'Supabase Live Directory (2026)' ||
          Boolean(u.isFeatured) ||
          Boolean(u.updatedBy) ||
          normalizePublishStatus(u.publishStatus) !== 'published'
      );
      localStorage.setItem(STORAGE_KEYS.UNIVERSITIES, JSON.stringify(compactList));
    } catch {
      // Ignore quota errors
    }
  }, [allUniversities]);

  // Real-time two-way synchronization listener across Admin & Public Website tabs + Supabase Realtime
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncFromStorage = () => {
      catalogService.invalidateUniversityCaches();
      setAllUniversities((prev) => {
        let nextList = [...prev];
        try {
          const savedUnisRaw = localStorage.getItem(STORAGE_KEYS.UNIVERSITIES);
          if (savedUnisRaw) {
            const savedUnis: University[] = JSON.parse(savedUnisRaw);
            if (Array.isArray(savedUnis) && savedUnis.length > 0) {
              const existingIds = new Set(nextList.map((u) => u.id));
              const existingNames = new Set(nextList.map((u) => normalizeUniOverrideKey(u.name)));
              for (const su of savedUnis) {
                if (!su || !su.id) continue;
                const norm = normalizeUniOverrideKey(su.name);
                if (existingIds.has(su.id) || existingNames.has(norm)) {
                  nextList = nextList.map((item) =>
                    item.id === su.id || normalizeUniOverrideKey(item.name) === norm
                      ? { ...item, ...su, id: item.id }
                      : item
                  );
                } else if (
                  Boolean(su.isFeatured) ||
                  Boolean(su.updatedBy) ||
                  normalizePublishStatus(su.publishStatus) !== 'published'
                ) {
                  nextList.unshift(su);
                  existingIds.add(su.id);
                  existingNames.add(norm);
                }
              }
            }
          }
        } catch {
          // ignore parse errors
        }
        const sorted = sortUniversitiesByNirfRanking(applyFeaturedOverridesToList(nextList));
        memoryMergedCatalog = sorted;
        return sorted;
      });
      try {
        const rawSch = localStorage.getItem(STORAGE_KEYS.SCHOLARSHIPS);
        if (rawSch) {
          const parsedSch = JSON.parse(rawSch);
          if (Array.isArray(parsedSch)) setAllScholarships(parsedSch);
        }
        const rawMentors = localStorage.getItem(STORAGE_KEYS.MENTORS);
        if (rawMentors) {
          const parsedMentors = JSON.parse(rawMentors);
          if (Array.isArray(parsedMentors)) {
            setAllMentors(parsedMentors.filter((m: any) => m && m.id && !isLegacySeededMentorId(m.id)));
          }
        }
        const rawRules = localStorage.getItem(STORAGE_KEYS.UNIMATCH_CONFIG);
        if (rawRules) {
          const parsedRules = JSON.parse(rawRules);
          if (parsedRules && typeof parsedRules === 'object') {
            setUniMatchConfig({ ...DEFAULT_UNIMATCH_RULES, ...parsedRules });
          }
        }
        const rawContent = localStorage.getItem(STORAGE_KEYS.WEBSITE_CONTENT);
        if (rawContent) {
          const parsedContent = JSON.parse(rawContent);
          if (parsedContent && typeof parsedContent === 'object') {
            setWebsiteContent({
              ...DEFAULT_WEBSITE_CONTENT,
              ...parsedContent,
              faqs: Array.isArray(parsedContent.faqs) ? parsedContent.faqs : DEFAULT_WEBSITE_CONTENT.faqs
            });
          }
        }
      } catch {
        // ignore parse errors
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (!e.key || Object.values(STORAGE_KEYS).includes(e.key)) {
        syncFromStorage();
      }
    };
    window.addEventListener('storage', handleStorage);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel('unikhoj_cms_live_sync');
        channel.onmessage = () => {
          syncFromStorage();
          void refreshCatalogFromBackend();
        };
      } catch {
        channel = null;
      }
    }

    const unsubscribeSupabaseRealtime = catalogService.subscribeToRealtimeUniversities(() => {
      syncFromStorage();
      void refreshCatalogFromBackend();
    });

    return () => {
      window.removeEventListener('storage', handleStorage);
      if (channel) channel.close();
      unsubscribeSupabaseRealtime();
    };
  }, [refreshCatalogFromBackend]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.DELETED_UNIVERSITIES, JSON.stringify(deletedUniversityIds));
  }, [deletedUniversityIds]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SCHOLARSHIPS, JSON.stringify(allScholarships));
  }, [allScholarships]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.DELETED_SCHOLARSHIPS, JSON.stringify(deletedScholarshipIds));
  }, [deletedScholarshipIds]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.UNIMATCH_CONFIG, JSON.stringify(uniMatchConfig));
  }, [uniMatchConfig]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.WEBSITE_CONTENT, JSON.stringify(websiteContent));
  }, [websiteContent]);

  useEffect(() => {
    try {
      if (allMentors.length === 0) {
        localStorage.removeItem(STORAGE_KEYS.MENTORS);
      } else {
        localStorage.setItem(STORAGE_KEYS.MENTORS, JSON.stringify(allMentors));
      }
    } catch {
      // ignore storage errors
    }
  }, [allMentors]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.QUESTIONS, JSON.stringify(questions));
  }, [questions]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.CURRENCY, currency);
  }, [currency]);

  // Load user-specific comparison list whenever the logged-in user changes
  useEffect(() => {
    setCompareList(readUserCompareList(currentUser));
  }, [currentUser?.id, currentUser?.email]);

  useEffect(() => {
    if (typeof localStorage !== 'undefined') {
      const key = getUserCompareStorageKey(currentUser);
      localStorage.setItem(key, JSON.stringify(compareList));
    }
  }, [compareList, currentUser?.id, currentUser?.email]);

  useEffect(() => {
    // Purge legacy unscoped user/inquiry keys so cross-account data can never persist in localStorage
    try {
      localStorage.removeItem(STORAGE_KEYS.ALL_INQUIRIES);
      localStorage.removeItem(STORAGE_KEYS.USER);
      localStorage.removeItem(STORAGE_KEYS.STORIES);
    } catch {
      // ignore storage access issues
    }
  }, []);

  useEffect(() => {
    if (currentUser && currentUser.id) {
      if (typeof localStorage !== 'undefined') {
        writeScopedUserCache(localStorage, 'unikhoj_user_profile', currentUser.id, currentUser);
      }
      if (currentUser.role !== 'admin') {
        setRegisteredStudents(prev => {
          const exists = prev.some(u => u.id === currentUser.id || u.email === currentUser.email);
          if (exists) {
            return prev.map(u => (u.id === currentUser.id || u.email === currentUser.email ? currentUser : u));
          }
          return [currentUser, ...prev];
        });
      }
    }
  }, [currentUser]);

  // Direct Owner Control Center access on /admin (strictly isolated from public pages)
  const isOnAdminRoute =
    activeTab === 'admin' ||
    currentPath === '/admin' ||
    currentPath.startsWith('/admin/') ||
    (typeof window !== 'undefined' &&
      (window.location.pathname === '/admin' ||
        window.location.pathname.startsWith('/admin/') ||
        window.location.hostname.startsWith('admin.')));
  const isAdmin = Boolean(isOnAdminRoute);
  const toggleAdminMode = (_stayOnPage = false) => {
    if (isOnAdminRoute) {
      setActiveTab('home');
    } else {
      void ensureOwnerSession();
      setActiveTab('admin');
    }
  };

  // Compare functions (strictly tied to current user account / active session)
  const syncUserCompareList = (nextList: string[]) => {
    setCompareList(nextList);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(getUserCompareStorageKey(currentUser), JSON.stringify(nextList));
    }
    if (currentUser) {
      setCurrentUser((prev) => (prev ? { ...prev, compareListIds: nextList } : prev));
    }
  };

  const addToCompare = (id: string): boolean => {
    if (compareList.includes(id)) {
      return false;
    }
    if (compareList.length >= 3) {
      return false;
    }
    const nextList = [...compareList, id];
    syncUserCompareList(nextList);
    const uni = allUniversities.find((u) => u.id === id);
    trackStudentActivity({
      eventType: 'compare_add',
      targetId: id,
      targetName: uni?.name || id,
      sourcePage: 'University Compare',
      userId: currentUser?.id,
      studentEmail: currentUser?.email,
      studentPhone: currentUser?.phone,
      metadata: uni?.name ? { universityName: uni.name } : undefined
    });
    return true;
  };

  const removeFromCompare = (id: string) => {
    const nextList = compareList.filter(item => item !== id);
    syncUserCompareList(nextList);
  };

  const clearCompare = () => {
    syncUserCompareList([]);
  };

  // Save / Bookmark with real-time Supabase persistence
  const savedUniversities = currentUser?.savedUniversityIds || [];
  const toggleSaveUniversity = (id: string) => {
    if (!currentUser) return;
    const exists = savedUniversities.includes(id);
    const updated = exists
      ? savedUniversities.filter((item) => item !== id)
      : [...savedUniversities, id];
    const nextUser: UserAccount = {
      ...currentUser,
      savedUniversityIds: updated
    };
    setCurrentUser(nextUser);
    void studentService.syncStudentProfile(nextUser, false).catch(() => {});
    if (!exists) {
      const uni = allUniversities.find((u) => u.id === id);
      trackStudentActivity({
        eventType: 'item_saved',
        targetId: id,
        targetName: uni?.name || id,
        sourcePage: 'Saved Universities',
        userId: currentUser.id,
        studentEmail: currentUser.email,
        studentPhone: currentUser.phone,
        metadata: {
          itemType: 'university',
          universityName: uni?.name || id
        }
      });
    }
  };

  const savedScholarships = currentUser?.savedScholarshipIds || [];
  const toggleSaveScholarship = (id: string) => {
    if (!currentUser) return;
    const exists = savedScholarships.includes(id);
    const updated = exists
      ? savedScholarships.filter((item) => item !== id)
      : [...savedScholarships, id];
    const nextUser: UserAccount = {
      ...currentUser,
      savedScholarshipIds: updated
    };
    setCurrentUser(nextUser);
    void studentService.syncStudentProfile(nextUser, false).catch(() => {});
    if (!exists) {
      const sch = allScholarships.find((s) => s.id === id);
      trackStudentActivity({
        eventType: 'item_saved',
        targetId: id,
        targetName: sch?.title || id,
        sourcePage: 'Saved Scholarships',
        userId: currentUser.id,
        studentEmail: currentUser.email,
        studentPhone: currentUser.phone,
        metadata: {
          itemType: 'scholarship',
          scholarshipTitle: sch?.title || id
        }
      });
    }
  };

  // Admission inquiry
  const startAdmissionInquiry = (uni?: University, course?: UniversityCourse, source = 'Explore Universities') => {
    setInquiryPreselected({
      uni: uni || null,
      course: course || null
    });
    setSelectedUniForModal(null);
    openAdmissionInquiry(
      uni?.name || 'General Admission',
      source,
      course?.name || ''
    );
    trackStudentActivity({
      eventType: 'admission_started',
      targetId: uni?.id || 'general-admission',
      targetName: uni?.name || 'General Admission Inquiry',
      sourcePage: source,
      userId: currentUser?.id,
      studentEmail: currentUser?.email,
      studentPhone: currentUser?.phone,
      metadata: {
        universityName: uni?.name,
        courseName: course?.name
      }
    });
  };

  const submitInquiry = (inquiryData: Omit<AdmissionInquiry, 'id' | 'createdAt' | 'updatedAt' | 'missingDocumentsCount'> & { id?: string }): AdmissionInquiry => {
    const newId = inquiryData.id || `US-${Math.floor(100000 + Math.random() * 900000)}`;
    const docs = Array.isArray(inquiryData.documents) ? inquiryData.documents : [];
    const missingCount = docs.filter(d => d.required && d.status !== 'Uploaded' && d.status !== 'Verified').length;
    const newInquiry: AdmissionInquiry = {
      ...inquiryData,
      id: newId,
      userId: currentUser?.id || inquiryData.userId || 'usr-guest-session',
      studentEmail: (currentUser?.email || inquiryData.studentEmail || '').trim().toLowerCase(),
      documents: docs,
      missingDocumentsCount: missingCount,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const targetKey = newId.trim().toUpperCase();
    setAllInquiries(prev => [
      newInquiry,
      ...prev.filter(item => item.id.trim().toUpperCase() !== targetKey)
    ]);

    setCurrentUser(prev => {
      if (!prev) return prev;
      const filteredExisting = (prev.inquiries || []).filter(
        item => item.id.trim().toUpperCase() !== targetKey
      );
      return {
        ...prev,
        inquiries: [newInquiry, ...filteredExisting]
      };
    });

    trackStudentActivity({
      eventType: 'inquiry_submit',
      targetId: newInquiry.id,
      targetName: newInquiry.selectedUniversityName || 'Online Admission Application',
      sourcePage: 'Admission Application',
      userId: currentUser?.id || newInquiry.userId,
      studentEmail: newInquiry.studentEmail,
      studentPhone: newInquiry.studentPhone,
      metadata: {
        universityName: newInquiry.selectedUniversityName,
        courseName: newInquiry.selectedCourseName,
        applicationId: newInquiry.id
      }
    });

    return newInquiry;
  };

  const updateInquiryStatus = (inquiryId: string, status: any, notes?: string) => {
    const updater = (inq: AdmissionInquiry) => {
      if (inq.id === inquiryId) {
        return {
          ...inq,
          status,
          counselorNotes: notes !== undefined ? notes : inq.counselorNotes,
          updatedAt: new Date().toISOString()
        };
      }
      return inq;
    };

    setAllInquiries(prev => prev.map(updater));
    if (currentUser) {
      setCurrentUser(prev => prev ? {
        ...prev,
        inquiries: prev.inquiries.map(updater)
      } : null);
    }
    onlineAdmissionService.updateOnlineAdmissionStatus(inquiryId, status, notes).catch(() => {});
    recordAdminAudit('Application Status Updated', `Updated inquiry ${inquiryId} to stage '${status}'.`);
  };

  const uploadDocumentToInquiry = (inquiryId: string, docId: string, fileData: { fileName: string; fileSize: string }) => {
    const updater = (inq: AdmissionInquiry) => {
      if (inq.id === inquiryId) {
        const updatedDocs = inq.documents.map(d => {
          if (d.id === docId) {
            return {
              ...d,
              status: 'Uploaded' as const,
              fileName: fileData.fileName,
              fileSize: fileData.fileSize,
              uploadedAt: new Date().toLocaleDateString('en-GB')
            };
          }
          return d;
        });
        const missingCount = updatedDocs.filter(d => d.required && d.status !== 'Uploaded' && d.status !== 'Verified').length;
        return {
          ...inq,
          documents: updatedDocs,
          missingDocumentsCount: missingCount,
          updatedAt: new Date().toISOString()
        };
      }
      return inq;
    };

    setAllInquiries(prev => prev.map(updater));
    if (currentUser) {
      setCurrentUser(prev => prev ? {
        ...prev,
        inquiries: prev.inquiries.map(updater)
      } : null);
    }
    const targetInquiry = allInquiries.find(i => i.id === inquiryId) || currentUser?.inquiries?.find(i => i.id === inquiryId);
    const targetDoc = targetInquiry?.documents?.find(d => d.id === docId);
    trackStudentActivity({
      eventType: 'document_uploaded',
      targetId: docId,
      targetName: targetDoc?.name || fileData.fileName || 'Admission Document',
      sourcePage: 'Admission Document Vault',
      userId: currentUser?.id,
      studentEmail: currentUser?.email || targetInquiry?.studentEmail,
      studentPhone: currentUser?.phone || targetInquiry?.studentPhone,
      metadata: {
        inquiryId,
        fileName: fileData.fileName,
        docType: targetDoc?.name || 'Admission Document',
        universityName: targetInquiry?.selectedUniversityName
      }
    });
  };

  const saveUniMatchProfile = (profile: UniMatchProfile, targetUser?: UserAccount | null) => {
    const activeUser = targetUser || currentUser;
    if (!activeUser) return;
    const savedDefaults = saveUserUniMatchDefaults(activeUser, profile);
    const updatedUser: UserAccount = {
      ...activeUser,
      name: savedDefaults.studentName?.trim() || activeUser.name,
      qualification: savedDefaults.currentQualification || activeUser.qualification,
      currentEducation: savedDefaults.currentQualification || activeUser.currentEducation,
      courseInterest: savedDefaults.preferredDegree || activeUser.courseInterest,
      marksPercentage: savedDefaults.percentage,
      savedMatchProfile: savedDefaults
    };
    setCurrentUser((prev) =>
      prev
        ? {
            ...prev,
            name: savedDefaults.studentName?.trim() || prev.name,
            qualification: savedDefaults.currentQualification || prev.qualification,
            currentEducation: savedDefaults.currentQualification || prev.currentEducation,
            courseInterest: savedDefaults.preferredDegree || prev.courseInterest,
            marksPercentage: savedDefaults.percentage,
            savedMatchProfile: savedDefaults
          }
        : updatedUser
    );
    void studentService.syncStudentProfile(updatedUser, false).catch(() => {});
  };

  // Owner CRUD for universities with instant optimistic UI + live backend DB persistence + cache invalidation
  const addUniversity = (uni: University) => {
    catalogService.invalidateUniversityCaches();
    const nowIso = new Date().toISOString();
    const isNowFeatured = Boolean(uni.isFeatured);
    const enriched: University = {
      ...uni,
      officialWebsite: sanitizeSafeUrl(uni.officialWebsite) || uni.officialWebsite,
      publishStatus: normalizePublishStatus(uni.publishStatus),
      isFeatured: isNowFeatured,
      featuredPriority: isNowFeatured ? 0 : undefined,
      featuredAt: isNowFeatured ? (uni.featuredAt || nowIso) : undefined,
      updatedAt: nowIso.split('T')[0],
      updatedBy: adminActorName || 'UniKhoj Owner'
    };
    const overrides = readFeaturedOverridesMap();
    registerOverrideKeysForUniversity(overrides, enriched, {
      isFeatured: isNowFeatured,
      featuredPriority: enriched.featuredPriority,
      featuredAt: enriched.featuredAt,
      publishStatus: enriched.publishStatus,
      tuitionFeeText: enriched.tuitionFeeText,
      courses: enriched.courses,
      overview: enriched.overview,
      placementStats: enriched.placementStats,
      hostelFeesAnnualINR: enriched.hostelFeesAnnualINR,
      scholarshipsAvailable: enriched.scholarshipsAvailable,
      updatedAt: enriched.updatedAt,
      updatedBy: enriched.updatedBy
    });
    writeFeaturedOverridesMap(overrides);

    setDeletedUniversityIds(prev => prev.filter(id => id !== enriched.id));
    setAllUniversities(prev => {
      const updated = sortUniversitiesByNirfRanking([
        enriched,
        ...prev.filter(item => item.id !== enriched.id)
      ]);
      memoryMergedCatalog = updated;
      if (typeof sessionStorage !== 'undefined') {
        try {
          sessionStorage.setItem(MERGED_SESSION_CACHE_KEY, JSON.stringify(updated));
        } catch {
          // ignore
        }
      }
      return updated;
    });

    void ensureOwnerSession().then((token) => {
      if (!token) return;
      fetch('/api/admin/universities', {
        method: 'POST',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ university: enriched })
      }).catch(() => {});
    });
    broadcastCmsLiveUpdate('UNIVERSITY_CREATED', { id: enriched.id, name: enriched.name });
    recordAdminAudit('University Created', `Added university '${enriched.name}' (${enriched.publishStatus}).`);
  };

  const updateUniversity = (uni: University) => {
    catalogService.invalidateUniversityCaches();
    const nowIso = new Date().toISOString();
    const isNowFeatured = Boolean(uni.isFeatured);
    const enriched: University = {
      ...uni,
      officialWebsite: sanitizeSafeUrl(uni.officialWebsite) || uni.officialWebsite,
      publishStatus: normalizePublishStatus(uni.publishStatus),
      isFeatured: isNowFeatured,
      featuredPriority: isNowFeatured ? 0 : undefined,
      featuredAt: isNowFeatured ? (uni.featuredAt || nowIso) : undefined,
      updatedAt: nowIso.split('T')[0],
      updatedBy: adminActorName || 'UniKhoj Owner'
    };
    const overrides = readFeaturedOverridesMap();
    const overrideEntry: FeaturedOverrideMeta = {
      isFeatured: isNowFeatured,
      featuredPriority: enriched.featuredPriority,
      featuredAt: enriched.featuredAt,
      publishStatus: enriched.publishStatus,
      tuitionFeeText: enriched.tuitionFeeText,
      courses: enriched.courses,
      overview: enriched.overview,
      placementStats: enriched.placementStats,
      hostelFeesAnnualINR: enriched.hostelFeesAnnualINR,
      scholarshipsAvailable: enriched.scholarshipsAvailable,
      updatedAt: enriched.updatedAt,
      updatedBy: enriched.updatedBy
    };
    registerOverrideKeysForUniversity(overrides, enriched, overrideEntry);
    writeFeaturedOverridesMap(overrides);

    setAllUniversities(prev => {
      const normTarget = normalizeUniOverrideKey(enriched.name);
      const canonTarget = getCanonicalUniversityInstitutionKey(enriched.name, enriched.shortName);
      let matched = false;
      const mapped = prev.map(item => {
        if (
          item.id === enriched.id ||
          normalizeUniOverrideKey(item.name) === normTarget ||
          (canonTarget && getCanonicalUniversityInstitutionKey(item.name, item.shortName) === canonTarget)
        ) {
          matched = true;
          return { ...enriched, id: item.id };
        }
        return item;
      });
      if (!matched) {
        mapped.unshift(enriched);
      }
      const updated = sortUniversitiesByNirfRanking(applyFeaturedOverridesToList(mapped));
      memoryMergedCatalog = updated;
      if (typeof sessionStorage !== 'undefined') {
        try {
          sessionStorage.setItem(MERGED_SESSION_CACHE_KEY, JSON.stringify(updated));
        } catch {
          // ignore
        }
      }
      return updated;
    });

    void ensureOwnerSession().then((token) => {
      if (!token) return;
      fetch('/api/admin/universities', {
        method: 'POST',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ university: enriched })
      }).catch(() => {});
    });
    broadcastCmsLiveUpdate('UNIVERSITY_UPDATED', { id: enriched.id, name: enriched.name });
    recordAdminAudit('University Updated', `Updated university '${enriched.name}' (status: ${enriched.publishStatus}, featured: ${Boolean(enriched.isFeatured)}).`);
  };

  const toggleUniversityFeatured = (id: string, nextFeatured?: boolean) => {
    catalogService.invalidateUniversityCaches();
    const target = allUniversities.find(u => u.id === id);
    if (!target) return;
    const isNowFeatured = typeof nextFeatured === 'boolean' ? nextFeatured : !Boolean(target.isFeatured);
    const nowIso = new Date().toISOString();
    const updatedUni: University = {
      ...target,
      isFeatured: isNowFeatured,
      featuredPriority: isNowFeatured ? 0 : undefined,
      featuredAt: isNowFeatured ? nowIso : undefined,
      updatedAt: nowIso.split('T')[0],
      updatedBy: adminActorName || 'UniKhoj Owner'
    };

    const overrides = readFeaturedOverridesMap();
    const overrideEntry: FeaturedOverrideMeta = {
      ...(overrides[id] || {}),
      isFeatured: isNowFeatured,
      featuredPriority: updatedUni.featuredPriority,
      featuredAt: updatedUni.featuredAt,
      publishStatus: normalizePublishStatus(updatedUni.publishStatus),
      updatedAt: updatedUni.updatedAt,
      updatedBy: updatedUni.updatedBy
    };
    registerOverrideKeysForUniversity(overrides, updatedUni, overrideEntry);
    writeFeaturedOverridesMap(overrides);

    setAllUniversities(prev => {
      const toggled = applyUniversityQuickToggle(
        prev,
        id,
        {
          isFeatured: isNowFeatured,
          featuredPriority: updatedUni.featuredPriority,
          featuredAt: updatedUni.featuredAt
        },
        adminActorName || 'UniKhoj Owner'
      );
      const updated = sortUniversitiesByNirfRanking(applyFeaturedOverridesToList(toggled));
      memoryMergedCatalog = updated;
      if (typeof sessionStorage !== 'undefined') {
        try {
          sessionStorage.setItem(MERGED_SESSION_CACHE_KEY, JSON.stringify(updated));
        } catch {
          // ignore
        }
      }
      return updated;
    });

    void ensureOwnerSession().then((token) => {
      if (!token) return;
      fetch(`/api/admin/universities/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          name: updatedUni.name,
          shortName: updatedUni.shortName,
          isFeatured: isNowFeatured,
          featuredPriority: updatedUni.featuredPriority,
          featuredAt: updatedUni.featuredAt,
          publishStatus: normalizePublishStatus(updatedUni.publishStatus),
          updatedBy: adminActorName || 'UniKhoj Owner'
        })
      }).catch(() => {});
    });
    broadcastCmsLiveUpdate('UNIVERSITY_FEATURED_TOGGLED', { id, isFeatured: isNowFeatured });
    recordAdminAudit(
      isNowFeatured ? 'University Marked Featured' : 'University Unfeatured',
      `${isNowFeatured ? 'Pinned' : 'Unpinned'} '${updatedUni.name}' as Featured University.`
    );
  };

  const toggleUniversityPublic = (id: string, nextStatus?: University['publishStatus']) => {
    catalogService.invalidateUniversityCaches();
    const target = allUniversities.find(u => u.id === id);
    if (!target) return;
    const currentStatus = normalizePublishStatus(target.publishStatus);
    const resolvedStatus: University['publishStatus'] =
      nextStatus !== undefined
        ? normalizePublishStatus(nextStatus)
        : currentStatus === 'published'
          ? 'draft'
          : 'published';
    const nowIso = new Date().toISOString();
    const updatedUni: University = {
      ...target,
      publishStatus: resolvedStatus,
      updatedAt: nowIso.split('T')[0],
      updatedBy: adminActorName || 'UniKhoj Owner'
    };

    const overrides = readFeaturedOverridesMap();
    const overrideEntry: FeaturedOverrideMeta = {
      ...(overrides[id] || {}),
      isFeatured: Boolean(updatedUni.isFeatured),
      featuredPriority: updatedUni.featuredPriority,
      featuredAt: updatedUni.featuredAt,
      publishStatus: resolvedStatus,
      updatedAt: updatedUni.updatedAt,
      updatedBy: updatedUni.updatedBy
    };
    registerOverrideKeysForUniversity(overrides, updatedUni, overrideEntry);
    writeFeaturedOverridesMap(overrides);

    setAllUniversities(prev => {
      const toggled = applyUniversityQuickToggle(
        prev,
        id,
        { publishStatus: resolvedStatus },
        adminActorName || 'UniKhoj Owner'
      );
      const updated = sortUniversitiesByNirfRanking(applyFeaturedOverridesToList(toggled));
      memoryMergedCatalog = updated;
      if (typeof sessionStorage !== 'undefined') {
        try {
          sessionStorage.setItem(MERGED_SESSION_CACHE_KEY, JSON.stringify(updated));
        } catch {
          // ignore
        }
      }
      return updated;
    });

    void ensureOwnerSession().then((token) => {
      if (!token) return;
      fetch(`/api/admin/universities/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          name: updatedUni.name,
          shortName: updatedUni.shortName,
          publishStatus: resolvedStatus,
          isFeatured: Boolean(updatedUni.isFeatured),
          updatedBy: adminActorName || 'UniKhoj Owner'
        })
      }).catch(() => {});
    });
    broadcastCmsLiveUpdate('UNIVERSITY_VISIBILITY_TOGGLED', { id, publishStatus: resolvedStatus });
    recordAdminAudit(
      resolvedStatus === 'published' ? 'University Published' : 'University Moved to Draft',
      `Set '${updatedUni.name}' visibility to ${resolvedStatus}.`
    );
  };

  // Owner CRUD for Courses (persists to live DB & syncs straight to Universities & public filters)
  const addCourse = async (course: StandaloneCourseRecord) => {
    catalogService.invalidateUniversityCaches();
    const record: StandaloneCourseRecord = {
      ...course,
      id: course.id || `crs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      updatedAt: new Date().toISOString().split('T')[0],
      updatedBy: adminActorName || 'UniKhoj Owner'
    };
    setCourses(prev => [record, ...prev.filter(c => !(c.id === record.id && c.universityId === record.universityId))]);
    setAllUniversities(prev => {
      const next = applyCourseMutationToUniversities(prev, 'upsert', record);
      memoryMergedCatalog = next;
      return next;
    });
    const token = await ensureOwnerSession();
    if (token) {
      await fetch('/api/admin/courses', {
        method: 'POST',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ course: record })
      }).catch(() => {});
    }
    broadcastCmsLiveUpdate('COURSE_CREATED', record);
    recordAdminAudit('Course Added', `Added course '${record.name}' to ${record.universityName || record.universityId}.`);
  };

  const updateCourse = async (course: StandaloneCourseRecord & { previousUniversityId?: string }) => {
    catalogService.invalidateUniversityCaches();
    const record: StandaloneCourseRecord = {
      ...course,
      updatedAt: new Date().toISOString().split('T')[0],
      updatedBy: adminActorName || 'UniKhoj Owner'
    };
    setCourses(prev => {
      const exists = prev.some(c => c.id === record.id);
      return exists ? prev.map(c => (c.id === record.id ? record : c)) : [record, ...prev];
    });
    setAllUniversities(prev => {
      const next = applyCourseMutationToUniversities(prev, 'upsert', {
        ...record,
        previousUniversityId: course.previousUniversityId
      });
      memoryMergedCatalog = next;
      return next;
    });
    const token = await ensureOwnerSession();
    if (token) {
      await fetch(`/api/admin/courses/${encodeURIComponent(record.id)}`, {
        method: 'PUT',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          course: { ...record, previousUniversityId: course.previousUniversityId }
        })
      }).catch(() => {});
    }
    broadcastCmsLiveUpdate('COURSE_UPDATED', record);
    recordAdminAudit('Course Updated', `Updated course '${record.name}' (${record.universityName || record.universityId}).`);
  };

  const deleteCourse = async (courseId: string, universityId: string) => {
    catalogService.invalidateUniversityCaches();
    setCourses(prev => prev.filter(c => !(c.id === courseId && (!universityId || c.universityId === universityId))));
    setAllUniversities(prev => {
      const next = applyCourseMutationToUniversities(prev, 'delete', { id: courseId, universityId });
      memoryMergedCatalog = next;
      return next;
    });
    const token = await ensureOwnerSession();
    if (token) {
      await fetch(
        `/api/admin/courses/${encodeURIComponent(courseId)}?universityId=${encodeURIComponent(universityId)}`,
        {
          method: 'DELETE',
          cache: 'no-store',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ universityId })
        }
      ).catch(() => {});
    }
    broadcastCmsLiveUpdate('COURSE_DELETED', { courseId, universityId });
    recordAdminAudit('Course Deleted', `Removed course '${courseId}' from university '${universityId}'.`);
  };

  // Owner CRUD for Student Mentors (Strict Zero-Default, live backend DB sync)
  const addMentor = (mentor: SeniorMentor) => {
    const normalized: SeniorMentor = {
      ...mentor,
      id:
        mentor.id && !isLegacySeededMentorId(mentor.id)
          ? mentor.id
          : `mentor-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      avatarUrl: sanitizeSafeUrl(mentor.avatarUrl) || '',
      isActive: mentor.isActive !== false,
      createdAt: mentor.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    setAllMentors(prev => [normalized, ...prev.filter(m => m.id !== normalized.id)]);
    void ensureOwnerSession().then((token) => {
      if (!token) return;
      fetch('/api/admin/mentors', {
        method: 'POST',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ mentor: normalized })
      })
        .then(r => (r.ok ? r.json() : null))
        .then(data => {
          if (Array.isArray(data?.mentors)) {
            setAllMentors(data.mentors);
          }
        })
        .catch(() => {});
    });
    broadcastCmsLiveUpdate('MENTOR_ADDED', normalized);
    recordAdminAudit('Student Mentor Added', `Added student mentor '${normalized.name}' (${normalized.currentUniversity}).`);
  };

  const updateMentor = (mentor: SeniorMentor) => {
    const normalized: SeniorMentor = {
      ...mentor,
      avatarUrl: sanitizeSafeUrl(mentor.avatarUrl) || '',
      isActive: mentor.isActive !== false,
      updatedAt: new Date().toISOString()
    };
    setAllMentors(prev => prev.map(m => (m.id === normalized.id ? normalized : m)));
    void ensureOwnerSession().then((token) => {
      if (!token) return;
      fetch(`/api/admin/mentors/${encodeURIComponent(normalized.id)}`, {
        method: 'PUT',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ mentor: normalized })
      })
        .then(r => (r.ok ? r.json() : null))
        .then(data => {
          if (Array.isArray(data?.mentors)) {
            setAllMentors(data.mentors);
          }
        })
        .catch(() => {});
    });
    broadcastCmsLiveUpdate('MENTOR_UPDATED', normalized);
    recordAdminAudit('Student Mentor Updated', `Updated student mentor '${normalized.name}'.`);
  };

  const toggleMentorActive = (id: string, nextActive?: boolean) => {
    const target = allMentors.find(m => m.id === id);
    if (!target) return;
    const resolvedActive = typeof nextActive === 'boolean' ? nextActive : target.isActive === false;
    const updatedMentor: SeniorMentor = {
      ...target,
      isActive: resolvedActive,
      updatedAt: new Date().toISOString()
    };
    setAllMentors(prev => prev.map(m => (m.id === id ? updatedMentor : m)));
    void ensureOwnerSession().then((token) => {
      if (!token) return;
      fetch(`/api/admin/mentors/${encodeURIComponent(id)}`, {
        method: 'PUT',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ mentor: updatedMentor })
      })
        .then(r => (r.ok ? r.json() : null))
        .then(data => {
          if (Array.isArray(data?.mentors)) {
            setAllMentors(data.mentors);
          }
        })
        .catch(() => {});
    });
    broadcastCmsLiveUpdate('MENTOR_TOGGLED', { id, isActive: resolvedActive });
    recordAdminAudit(
      resolvedActive ? 'Student Mentor Activated' : 'Student Mentor Paused',
      `${resolvedActive ? 'Published' : 'Hidden'} mentor '${target.name}' on public Connect page.`
    );
  };

  const deleteMentor = (id: string) => {
    const target = allMentors.find(m => m.id === id);
    setAllMentors(prev => prev.filter(m => m.id !== id));
    void ensureOwnerSession().then((token) => {
      if (!token) return;
      fetch(`/api/admin/mentors/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        cache: 'no-store',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })
        .then(r => (r.ok ? r.json() : null))
        .then(data => {
          if (Array.isArray(data?.mentors)) {
            setAllMentors(data.mentors);
          }
        })
        .catch(() => {});
    });
    broadcastCmsLiveUpdate('MENTOR_DELETED', { id });
    recordAdminAudit('Student Mentor Deleted', `Removed student mentor '${target?.name || id}'.`);
  };

  const deleteUniversity = (id: string) => {
    catalogService.invalidateUniversityCaches();
    const target = allUniversities.find(u => u.id === id);
    const nextDeleted = Array.from(new Set([...deletedUniversityIds, id]));
    setDeletedUniversityIds(nextDeleted);
    localStorage.setItem(STORAGE_KEYS.DELETED_UNIVERSITIES, JSON.stringify(nextDeleted));
    setAllUniversities(prev => {
      const updated = prev.filter(item => item.id !== id);
      memoryMergedCatalog = updated;
      return updated;
    });
    void ensureOwnerSession().then((token) => {
      if (!token) return;
      fetch(`/api/admin/universities/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        cache: 'no-store',
        headers: { 'Authorization': `Bearer ${token}` }
      }).catch(() => {});
    });
    broadcastCmsLiveUpdate('UNIVERSITY_DELETED', { id });
    setCompareList(prev => prev.filter(item => item !== id));
    recordAdminAudit('University Deleted', `Permanently deleted university '${target?.name || id}'.`);
  };

  // Owner CRUD for scholarships with live backend DB synchronization
  const addScholarship = (sch: Scholarship) => {
    const enriched: Scholarship = {
      ...sch,
      officialLink: sanitizeSafeUrl(sch.officialLink) || sch.officialLink,
      publishStatus: sch.publishStatus || 'published',
      updatedAt: new Date().toISOString().split('T')[0],
      updatedBy: adminActorName || 'UniKhoj Owner'
    };
    setDeletedScholarshipIds(prev => prev.filter(id => id !== enriched.id));
    setAllScholarships(prev => {
      const updated = [enriched, ...prev.filter(item => item.id !== enriched.id)];
      localStorage.setItem(STORAGE_KEYS.SCHOLARSHIPS, JSON.stringify(updated));
      return updated;
    });
    void ensureOwnerSession().then((token) => {
      if (!token) return;
      fetch('/api/admin/scholarships', {
        method: 'POST',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ scholarship: enriched })
      }).catch(() => {});
    });
    broadcastCmsLiveUpdate('SCHOLARSHIP_CREATED', { id: enriched.id });
    recordAdminAudit('Scholarship Created', `Created scholarship '${enriched.title}' (${enriched.status}, ${enriched.publishStatus}).`);
  };

  const updateScholarship = (sch: Scholarship) => {
    const enriched: Scholarship = {
      ...sch,
      officialLink: sanitizeSafeUrl(sch.officialLink) || sch.officialLink,
      publishStatus: sch.publishStatus || 'published',
      updatedAt: new Date().toISOString().split('T')[0],
      updatedBy: adminActorName || 'UniKhoj Owner'
    };
    setAllScholarships(prev => {
      const updated = prev.map(item => (item.id === enriched.id ? enriched : item));
      localStorage.setItem(STORAGE_KEYS.SCHOLARSHIPS, JSON.stringify(updated));
      return updated;
    });
    void ensureOwnerSession().then((token) => {
      if (!token) return;
      fetch(`/api/admin/scholarships/${encodeURIComponent(enriched.id)}`, {
        method: 'PUT',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ scholarship: enriched })
      }).catch(() => {});
    });
    broadcastCmsLiveUpdate('SCHOLARSHIP_UPDATED', { id: enriched.id });
    recordAdminAudit('Scholarship Updated', `Updated scholarship '${enriched.title}' (status: ${enriched.status}, visibility: ${enriched.publishStatus}).`);
  };

  const deleteScholarship = (id: string) => {
    const target = allScholarships.find(s => s.id === id);
    const nextDeleted = Array.from(new Set([...deletedScholarshipIds, id]));
    setDeletedScholarshipIds(nextDeleted);
    localStorage.setItem(STORAGE_KEYS.DELETED_SCHOLARSHIPS, JSON.stringify(nextDeleted));
    setAllScholarships(prev => {
      const updated = prev.filter(item => item.id !== id);
      localStorage.setItem(STORAGE_KEYS.SCHOLARSHIPS, JSON.stringify(updated));
      return updated;
    });
    void ensureOwnerSession().then((token) => {
      if (!token) return;
      fetch(`/api/admin/scholarships/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        cache: 'no-store',
        headers: { 'Authorization': `Bearer ${token}` }
      }).catch(() => {});
    });
    broadcastCmsLiveUpdate('SCHOLARSHIP_DELETED', { id });
    recordAdminAudit('Scholarship Deleted', `Removed scholarship '${target?.title || id}' from public & CMS catalog.`);
  };

  const updateUniMatchConfig = (cfg: UniMatchRuleConfig) => {
    const enriched: UniMatchRuleConfig = {
      ...cfg,
      updatedAt: new Date().toISOString().split('T')[0],
      updatedBy: adminActorName || 'Administrator'
    };
    setUniMatchConfig(enriched);
    localStorage.setItem(STORAGE_KEYS.UNIMATCH_CONFIG, JSON.stringify(enriched));
    void ensureOwnerSession().then((token) => {
      if (!token) return;
      fetch('/api/admin/unimatch/rules', {
        method: 'PUT',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ rules: enriched })
      }).catch(() => {});
    });
    pushCmsStateToBackend(
      { uniMatchConfig: enriched },
      'UniMatch Rules Updated',
      `Updated UniMatch scoring weights (Course: ${enriched.courseWeight}, Academic: ${enriched.academicWeight}, Budget: ${enriched.budgetWeight}, Featured: ${enriched.featuredBoostWeight ?? 10}, Min %: ${enriched.minPassingPercentage}%).`
    );
    recordAdminAudit(
      'UniMatch Rules Updated',
      `Updated UniMatch scoring weights (Course: ${enriched.courseWeight}, Academic: ${enriched.academicWeight}, Budget: ${enriched.budgetWeight}, Featured: ${enriched.featuredBoostWeight ?? 10}, Min %: ${enriched.minPassingPercentage}%).`
    );
  };

  const updateWebsiteContent = (cfg: WebsiteContentConfig) => {
    const enriched: WebsiteContentConfig = {
      ...cfg,
      updatedAt: new Date().toISOString().split('T')[0],
      updatedBy: adminActorName || 'Administrator'
    };
    setWebsiteContent(enriched);
    localStorage.setItem(STORAGE_KEYS.WEBSITE_CONTENT, JSON.stringify(enriched));
    void ensureOwnerSession().then((token) => {
      if (!token) return;
      fetch('/api/admin/ai-config', {
        method: 'PUT',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ config: enriched })
      }).catch(() => {});
    });
    pushCmsStateToBackend(
      { websiteContent: enriched },
      'Website & AI Content Updated',
      `Updated website announcements, FAQs (${enriched.faqs.length}), AI model/features, and counselor welcome instructions.`
    );
    recordAdminAudit(
      'Website & AI Content Updated',
      `Updated website announcements, FAQs (${enriched.faqs.length}), AI model/features, and counselor welcome instructions.`
    );
  };

  // Owner CRUD for Live Stories backed directly by POST / PUT / DELETE /api/stories
  const addStory = useCallback(async (story: StoryItem): Promise<{ success: boolean; error?: string }> => {
    const normalized = normalizeStoryItem(story);
    const token = await ensureOwnerSession();
    if (!token) return { success: false, error: 'Owner session required.' };
    try {
      const res = await fetch('/api/stories', {
        method: 'POST',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          ...normalized,
          actor: adminActorName || 'UniKhoj Owner'
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        return { success: false, error: data?.error || 'Failed to publish live story.' };
      }
      if (Array.isArray(data.stories)) {
        setStories(data.stories.map((item: any) => normalizeStoryItem(item)));
      } else {
        setStories((prev) => [normalized, ...prev.filter((item) => item.id !== normalized.id)]);
      }
      setStoriesLoaded(true);
      recordAdminAudit('Story Added', `Added live logo story '${normalized.title}'.`);
      return { success: true };
    } catch {
      return { success: false, error: 'Network error while saving story.' };
    }
  }, [ensureOwnerSession, adminActorName, recordAdminAudit]);

  const updateStory = useCallback(async (story: StoryItem): Promise<{ success: boolean; error?: string }> => {
    const normalized = normalizeStoryItem(story);
    const token = await ensureOwnerSession();
    if (!token) return { success: false, error: 'Owner session required.' };
    try {
      const res = await fetch(`/api/stories/${encodeURIComponent(normalized.id)}`, {
        method: 'PUT',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          ...normalized,
          actor: adminActorName || 'UniKhoj Owner'
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        return { success: false, error: data?.error || 'Failed to update live story.' };
      }
      if (Array.isArray(data.stories)) {
        setStories(data.stories.map((item: any) => normalizeStoryItem(item)));
      } else {
        setStories((prev) => prev.map((item) => (item.id === normalized.id ? normalized : item)));
      }
      setStoriesLoaded(true);
      recordAdminAudit('Story Updated', `Updated live logo story '${normalized.title}'.`);
      return { success: true };
    } catch {
      return { success: false, error: 'Network error while updating story.' };
    }
  }, [ensureOwnerSession, adminActorName, recordAdminAudit]);

  const deleteStory = useCallback(async (id: string): Promise<{ success: boolean; error?: string }> => {
    const token = await ensureOwnerSession();
    if (!token) return { success: false, error: 'Owner session required.' };
    try {
      const res = await fetch(`/api/stories/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          actor: adminActorName || 'UniKhoj Owner'
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        return { success: false, error: data?.error || 'Failed to delete story.' };
      }
      if (Array.isArray(data.stories)) {
        setStories(data.stories.map((item: any) => normalizeStoryItem(item)));
      } else {
        setStories((prev) => prev.filter((item) => item.id !== id));
      }
      setStoriesLoaded(true);
      recordAdminAudit('Story Deleted', `Deleted live logo story '${id}'.`);
      return { success: true };
    } catch {
      return { success: false, error: 'Network error while deleting story.' };
    }
  }, [ensureOwnerSession, adminActorName, recordAdminAudit]);

  // Inquiry deletion
  const deleteInquiry = (inquiryId: string) => {
    setAllInquiries(prev => prev.filter(item => item.id !== inquiryId));
    if (currentUser) {
      setCurrentUser(prev => prev ? {
        ...prev,
        inquiries: (prev.inquiries || []).filter(item => item.id !== inquiryId)
      } : prev);
    }
    onlineAdmissionService.deleteOnlineAdmissionApplication(inquiryId).catch(() => {});
    recordAdminAudit('Application Deleted', `Deleted admission inquiry ${inquiryId}.`);
  };

  // Q&A
  const addQuestion = (question: string, category: any, askedBy: string) => {
    const newQ: QuestionAnswer = {
      id: `qa-${Date.now()}`,
      question,
      category,
      askedBy: askedBy || 'Nepali Student',
      askedDate: new Date().toISOString().split('T')[0],
      answers: []
    };
    setQuestions(prev => [newQ, ...prev]);
    studentConnectService.upsertCommunityQuestion(newQ).catch(() => {});
  };

  const addAnswer = (questionId: string, answerText: string, mentorName: string = 'Senior Mentor') => {
    setQuestions(prev => prev.map(q => {
      if (q.id === questionId) {
        const updatedQ: QuestionAnswer = {
          ...q,
          answers: [
            ...q.answers,
            {
              id: `ans-${Date.now()}`,
              mentorName,
              mentorUni: 'Indian University (Alumni)',
              mentorFrom: 'Nepal',
              answerText,
              answeredDate: new Date().toISOString().split('T')[0],
              isVerifiedStudent: true,
              upvotes: 1
            }
          ]
        };
        studentConnectService.upsertCommunityQuestion(updatedQ).catch(() => {});
        return updatedQ;
      }
      return q;
    }));
  };

  const resetToSampleData = () => {
    setDeletedUniversityIds([]);
    setDeletedScholarshipIds([]);
    setAllUniversities(INITIAL_UNIVERSITIES);
    setAllScholarships(INITIAL_SCHOLARSHIPS);
    setUniMatchConfig(DEFAULT_UNIMATCH_RULES);
    setWebsiteContent(DEFAULT_WEBSITE_CONTENT);
    setStories(INITIAL_STORIES);
    setAllMentors([]);
    setCourses([]);
    setQuestions(INITIAL_COMMUNITY_QA);
    setAllInquiries([]);
    syncUserCompareList([]);
    resetWhatsappConfig();
    localStorage.removeItem(STORAGE_KEYS.UNIVERSITIES);
    localStorage.removeItem(STORAGE_KEYS.FEATURED_UNIVERSITIES);
    localStorage.removeItem(STORAGE_KEYS.DELETED_UNIVERSITIES);
    localStorage.removeItem(STORAGE_KEYS.SCHOLARSHIPS);
    localStorage.removeItem(STORAGE_KEYS.DELETED_SCHOLARSHIPS);
    localStorage.removeItem(STORAGE_KEYS.UNIMATCH_CONFIG);
    localStorage.removeItem(STORAGE_KEYS.WEBSITE_CONTENT);
    localStorage.removeItem(STORAGE_KEYS.STORIES);
    localStorage.removeItem(STORAGE_KEYS.MENTORS);
    localStorage.removeItem(STORAGE_KEYS.QUESTIONS);
    localStorage.removeItem(STORAGE_KEYS.ALL_INQUIRIES);
    pushCmsStateToBackend(
      {
        universities: INITIAL_UNIVERSITIES,
        scholarships: INITIAL_SCHOLARSHIPS,
        mentors: [],
        courses: [],
        deletedUniversityIds: [],
        deletedScholarshipIds: [],
        uniMatchConfig: DEFAULT_UNIMATCH_RULES,
        websiteContent: DEFAULT_WEBSITE_CONTENT
      },
      'System Reset',
      'Reset catalog and CMS settings to verified baseline.'
    );
  };

  const contextValue = useMemo(
    () => ({
      businessConfig: BUSINESS_CONFIG,
      studentLeads,
      submitLeadInquiry,
      adminToken,
      ensureOwnerSession,
      refreshCatalogFromBackend,
      adminRole,
      adminActorName,
      setAdminRole,
      adminLogin,
      adminLogout,
      clearUserSessionState,
      fetchAdminLeads,
      fetchAdminStudents,
      updateLeadStatus,
      retryLeadEmail,
      exportLeadsCsv,
      universities,
      allUniversities,
      courses,
      scholarships,
      allScholarships,
      uniMatchConfig,
      updateUniMatchConfig,
      websiteContent,
      updateWebsiteContent,
      registeredStudents,
      adminAuditLogs,
      recordAdminAudit,
      mentors,
      allMentors,
      questions,
      currency,
      setCurrency,
      currentUser,
      setCurrentUser,
      isAdmin,
      toggleAdminMode,
      whatsappConfig,
      updateWhatsappConfig,
      resetWhatsappConfig,
      compareList,
      addToCompare,
      removeFromCompare,
      clearCompare,
      savedUniversities,
      toggleSaveUniversity,
      savedScholarships,
      toggleSaveScholarship,
      activeTab,
      isTabTransitioning,
      tabResetKeys,
      setActiveTab,
      handleNavTabClick,
      resetTabToRoot,
      navigateToHome,
      pendingAuthAction,
      setPendingAuthAction,
      clearPendingAuthAction,
      currentPath,
      selectedUniForModal,
      setSelectedUniForModal,
      selectedScholarshipForModal,
      setSelectedScholarshipForModal,
      inquiryPreselected,
      admissionViewMode,
      setAdmissionViewMode,
      openOnlineAdmissionTracker,
      startAdmissionInquiry,
      submitInquiry,
      updateInquiryStatus,
      uploadDocumentToInquiry,
      saveUniMatchProfile,
      addUniversity,
      updateUniversity,
      toggleUniversityFeatured,
      toggleUniversityPublic,
      deleteUniversity,
      addCourse,
      updateCourse,
      deleteCourse,
      addScholarship,
      updateScholarship,
      deleteScholarship,
      addMentor,
      updateMentor,
      toggleMentorActive,
      deleteMentor,
      stories,
      storiesLoaded,
      refreshStories,
      addStory,
      updateStory,
      deleteStory,
      deleteInquiry,
      addQuestion,
      addAnswer,
      resetToSampleData,
      allInquiries,
      userApplications,
      admissionInquiryState,
      openAdmissionInquiry,
      openFreeAdviceModal,
      closeAdmissionInquiry,
      executeCareerAdviceWithProfile,
      careerAdviceDispatch,
      dismissCareerAdviceDispatch,
      isPasswordRecoveryMode,
      setIsPasswordRecoveryMode
    }),
    [
      studentLeads,
      adminToken,
      ensureOwnerSession,
      refreshCatalogFromBackend,
      adminRole,
      adminActorName,
      universities,
      allUniversities,
      courses,
      scholarships,
      allScholarships,
      uniMatchConfig,
      websiteContent,
      registeredStudents,
      adminAuditLogs,
      recordAdminAudit,
      mentors,
      allMentors,
      questions,
      currency,
      currentUser,
      isAdmin,
      whatsappConfig,
      compareList,
      savedUniversities,
      savedScholarships,
      activeTab,
      isTabTransitioning,
      tabResetKeys,
      setActiveTab,
      handleNavTabClick,
      resetTabToRoot,
      navigateToHome,
      pendingAuthAction,
      clearPendingAuthAction,
      currentPath,
      selectedUniForModal,
      selectedScholarshipForModal,
      inquiryPreselected,
      admissionViewMode,
      openOnlineAdmissionTracker,
      stories,
      storiesLoaded,
      refreshStories,
      addStory,
      updateStory,
      deleteStory,
      allInquiries,
      userApplications,
      admissionInquiryState,
      careerAdviceDispatch,
      isPasswordRecoveryMode
    ]
  );

  return (
    <UniKhojContext.Provider value={contextValue}>
      {children}
    </UniKhojContext.Provider>
  );
};

export const useUniKhoj = () => {
  const context = useContext(UniKhojContext);
  if (!context) {
    throw new Error('useUniKhoj must be used within a UniKhojProvider');
  }
  return context;
};
