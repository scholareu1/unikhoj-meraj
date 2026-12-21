/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, Suspense, lazy, useCallback } from 'react';
import { UniKhojProvider, useUniKhoj, NavigationTab } from './context/UniKhojContext.tsx';
import { Navbar } from './components/Navbar.tsx';
import { HomeView } from './components/HomeView.tsx';
import { FloatingWhatsApp } from './components/FloatingWhatsApp.tsx';
import { Footer } from './components/Footer.tsx';
import { MobileBottomNav } from './components/MobileBottomNav.tsx';
import { NotificationPermissionBar } from './components/NotificationPermissionBar.tsx';
import { UniKhojGlassLoader } from './components/loading/UniKhojGlassLoader.tsx';
import { HEAVY_TASK_LOADER_THRESHOLD_MS } from './utils/performanceOptimization.ts';
import { registerPushServiceWorker } from './utils/pushNotifications.ts';
import { isAccountSubViewPath } from './utils/accountNavigation.ts';
import {
  CHUNK_RELOAD_STORAGE_KEY,
  computeRetryDelayMs,
  isChunkOrRateLimitError,
  shouldAttemptSingleShotReload
} from './utils/resilience.ts';
import {
  installGlobalBehaviorTracking,
  stitchBehaviorIdentity,
  trackPageView
} from './services/behaviorTracker.ts';
import {
  AUTH_REQUIRED_TRACKING_MESSAGE,
  AUTH_REQUIRED_TRACKING_TITLE,
  GLOBAL_TAB_RESET_EVENT,
  resolvePendingAuthResume,
  type PendingAuthAction
} from './utils/navigationReset.ts';
import type { LegalModalType } from './components/LegalModals.tsx';
import { Sparkles, CheckCircle2, Phone, X } from 'lucide-react';
import {
  generateMetadata,
  generateUniversityJsonLd,
  generateUniversityFaqJsonLd,
  generateScholarshipMetadata,
  generateScholarshipFaqJsonLd,
  generateCompareMetadata,
  generateStaticPageMetadata,
  applySeoMetadataToDocument,
  restoreDefaultDocumentSeo,
  buildUniversitySeoPath,
  extractUniversitySlugFromPathname,
  extractScholarshipSlugFromPathname,
  findUniversityBySlugOrId,
  findScholarshipBySlugOrId
} from './seo/universitySeo.ts';

// Safe lazy loader with bounded exponential backoff on transient 429/network errors
// and a single-shot reload guard for stale chunk hashes so users never hit a white screen.
function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>
): React.LazyExoticComponent<T> {
  return lazy(async () => {
    const maxRetries = 2;
    let lastError: unknown = null;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await importer();
      } catch (err) {
        lastError = err;
        if (attempt < maxRetries) {
          const delay = computeRetryDelayMs(attempt, 450, 2200) + Math.floor(Math.random() * 180);
          await new Promise((r) => setTimeout(r, delay));
        }
      }
    }

    if (typeof window !== 'undefined' && isChunkOrRateLimitError(lastError)) {
      try {
        const lastReload = window.sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY);
        if (shouldAttemptSingleShotReload(lastReload)) {
          window.sessionStorage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(Date.now()));
          window.location.reload();
        }
      } catch {
        // fall through to ErrorBoundary fallback
      }
    }
    throw lastError;
  });
}

