import React, { lazy, Suspense } from 'react';
import { 
  ArrowRight, 
  Users, 
  Download, 
  Sparkles 
} from 'lucide-react';
import { FindYourPerfectUniversity } from './FindYourPerfectUniversity.tsx';
import { HeroSection } from './HeroSection.tsx';
import { UniversityDiscoveryCarousel } from './UniversityDiscoveryCarousel.tsx';
import { useUniKhoj } from '../context/UniKhojContext.tsx';
import { formatMentorCountryOnly } from '../utils/matching.ts';
import { optimizeImageUrl } from '../utils/performanceOptimization.ts';

import {
  PopularCoursesSection,
  HowItWorksSection,
  TestimonialsSection,
  AboutAndSupportSection
} from './HomeSections.tsx';
import { HomeGeoFaqSection } from './HomeGeoFaqSection.tsx';

interface HomeViewProps {
  onSearch: (q: string, filterParams?: any) => void;
  onSelectStream: (st: string) => void;
  onOpenCareerChat: () => void;
  onRequestCareerAdvice: () => void;
  onOpenCommunityModal: () => void;
  onOpenAuth: () => void;
  onOpenAdmissionGuide?: () => void;
}

export const HomeViewComponent: React.FC<HomeViewProps> = ({ 
  onSearch, 
  onSelectStream,
  onRequestCareerAdvice,
  onOpenCommunityModal
}) => {
  const { 
    mentors, 
    setActiveTab
  } = useUniKhoj();

  return (
    <div className="space-y-3 sm:space-y-5 animate-fadeIn pb-24 sm:pb-12 overflow-x-hidden">
      {/* 1. Core Gateways Right Below Header: Compact 2x2 Grid on Mobile & 4-Column Row on Desktop */}
      <FindYourPerfectUniversity onOpenChat={onRequestCareerAdvice} />

      {/* 2. Locked-Aspect Featured University Discovery Carousel (Zero Layout Shift / Jitter) */}
      <section className="space-y-2 sm:space-y-4">
        <UniversityDiscoveryCarousel />
      </section>

      {/* 3. Compact Hero Section with Verified Admissions Overview */}
      <HeroSection 
        onSearchSubmit={onSearch} 
        onExploreScholarships={() => {
          setActiveTab('scholarships');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {/* 4. Remaining Clean Educational Sections (Lazy-loaded below the fold) */}
      <div className="space-y-4 sm:space-y-6">
        {/* Exclusive Community Benefit: 50+ Scholarships Download */}
        <section className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="bg-gradient-to-r from-emerald-950 via-teal-900 to-[#0B2545] rounded-2xl sm:rounded-3xl p-4 sm:p-6 text-white shadow-lg flex flex-col md:flex-row items-center justify-between gap-4 sm:gap-6 border border-emerald-500/30">
            <div className="space-y-1.5 max-w-2xl text-center md:text-left">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                <Sparkles className="w-3 h-3 text-emerald-400" />
                <span>Verified 2026-2027 Admissions Guide</span>
              </div>
              <h3 className="text-base sm:text-xl font-extrabold text-white">
                Join Our Community &amp; Download the 50+ Indian Scholarships Guide
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-300 leading-relaxed">
                Full criteria on Embassy COMPEX, ICCR Golden Jubilee, and institutional tuition waivers up to 100% for Nepali students.
              </p>
            </div>

            <button
              type="button"
              onClick={onOpenCommunityModal}
              className="px-5 py-2.5 sm:px-6 sm:py-3 rounded-xl sm:rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 transition-all shrink-0 cursor-pointer active:scale-95"
            >
              <Download className="w-4 h-4 text-slate-950" />
              <span>Verify &amp; Download 50+ Guide</span>
            </button>
          </div>
        </section>

        <Suspense fallback={<div className="h-32 max-w-7xl mx-auto px-4 animate-pulse bg-slate-100 rounded-2xl" />}>
          {/* Popular Study Streams */}
          <PopularCoursesSection onSelectCourse={onSelectStream} />

          {/* How It Works in 3 Clear Steps */}
          <HowItWorksSection />
        </Suspense>

        {/* Connect With Nepali Seniors Spotlight */}
        <section className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="bg-gradient-to-br from-[#0B2545] to-[#1E3A8A] rounded-2xl sm:rounded-3xl p-5 sm:p-7 text-white shadow-xl flex flex-col lg:flex-row items-center justify-between gap-6">
            <div className="space-y-2.5 max-w-xl">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-orange-500/20 text-orange-300 border border-orange-500/30">
                <Users className="w-3.5 h-3.5 text-orange-400" />
                <span>Connect With Students (CWS)</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold font-display">
                Have Questions About Hostels, Food, or TU Equivalence?
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Chat with verified seniors from Pokhara, Kathmandu, and Chitwan currently enrolled at Indian campuses.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('connect');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="px-4 py-2 sm:px-5 sm:py-2.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs sm:text-sm font-bold shadow-lg shadow-orange-500/25 transition-all flex items-center gap-2 cursor-pointer active:scale-95"
                >
                  <span>Talk to a Senior Mentor</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <span className="text-[11px] text-slate-300">
                  100% Free &amp; WhatsApp Protected
                </span>
              </div>
            </div>

            {/* Quick Mentors Avatar Stack — Only renders when Owner has added active mentors */}
            {Array.isArray(mentors) && mentors.length > 0 && (
              <div data-testid="home-mentors-preview-stack" className="grid grid-cols-2 gap-2.5 shrink-0 w-full sm:w-auto">
                {mentors.slice(0, 2).map((m, idx) => {
                  const safeAvatar = optimizeImageUrl(m?.avatarUrl || '', { width: 120, quality: 75, format: 'webp' });
                  const initials = (m?.name || 'NS')
                    .split(' ')
                    .map((p) => p[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase();
                  return (
                    <div key={m?.id || idx} className="bg-white/10 backdrop-blur-md p-3 rounded-xl sm:rounded-2xl border border-white/15 space-y-1">
                      <div className="flex items-center gap-2">
                        {safeAvatar ? (
                          <img
                            src={safeAvatar}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            className="w-8 h-8 rounded-lg object-cover ring-2 ring-white/30"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-400 to-amber-500 text-white text-xs font-extrabold flex items-center justify-center ring-2 ring-white/30 shrink-0">
                            {initials}
                          </div>
                        )}
                        <div>
                          <div className="font-bold text-xs text-white truncate max-w-[110px]">{m?.name || 'Nepali Senior'}</div>
                          <div className="text-[9px] text-orange-300">{formatMentorCountryOnly(m?.fromCityNepal || 'Nepal')}</div>
                        </div>
                      </div>
                      <div className="text-[10px] text-slate-300 truncate max-w-[140px]">
                        {(m?.currentUniversity || 'Indian University').split('(')[0]}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        <Suspense fallback={<div className="h-32 max-w-7xl mx-auto px-4 animate-pulse bg-slate-100 rounded-2xl" />}>
          {/* Student Testimonials */}
          <TestimonialsSection />

          {/* Collapsible GEO-Optimized 2027 Admissions FAQ */}
          <HomeGeoFaqSection />

          {/* Dedicated About UniKhoj & Student Support Desks Section (Separating New vs Existing Student Helplines) */}
          <AboutAndSupportSection />
        </Suspense>
      </div>
    </div>
  );
};

export const HomeView = React.memo(HomeViewComponent);