const UniversityDirectory = lazyWithRetry(() =>
  import('./components/UniversityDirectory.tsx').then((m) => ({ default: m.UniversityDirectory }))
);
const UniversityCompareView = lazyWithRetry(() =>
  import('./components/UniversityCompareView.tsx').then((m) => ({ default: m.UniversityCompareView }))
);
const AdmissionAssistanceView = lazyWithRetry(() =>
  import('./components/AdmissionAssistanceView.tsx').then((m) => ({ default: m.AdmissionAssistanceView }))
);
const UserDashboard = lazyWithRetry(() =>
  import('./components/UserDashboard.tsx').then((m) => ({ default: m.UserDashboard }))
);
const ScholarshipDirectory = lazyWithRetry(() =>
  import('./components/ScholarshipDirectory.tsx').then((m) => ({ default: m.ScholarshipDirectory }))
);
const UniMatchWizard = lazyWithRetry(() =>
  import('./components/UniMatchWizard.tsx').then((m) => ({ default: m.UniMatchWizard }))
);
const ConnectWithStudents = lazyWithRetry(() =>
  import('./components/ConnectWithStudents.tsx').then((m) => ({ default: m.ConnectWithStudents }))
);
const AdminDashboard = lazyWithRetry(() =>
  import('./components/AdminDashboard.tsx').then((m) => ({ default: m.AdminDashboard }))
);
const UniversityDetailModal = lazyWithRetry(() =>
  import('./components/UniversityDetailModal.tsx').then((m) => ({ default: m.UniversityDetailModal }))
);
const LegalModal = lazyWithRetry(() =>
  import('./components/LegalModals.tsx').then((m) => ({ default: m.LegalModal }))
);
const AboutView = lazyWithRetry(() =>
  import('./components/LegalModals.tsx').then((m) => ({ default: m.AboutView }))
);
const UniKhojChat = lazyWithRetry(() =>
  import('./components/UniKhojAIChat.tsx').then((m) => ({ default: m.UniKhojAIChat }))
);
const AuthModal = lazyWithRetry(() =>
  import('./components/AuthModal.tsx').then((m) => ({ default: m.AuthModal }))
);
const CommunityScholarshipDownloadModal = lazyWithRetry(() =>
  import('./components/CommunityScholarshipDownloadModal.tsx').then((m) => ({
    default: m.CommunityScholarshipDownloadModal
  }))
);
const FullStoryViewerModal = lazyWithRetry(() =>
  import('./components/FullStoryViewerModal.tsx').then((m) => ({ default: m.FullStoryViewerModal }))
);
const NotFoundView = lazyWithRetry(() =>
  import('./components/NotFoundView.tsx').then((m) => ({ default: m.NotFoundView }))
);
const AdmissionInquiryModal = lazyWithRetry(() =>
  import('./components/AdmissionInquiryModal.tsx').then((m) => ({ default: m.AdmissionInquiryModal }))
);

function NonBlockingSkeletonFallback({ activeTab }: { activeTab: NavigationTab }) {
  const [showHeavyLoader, setShowHeavyLoader] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowHeavyLoader(true);
    }, HEAVY_TASK_LOADER_THRESHOLD_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div
      data-testid="non-blocking-skeleton-shimmer"
      className="w-full max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 py-4 space-y-3"
      role="status"
      aria-label="Loading content"
    >
      {showHeavyLoader ? (
        <UniKhojGlassLoader isVisible={true} activeTab={activeTab} fullScreen={false} />
      ) : (
        <>
          <div className="h-20 w-full animate-pulse bg-slate-200 rounded-2xl" />
          <div className="space-y-3">
            {[1, 2, 3, 4].map((item) => (
              <div key={item} className="h-32 w-full animate-pulse bg-slate-200 rounded-2xl" />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function UniKhojApp() {
  const { 
    activeTab, 
    isTabTransitioning,
    tabResetKeys,
    setActiveTab,
    handleNavTabClick,
    navigateToHome,
    pendingAuthAction,
    setPendingAuthAction,
    clearPendingAuthAction,
    setAdmissionViewMode,
    currentPath,
    selectedUniForModal, 
    setSelectedUniForModal,
    startAdmissionInquiry,
    admissionInquiryState,
    openFreeAdviceModal,
    closeAdmissionInquiry,
    currentUser,
    executeCareerAdviceWithProfile,
    careerAdviceDispatch,
    dismissCareerAdviceDispatch,
    universities,
    scholarships,
    compareList,
    stories,
    addToCompare,
    clearCompare,
    isPasswordRecoveryMode,
    setIsPasswordRecoveryMode
  } = useUniKhoj();

  // Keep visited primary tabs cached/mounted in memory for 0ms instant tab switching
  const [visitedTabs, setVisitedTabs] = useState<Record<NavigationTab, boolean>>(() => ({
    home: true,
    universities: activeTab === 'universities',
    compare: activeTab === 'compare',
    dashboard: activeTab === 'dashboard',
    admission: activeTab === 'admission',
    scholarships: activeTab === 'scholarships',
    unimatch: activeTab === 'unimatch',
    connect: activeTab === 'connect',
    about: activeTab === 'about',
    admin: activeTab === 'admin',
    'not-found': activeTab === 'not-found'
  }));

  useEffect(() => {
    setVisitedTabs((prev) => (prev[activeTab] ? prev : { ...prev, [activeTab]: true }));
  }, [activeTab]);

  const [legalModal, setLegalModal] = useState<LegalModalType>(null);
  const [isCareerChatOpen, setIsCareerChatOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isCareerAdviceAuthIntent, setIsCareerAdviceAuthIntent] = useState(false);
  const [isUniMatchAuthIntent, setIsUniMatchAuthIntent] = useState(false);
  const [isCommunityModalOpen, setIsCommunityModalOpen] = useState(false);
  const [isStoryModalOpen, setIsStoryModalOpen] = useState(false);
  const [currentStoryIndex, setCurrentStoryIndex] = useState(0);
  const [isChildModalOpen, setIsChildModalOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [globalStream, setGlobalStream] = useState('All');
  const [globalDegree, setGlobalDegree] = useState('All');
  const [globalLocation, setGlobalLocation] = useState('All');
  const [globalBudget, setGlobalBudget] = useState<number | undefined>(undefined);

  // Register UniKhoj service worker for Web Push & mobile PWA notifications in production builds only
  useEffect(() => {
    if (import.meta.env.PROD) {
      void registerPushServiceWorker();
    }
  }, []);

  // Install lightweight batched student behavior tracker (automatically ignores /admin routes)
  useEffect(() => {
    return installGlobalBehaviorTracking();
  }, []);

  // Track page_view & flush prior dwell_time on active route / tab / university modal change
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (activeTab === 'admin' || window.location.pathname.startsWith('/admin')) return;
    if (selectedUniForModal) {
      trackPageView({
        pagePath: buildUniversitySeoPath(selectedUniForModal),
        entityType: 'university',
        entityId: selectedUniForModal.id,
        entityName: selectedUniForModal.name
      });
      return;
    }
    const pagePath = activeTab === 'home' ? '/' : `/${activeTab}`;
    const labelMap: Record<string, string> = {
      home: 'Home Portal',
      universities: 'University Directory',
      scholarships: 'Scholarships Directory',
      compare: 'University Comparison',
      unimatch: 'UniMatch Finder',
      connect: 'Connect With Students',
      admission: 'Admission Assistance',
      account: 'Student Account',
      about: 'About UniKhoj'
    };
    trackPageView({
      pagePath,
      entityType: 'page',
      entityName: labelMap[activeTab] || activeTab
    });
  }, [activeTab, selectedUniForModal]);

  // Retroactively stitch anonymous browsing history when a student authenticates
  const lastStitchedUserRef = React.useRef<string>('');
  useEffect(() => {
    if (!currentUser?.id && !currentUser?.email) return;
    const key = `${currentUser.id || ''}:${currentUser.email || ''}`;
    if (lastStitchedUserRef.current === key) return;
    lastStitchedUserRef.current = key;
    void stitchBehaviorIdentity({
      name: currentUser.name || null,
      email: currentUser.email || null,
      phone: currentUser.phone || null
    });
  }, [currentUser?.id, currentUser?.email, currentUser?.name, currentUser?.phone]);

  // Clean body overflow management only when an actual modal dialog is closed and no nav scroll lock is active
  useEffect(() => {
    if (
      !isChildModalOpen &&
      !selectedUniForModal &&
      document.documentElement.style.overflow !== 'hidden'
    ) {
      document.body.style.overflow = '';
    }
  }, [isChildModalOpen, selectedUniForModal]);

  // Listen for child modal visibility events (e.g. CWS Mentor Connect modal)
  useEffect(() => {
    const handleModalVisibility = (e: Event) => {
      const customEvent = e as CustomEvent<{ isOpen?: boolean }>;
      setIsChildModalOpen(Boolean(customEvent.detail?.isOpen));
    };
    window.addEventListener('unikhoj:modal-visibility', handleModalVisibility);
    return () => window.removeEventListener('unikhoj:modal-visibility', handleModalVisibility);
  }, []);

  // Close app-level drawers/modals on any universal tab reset-to-root event
  useEffect(() => {
    const handleTabReset = () => {
      setLegalModal(null);
      setIsCareerChatOpen(false);
      setIsCommunityModalOpen(false);
      setIsStoryModalOpen(false);
    };
    window.addEventListener(GLOBAL_TAB_RESET_EVENT, handleTabReset);
    return () => window.removeEventListener(GLOBAL_TAB_RESET_EVENT, handleTabReset);
  }, []);

  const openTrackingAuthModal = useCallback((action: PendingAuthAction) => {
    setIsCareerAdviceAuthIntent(false);
    setIsUniMatchAuthIntent(false);
    setPendingAuthAction(action);
    setIsAuthOpen(true);
  }, [setPendingAuthAction]);

  // Parse clean SEO URL (/university/:slug) or query parameters (?uni=... or ?compare=...) on initial load & popstate
  const hasParsedUrlParamsRef = React.useRef(false);
  const hadSelectedUniRef = React.useRef(false);

  useEffect(() => {
    const resolveUrlState = async () => {
      const pathSlug = extractUniversitySlugFromPathname(window.location.pathname);
      const params = new URLSearchParams(window.location.search);
      const uniParam = pathSlug || params.get('uni');
      const compareParam = params.get('compare');

      if (!uniParam && !compareParam) {
        hasParsedUrlParamsRef.current = true;
        return;
      }

      if (uniParam) {
        const matchedUni = findUniversityBySlugOrId(universities, uniParam);
        if (matchedUni) {
          hasParsedUrlParamsRef.current = true;
          setSelectedUniForModal(matchedUni);
          return;
        }
        // Fast server-side fallback for any of the 790+ Supabase universities while client catalog hydrates
        try {
          const resp = await fetch(`/api/seo/university/${encodeURIComponent(uniParam)}`);
          if (resp.ok) {
            const data = await resp.json();
            if (data?.university) {
              hasParsedUrlParamsRef.current = true;
              setSelectedUniForModal(data.university);
            }
          }
        } catch {
          // Wait for client catalog hydration
        }
      } else if (compareParam && !hasParsedUrlParamsRef.current && universities.length > 0) {
        const slugsOrIds = compareParam.split(',').map((s) => s.trim()).filter(Boolean);
        const matchedIds = slugsOrIds
          .map((token) => findUniversityBySlugOrId(universities, token)?.id)
          .filter((id): id is string => Boolean(id))
          .slice(0, 3);
        if (matchedIds.length > 0) {
          hasParsedUrlParamsRef.current = true;
          clearCompare();
          matchedIds.forEach((id) => addToCompare(id));
          setActiveTab('compare');
        }
      }
    };

    if (!hasParsedUrlParamsRef.current) {
      void resolveUrlState();
    }

    const handlePopStateSeo = () => {
      const slug = extractUniversitySlugFromPathname(window.location.pathname);
      if (slug) {
        const matched = findUniversityBySlugOrId(universities, slug);
        if (matched) setSelectedUniForModal(matched);
      } else {
        setSelectedUniForModal(null);
      }
    };

    window.addEventListener('popstate', handlePopStateSeo);
    return () => window.removeEventListener('popstate', handlePopStateSeo);
  }, [universities, setSelectedUniForModal, clearCompare, addToCompare, setActiveTab]);

  // Synchronize dynamic SEO Metadata (<title>, description, OpenGraph, canonical URL, JSON-LD, FAQPage JSON-LD) and clean URLs
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const origin = window.location.origin;

    if (selectedUniForModal) {
      hadSelectedUniRef.current = true;
      const meta = generateMetadata({ university: selectedUniForModal, baseOrigin: origin });
      const jsonLd = generateUniversityJsonLd(selectedUniForModal, origin);
      const faqJsonLd = generateUniversityFaqJsonLd(selectedUniForModal);
      applySeoMetadataToDocument(meta, jsonLd, faqJsonLd);

      const cleanSeoPath = buildUniversitySeoPath(selectedUniForModal);
      if (window.location.pathname !== cleanSeoPath) {
        try {
          window.history.pushState({ universitySlug: meta.slug }, '', cleanSeoPath);
        } catch {
          // ignore history errors
        }
      }
      return;
    }

    if (hadSelectedUniRef.current) {
      hadSelectedUniRef.current = false;
      if (extractUniversitySlugFromPathname(window.location.pathname)) {
        const fallbackPath = activeTab === 'home' ? '/' : `/${activeTab}`;
        try {
          window.history.replaceState({ tab: activeTab }, '', fallbackPath);
        } catch {
          // ignore history errors
        }
      }
    }

    if (activeTab === 'scholarships') {
      const schSlug = extractScholarshipSlugFromPathname(window.location.pathname);
      const matchedSch = schSlug ? findScholarshipBySlugOrId(scholarships, schSlug) : null;
      const schMeta = generateScholarshipMetadata(matchedSch, origin);
      const schFaqJsonLd = generateScholarshipFaqJsonLd(matchedSch);
      applySeoMetadataToDocument(schMeta, null, schFaqJsonLd);
    } else if (activeTab === 'compare') {
      const comparedUnis = compareList
        .map((id) => universities.find((u) => u.id === id))
        .filter((u): u is NonNullable<typeof u> => Boolean(u));
      const cmpMeta = generateCompareMetadata(comparedUnis, origin);
      applySeoMetadataToDocument(cmpMeta, null, null);
    } else if (
      activeTab === 'universities' ||
      activeTab === 'unimatch' ||
      activeTab === 'connect' ||
      activeTab === 'admission' ||
      activeTab === 'about'
    ) {
      const routeMeta = generateStaticPageMetadata(activeTab, origin);
      applySeoMetadataToDocument(routeMeta, null, null);
    } else if (!extractUniversitySlugFromPathname(window.location.pathname)) {
      restoreDefaultDocumentSeo(origin);
    }
  }, [selectedUniForModal, activeTab, scholarships, compareList, universities]);

  useEffect(() => {
    const handleOpenStoryEvent = (e: Event) => {
      if (!Array.isArray(stories) || stories.length === 0) return;
      const customEvent = e as CustomEvent<{ storyIndex?: number; index?: number }>;
      const rawIdx =
        typeof customEvent.detail?.storyIndex === 'number'
          ? customEvent.detail.storyIndex
          : typeof customEvent.detail?.index === 'number'
            ? customEvent.detail.index
            : 0;
      const clampedIdx = Math.min(Math.max(0, rawIdx), stories.length - 1);
      setCurrentStoryIndex(clampedIdx);
      setIsStoryModalOpen(true);
    };
    window.addEventListener('unikhoj:open-story', handleOpenStoryEvent);
    return () => window.removeEventListener('unikhoj:open-story', handleOpenStoryEvent);
  }, [stories]);

  useEffect(() => {
    if (isStoryModalOpen && (!Array.isArray(stories) || stories.length === 0)) {
      setIsStoryModalOpen(false);
    }
  }, [isStoryModalOpen, stories]);

  const handleRequestCareerAdvice = useCallback(() => {
    setIsCareerAdviceAuthIntent(false);
    openFreeAdviceModal('Free Advice');
  }, [openFreeAdviceModal]);

  const handleHeroSearch = useCallback((query: string, filterParams?: { stream?: string; location?: string; degree?: string; budget?: number }) => {
    setGlobalSearch(query);
    if (filterParams?.stream) setGlobalStream(filterParams.stream);
    if (filterParams?.degree) setGlobalDegree(filterParams.degree);
    if (filterParams?.location) setGlobalLocation(filterParams.location);
    if (filterParams?.budget) setGlobalBudget(filterParams.budget);
    setActiveTab('universities');
  }, [setActiveTab]);

  const handleSelectStream = useCallback((stream: string) => {
    setGlobalStream(stream);
    setActiveTab('universities');
  }, [setActiveTab]);

  // Determine if any full-screen modal or AI drawer is active so bottom nav & floating buttons hide cleanly
  const isAnyOverlayOpen = Boolean(
    isCareerChatOpen ||
    selectedUniForModal ||
    admissionInquiryState.isOpen ||
    isAuthOpen ||
    isCommunityModalOpen ||
    isStoryModalOpen ||
    legalModal ||
    isChildModalOpen
  );

  // Left-edge swipe-to-back navigation on sub-pages
  const appTouchStartX = React.useRef<number | null>(null);
  const appTouchStartY = React.useRef<number | null>(null);

  const handleAppTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    appTouchStartX.current = e.touches[0].clientX;
    appTouchStartY.current = e.touches[0].clientY;
  };

  const handleAppTouchEnd = (e: React.TouchEvent) => {
    if (appTouchStartX.current === null || appTouchStartY.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? appTouchStartX.current;
    const endY = e.changedTouches[0]?.clientY ?? appTouchStartY.current;
    const deltaX = endX - appTouchStartX.current;
    const deltaY = Math.abs(endY - appTouchStartY.current);
    if (appTouchStartX.current <= 36 && deltaX > 85 && deltaY < 55 && !isAnyOverlayOpen && activeTab !== 'home') {
      if (activeTab === 'dashboard' && typeof window !== 'undefined' && isAccountSubViewPath(window.location.pathname)) {
        window.history.back();
      } else {
        navigateToHome();
      }
    }
    appTouchStartX.current = null;
    appTouchStartY.current = null;
  };

  return (
    <div
      onTouchStart={handleAppTouchStart}
      onTouchEnd={handleAppTouchEnd}
      className="relative z-0 min-h-[100dvh] flex flex-col justify-between bg-transparent text-slate-900 selection:bg-orange-500 selection:text-white overflow-x-hidden w-full max-w-full m-0 p-0 overscroll-x-none"
    >
      {/* Root Fixed Ambient Background Light Orbs — Clean airy canvas with soft pearl-sky & cool-indigo light orbs so frosted glass and 135deg white specular shine visibly pop */}
      <div
        data-testid="global-ambient-background"
        aria-hidden="true"
        className="fixed inset-0 -z-10 pointer-events-none overflow-hidden bg-[#EEF2F7] bg-[radial-gradient(circle_at_16%_18%,rgba(56,189,248,0.18)_0%,transparent_48%),radial-gradient(circle_at_84%_22%,rgba(99,102,241,0.14)_0%,transparent_52%),radial-gradient(circle_at_52%_78%,rgba(148,163,184,0.22)_0%,transparent_54%)]"
      >
        <div className="absolute -top-12 left-[6%] w-80 h-80 rounded-full bg-sky-300/24 blur-3xl" />
        <div className="absolute top-8 right-[8%] w-80 h-80 rounded-full bg-indigo-300/18 blur-3xl" />
        <div className="absolute top-[36%] left-[28%] w-96 h-72 rounded-full bg-slate-300/32 blur-3xl" />
        <div className="absolute top-[56%] -right-12 w-80 h-80 rounded-full bg-sky-200/24 blur-3xl" />
        <div className="absolute -bottom-16 left-1/4 w-80 h-80 rounded-full bg-indigo-200/20 blur-3xl" />
      </div>

      {/* Top Navbar — Hidden inside Owner Admin Panel for clean focused chrome */}
      {activeTab !== 'admin' && (
        <Navbar 
          onOpenContact={() => setLegalModal('contact')} 
          onOpenAbout={() => handleNavTabClick('about')}
          onOpenCareerChat={() => setIsCareerChatOpen(true)}
          onOpenAuth={() => {
            setIsCareerAdviceAuthIntent(false);
            setIsUniMatchAuthIntent(false);
            clearPendingAuthAction();
            setIsAuthOpen(true);
          }}
          setCurrentStoryIndex={setCurrentStoryIndex}
          setIsStoryModalOpen={setIsStoryModalOpen}
          onOpenStory={(idx = 0) => {
            if (!Array.isArray(stories) || stories.length === 0) return;
            setCurrentStoryIndex(Math.min(Math.max(0, idx), stories.length - 1));
            setIsStoryModalOpen(true);
          }}
        />
      )}

      {/* Auto-clear any transient career advice dispatch state on Back navigation or visibility return */}

      {/* Smart Conditional UniKhoj Loader — Triggers ONLY when a real network/database fetch takes > 400ms */}
      <UniKhojGlassLoader isVisible={isTabTransitioning} activeTab={activeTab} fullScreen={true} />

      {/* Main Content Area — Transparent Page Wrappers so Root Ambient Mesh Shows Through Every Route */}
      <main
        className={`flex-1 min-h-[100dvh] w-full max-w-full m-0 overflow-x-hidden relative bg-transparent ${
          activeTab === 'admin' ? 'pb-0' : 'pb-[112px] sm:pb-14'
        }`}
      >
        {/* Facebook/YouTube-Style Frosted-Glass Web Push Notification Permission Bar */}
        {activeTab !== 'admin' && <NotificationPermissionBar />}

        <div
          data-testid={`active-tab-container-${activeTab}`}
          className="min-h-[100dvh] w-full max-w-full overflow-x-hidden bg-transparent"
        >
          {/* Cached Primary Tabs: Kept mounted once visited to preserve scroll position & state with 200ms blur/fade */}
          {visitedTabs.home && (
            <div
              data-testid="tab-panel-home"
              className={activeTab === 'home' ? 'block flipkart-tab-transition tab-micro-fade' : 'hidden'}
            >
              <HomeView
                onSearch={handleHeroSearch}
                onSelectStream={handleSelectStream}
                onOpenCareerChat={() => setIsCareerChatOpen(true)}
                onRequestCareerAdvice={handleRequestCareerAdvice}
                onOpenCommunityModal={() => setIsCommunityModalOpen(true)}
                onOpenAuth={() => {
                  setIsCareerAdviceAuthIntent(false);
                  setIsAuthOpen(true);
                }}
              />
            </div>
          )}

          {visitedTabs.universities && (
            <div
              data-testid="tab-panel-universities"
              className={activeTab === 'universities' ? 'block flipkart-tab-transition tab-micro-fade' : 'hidden'}
            >
              <Suspense fallback={<NonBlockingSkeletonFallback activeTab="universities" />}>
                <UniversityDirectory 
                  initialSearch={globalSearch}
                  initialStream={globalStream}
                  initialDegree={globalDegree}
                  initialLocation={globalLocation}
                  initialBudget={globalBudget}
                />
              </Suspense>
            </div>
          )}

          {visitedTabs.compare && (
            <div
              data-testid="tab-panel-compare"
              className={activeTab === 'compare' ? 'block flipkart-tab-transition tab-micro-fade' : 'hidden'}
            >
              <Suspense fallback={<NonBlockingSkeletonFallback activeTab="compare" />}>
                <UniversityCompareView />
              </Suspense>
            </div>
          )}

          {visitedTabs.dashboard && (
            <div
              data-testid="tab-panel-dashboard"
              className={activeTab === 'dashboard' ? 'block flipkart-tab-transition tab-micro-fade' : 'hidden'}
            >
              <Suspense fallback={<NonBlockingSkeletonFallback activeTab="dashboard" />}>
                <UserDashboard />
              </Suspense>
            </div>
          )}

          {visitedTabs.admission && (
            <div
              data-testid="tab-panel-admission"
              className={activeTab === 'admission' ? 'block flipkart-tab-transition tab-micro-fade' : 'hidden'}
            >
              <Suspense fallback={<NonBlockingSkeletonFallback activeTab="admission" />}>
                <AdmissionAssistanceView
                  resetKey={tabResetKeys.admission || 0}
                  onRequireAuth={openTrackingAuthModal}
                />
              </Suspense>
            </div>
          )}

          {/* Secondary Tabs with Non-Blocking Skeleton Shimmer Fallback (< 400ms) & UniKhoj Loader (> 400ms) */}
          {(activeTab === 'scholarships' ||
            activeTab === 'unimatch' ||
            activeTab === 'connect' ||
            activeTab === 'about' ||
            activeTab === 'admin' ||
            activeTab === 'not-found') && (
            <div className="flipkart-tab-transition tab-micro-fade">
              <Suspense fallback={<NonBlockingSkeletonFallback activeTab={activeTab} />}>
                {activeTab === 'scholarships' && <ScholarshipDirectory />}
                {activeTab === 'unimatch' && (
                  <UniMatchWizard
                    onRequireAuth={() => {
                      setIsCareerAdviceAuthIntent(false);
                      setIsUniMatchAuthIntent(true);
                      setIsAuthOpen(true);
                    }}
                  />
                )}
                {activeTab === 'connect' && <ConnectWithStudents />}
                {activeTab === 'about' && <AboutView />}
                {activeTab === 'admin' && <AdminDashboard />}
                {activeTab === 'not-found' && (
                  <NotFoundView 
                    attemptedPath={currentPath} 
                    onGoHome={navigateToHome} 
                  />
                )}
              </Suspense>
            </div>
          )}
        </div>
      </main>

      {/* Lazy-Loaded Modals — Mounted only when open */}
      <Suspense fallback={null}>
        {selectedUniForModal && (
          <UniversityDetailModal
            university={selectedUniForModal}
            onClose={() => setSelectedUniForModal(null)}
            onApplyCourse={(uni, course) => {
              setSelectedUniForModal(null);
              startAdmissionInquiry(uni, course);
            }}
          />
        )}

        {legalModal && (
          <LegalModal
            type={legalModal}
            onClose={() => setLegalModal(null)}
          />
        )}

        {isCareerChatOpen && (
          <UniKhojChat
            isOpen={isCareerChatOpen}
            onClose={() => setIsCareerChatOpen(false)}
            onOpenAuth={() => {
              setIsCareerAdviceAuthIntent(false);
              setIsAuthOpen(true);
            }}
          />
        )}

        {(isAuthOpen || isPasswordRecoveryMode) && (
          <AuthModal
            isOpen={isAuthOpen || isPasswordRecoveryMode}
            onClose={() => {
              setIsAuthOpen(false);
              setIsCareerAdviceAuthIntent(false);
              setIsUniMatchAuthIntent(false);
              clearPendingAuthAction();
              setIsPasswordRecoveryMode(false);
            }}
            title={
              pendingAuthAction
                ? AUTH_REQUIRED_TRACKING_TITLE
                : isUniMatchAuthIntent
                ? 'Sign In to Generate Ranked UniMatches'
                : undefined
            }
            subtitle={
              pendingAuthAction
                ? pendingAuthAction.message || AUTH_REQUIRED_TRACKING_MESSAGE
                : isUniMatchAuthIntent
                ? 'Sign in or create your free student account to unlock your personalized university matches and save your preferences.'
                : undefined
            }
            careerAdviceMode={isCareerAdviceAuthIntent}
            skipDashboardRedirect={isUniMatchAuthIntent || Boolean(pendingAuthAction)}
            onSuccess={async (completedUser) => {
              if (isCareerAdviceAuthIntent) {
                setIsCareerAdviceAuthIntent(false);
                await executeCareerAdviceWithProfile(completedUser, 'Free Expert Career Advice');
              } else if (pendingAuthAction) {
                const resume = resolvePendingAuthResume(pendingAuthAction);
                clearPendingAuthAction();
                if (resume.targetTab === 'admission') {
                  setAdmissionViewMode(resume.openForm ? 'new' : 'tracking');
                  setActiveTab('admission');
                }
              } else if (isUniMatchAuthIntent) {
                setIsUniMatchAuthIntent(false);
              }
            }}
          />
        )}

        {isCommunityModalOpen && (
          <CommunityScholarshipDownloadModal
            isOpen={isCommunityModalOpen}
            onClose={() => setIsCommunityModalOpen(false)}
          />
        )}

        {admissionInquiryState.isOpen && (
          <AdmissionInquiryModal
            isOpen={admissionInquiryState.isOpen}
            onClose={closeAdmissionInquiry}
            mode={admissionInquiryState.mode}
            targetUniversity={admissionInquiryState.targetUniversity}
            targetUniversityId={admissionInquiryState.targetUniversityId}
            targetCountryCode={admissionInquiryState.targetCountryCode}
            targetCountryName={admissionInquiryState.targetCountryName}
            targetCourse={admissionInquiryState.targetCourse}
            sourceFeature={admissionInquiryState.sourceFeature}
          />
        )}

        {isStoryModalOpen && (
          <FullStoryViewerModal
            isOpen={isStoryModalOpen}
            initialStoryIndex={currentStoryIndex}
            onClose={() => setIsStoryModalOpen(false)}
            onOpenAuth={() => {
              setIsCareerAdviceAuthIntent(false);
              setIsAuthOpen(true);
            }}
          />
        )}
      </Suspense>

      {/* Consolidated Floating Action Dock (Auto-hides smoothly on dashboard, unimatch, and admin) */}
      {activeTab !== 'dashboard' && activeTab !== 'unimatch' && activeTab !== 'admin' && (
        <div
          data-testid="floating-action-dock"
          className={`fixed bottom-[92px] sm:bottom-6 right-4 z-40 flex flex-col items-end gap-2.5 transition-all duration-300 ease-in-out ${
            isAnyOverlayOpen
              ? 'translate-y-full opacity-0 pointer-events-none'
              : 'translate-y-0 opacity-100 pointer-events-none'
          }`}
        >
          {/* Floating WhatsApp Helpdesk (Compact Icon Top Item) */}
          <div className={isAnyOverlayOpen ? 'pointer-events-none' : 'pointer-events-auto'}>
            <FloatingWhatsApp onOpenCareerChat={() => setIsCareerChatOpen(true)} docked={true} />
          </div>

          {/* Branded Blue Graduation-Cap UniKhoj AI Counselor Launcher Button */}
          <div className={isAnyOverlayOpen ? 'pointer-events-none' : 'pointer-events-auto'}>
            <button
              type="button"
              data-testid="floating-ai-launcher-btn"
              onClick={() => setIsCareerChatOpen(true)}
              className="group relative flex items-center justify-center w-11 h-11 bg-blue-600 hover:bg-blue-700 text-white rounded-full shadow-lg hover:shadow-xl transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer border border-blue-400/60"
              title="UniKhoj AI Counselor"
              aria-label="Open UniKhoj AI Counselor"
            >
              <svg className="w-5 h-5 text-white shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z" />
                <path d="M22 10v6" />
                <path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5" />
              </svg>

              {/* Distinctive Intelligent Spark / Live AI Badge */}
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-gradient-to-tr from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-sm ring-2 ring-white">
                <Sparkles className="w-2.5 h-2.5 text-white animate-pulse" />
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Floating Pill Mobile Bottom Navigation — Hidden on Compare View & Admin Panel */}
      <MobileBottomNav
        onOpenAuth={() => setIsAuthOpen(true)}
        isHidden={isAnyOverlayOpen || activeTab === 'compare' || activeTab === 'admin'}
      />

      {/* Professional Footer Sitting Flush at Bottom — Strictly Rendered ONLY on the Home View */}
      {activeTab === 'home' && (
        <div data-testid="app-footer-wrapper" className="block">
          <Footer
            onOpenLegal={(type) => {
              if (type === 'about') {
                setActiveTab('about');
              } else {
                setLegalModal(type);
              }
            }}
          />
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <UniKhojProvider>
      <UniKhojApp />
    </UniKhojProvider>
  );
}

