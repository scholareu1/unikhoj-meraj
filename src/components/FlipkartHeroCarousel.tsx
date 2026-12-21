import React, { useState, useEffect, useRef } from 'react';
import { 
  ChevronLeft, 
  ChevronRight, 
  Sparkles, 
  Award, 
  TrendingUp, 
  ArrowRight, 
  ShieldCheck, 
  GraduationCap, 
  CheckCircle2, 
  Clock 
} from 'lucide-react';
import { useUniKhoj, NavigationTab } from '../context/UniKhojContext.tsx';

interface CarouselSlide {
  id: string;
  badge: string;
  badgeColor: string;
  title: string;
  highlightText: string;
  description: string;
  primaryCtaText: string;
  primaryCtaTab: NavigationTab;
  secondaryCtaText?: string;
  secondaryCtaTab?: NavigationTab;
  secondaryCtaAction?: 'careerChat' | 'community';
  bgGradient: string;
  statBadgeTop: string;
  statBadgeBottom: string;
  imageUrl: string;
  accentColor: string;
}

const CAROUSEL_SLIDES: CarouselSlide[] = [
  {
    id: 'slide-saarc-2026',
    badge: 'ADMISSIONS OPEN 2026',
    badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    title: 'Direct SAARC Quota Admissions in',
    highlightText: 'Top NAAC A++ Indian Universities',
    description: 'No Indian entrance exam required. Secure seats based directly on Class 12 NEB marks with complete Tribhuvan University (TU) equivalence assistance.',
    primaryCtaText: 'Explore Verified Universities',
    primaryCtaTab: 'universities',
    secondaryCtaText: 'Compare Colleges',
    secondaryCtaTab: 'compare',
    bgGradient: 'from-[#0B2545] via-[#122B4A] to-[#0B2545]',
    statBadgeTop: '🇳🇵 5,000+ Nepali Students',
    statBadgeBottom: '100% TU Equivalence Approved',
    imageUrl: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1000&auto=format&fit=crop&q=80',
    accentColor: '#00D09C'
  },
  {
    id: 'slide-compex-iccr',
    badge: '100% SCHOLARSHIPS',
    badgeColor: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
    title: 'COMPEX & ICCR Embassy Schemes',
    highlightText: 'Zero Tuition + Living Allowances',
    description: 'Access official 2026 exam syllabus, test patterns, and institutional merit waivers up to 100% across B.Tech, Nursing, BBA, and BCA programs.',
    primaryCtaText: 'Check Scholarships & Deadlines',
    primaryCtaTab: 'scholarships',
    secondaryCtaText: 'Download 50+ Guide',
    secondaryCtaAction: 'community',
    bgGradient: 'from-emerald-950 via-teal-900 to-[#0B2545]',
    statBadgeTop: '₹0 Tuition Quota',
    statBadgeBottom: 'Monthly Stipend + Hostel',
    imageUrl: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=1000&auto=format&fit=crop&q=80',
    accentColor: '#F97316'
  },
  {
    id: 'slide-placements-2026',
    badge: 'HIGHEST PLACEMENT RECORDS',
    badgeColor: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
    title: 'Global Offers Up to ₹1.70 Cr &',
    highlightText: 'Domestic Packages at ₹54.75 LPA',
    description: 'Amazon, Microsoft, and Intel hire international students directly on campus. Under the 1950 Treaty, Nepali citizens have equal corporate placement rights in India.',
    primaryCtaText: 'Compare Placement Records',
    primaryCtaTab: 'compare',
    secondaryCtaText: 'Connect with Seniors',
    secondaryCtaTab: 'connect',
    bgGradient: 'from-slate-900 via-indigo-950 to-[#0B2545]',
    statBadgeTop: '🌍 ₹1.70 Cr Global Offer',
    statBadgeBottom: '🇮🇳 ₹54.75 LPA Domestic Top',
    imageUrl: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=1000&auto=format&fit=crop&q=80',
    accentColor: '#38BDF8'
  },
  {
    id: 'slide-unimatch-ai',
    badge: 'UNIKHOJ AI RECOMMENDER',
    badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
    title: 'Find Your Best-Fit University in',
    highlightText: 'Under 2 Minutes With AI Match',
    description: 'Tell us your Class 12 stream, NEB percentage, and budget. Our smart algorithm matches you with verified Indian universities with zero agent fees.',
    primaryCtaText: 'Start Free AI Match',
    primaryCtaTab: 'unimatch',
    secondaryCtaText: 'Ask UniKhoj AI',
    secondaryCtaAction: 'careerChat',
    bgGradient: 'from-purple-950 via-[#0B2545] to-[#1E3A8A]',
    statBadgeTop: '✨ 98% Match Accuracy',
    statBadgeBottom: 'Zero Agent Commission',
    imageUrl: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=1000&auto=format&fit=crop&q=80',
    accentColor: '#A855F7'
  }
];

interface FlipkartHeroCarouselProps {
  onOpenCareerChat?: () => void;
  onOpenCommunityModal?: () => void;
}

export const FlipkartHeroCarousel: React.FC<FlipkartHeroCarouselProps> = ({
  onOpenCareerChat,
  onOpenCommunityModal
}) => {
  const { setActiveTab } = useUniKhoj();
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartXRef = useRef<number | null>(null);
  const touchEndXRef = useRef<number | null>(null);

  // Auto-advance every 5.5 seconds
  useEffect(() => {
    if (isPaused) return;

    const timer = setInterval(() => {
      setCurrentSlideIndex((prev) => (prev + 1) % CAROUSEL_SLIDES.length);
    }, 5500);

    return () => clearInterval(timer);
  }, [isPaused]);

  const handleNext = () => {
    setCurrentSlideIndex((prev) => (prev + 1) % CAROUSEL_SLIDES.length);
  };

  const handlePrev = () => {
    setCurrentSlideIndex((prev) => (prev - 1 + CAROUSEL_SLIDES.length) % CAROUSEL_SLIDES.length);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.targetTouches[0].clientX;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    touchEndXRef.current = e.targetTouches[0].clientX;
  };

  const handleTouchEnd = () => {
    if (!touchStartXRef.current || !touchEndXRef.current) return;
    const distance = touchStartXRef.current - touchEndXRef.current;
    const minSwipeDistance = 50;

    if (distance > minSwipeDistance) {
      // Swiped left -> next
      handleNext();
    } else if (distance < -minSwipeDistance) {
      // Swiped right -> prev
      handlePrev();
    }

    touchStartXRef.current = null;
    touchEndXRef.current = null;
  };

  const currentSlide = CAROUSEL_SLIDES[currentSlideIndex];

  return (
    <section 
      className="relative max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 my-3 sm:my-5"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div 
        className={`relative overflow-hidden rounded-3xl bg-gradient-to-r ${currentSlide.bgGradient} text-white shadow-xl border border-white/10 transition-all duration-700`}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {/* Background glow orbs */}
        <div className="absolute top-0 right-0 -mt-12 -mr-12 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 -mb-12 w-80 h-80 bg-orange-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 items-center min-h-[360px] sm:min-h-[380px] p-6 sm:p-8 lg:p-10 gap-6 lg:gap-8">
          {/* Left Column: Text & CTAs */}
          <div className="lg:col-span-7 space-y-4 sm:space-y-5 text-left">
            {/* Live Pill Badge */}
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold border backdrop-blur-md transition-all shadow-xs"
                 style={{ backgroundColor: 'rgba(255, 255, 255, 0.08)' }}>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border ${currentSlide.badgeColor}`}>
                {currentSlide.badge}
              </span>
              <span className="flex items-center gap-1 text-slate-200 text-[11px]">
                <Clock className="w-3 h-3 text-emerald-400" />
                <span>Updated for 2026 Session</span>
              </span>
            </div>

            {/* Headline */}
            <div className="space-y-1">
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold font-display tracking-tight text-white leading-tight">
                {currentSlide.title}{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-orange-400 via-amber-300 to-emerald-400">
                  {currentSlide.highlightText}
                </span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-2xl pt-1">
                {currentSlide.description}
              </p>
            </div>

            {/* CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setActiveTab(currentSlide.primaryCtaTab);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="px-5 sm:px-6 py-3 rounded-2xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs sm:text-sm flex items-center gap-2 shadow-lg shadow-orange-500/30 transition-all cursor-pointer active:scale-95 group"
              >
                <span>{currentSlide.primaryCtaText}</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </button>

              {currentSlide.secondaryCtaText && (
                <button
                  type="button"
                  onClick={() => {
                    if (currentSlide.secondaryCtaAction === 'careerChat' && onOpenCareerChat) {
                      onOpenCareerChat();
                    } else if (currentSlide.secondaryCtaAction === 'community' && onOpenCommunityModal) {
                      onOpenCommunityModal();
                    } else if (currentSlide.secondaryCtaTab) {
                      setActiveTab(currentSlide.secondaryCtaTab);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                  }}
                  className="px-4 sm:px-5 py-3 rounded-2xl bg-white/10 hover:bg-white/15 text-white font-semibold text-xs sm:text-sm border border-white/15 backdrop-blur-md transition-all cursor-pointer active:scale-95 flex items-center gap-1.5"
                >
                  {currentSlide.secondaryCtaAction === 'careerChat' && <Sparkles className="w-3.5 h-3.5 text-orange-400" />}
                  {currentSlide.secondaryCtaAction === 'community' && <Award className="w-3.5 h-3.5 text-emerald-400" />}
                  <span>{currentSlide.secondaryCtaText}</span>
                </button>
              )}
            </div>

            {/* Micro Trust Indicators */}
            <div className="pt-2 flex flex-wrap items-center gap-4 text-[11px] text-slate-300">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Zero Consultancy Fees</span>
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
                <span>Verified Direct Indian Admissions</span>
              </span>
              <span className="flex items-center gap-1.5">
                <GraduationCap className="w-3.5 h-3.5 text-amber-400" />
                <span>TU Equivalence Guaranteed</span>
              </span>
            </div>
          </div>

          {/* Right Column: Visual Preview Card */}
          <div className="lg:col-span-5 relative flex items-center justify-center">
            <div className="relative w-full max-w-sm sm:max-w-md aspect-4/3 rounded-2xl overflow-hidden shadow-2xl border border-white/20 group">
              {currentSlide.imageUrl?.trim() ? (
                <img
                  src={currentSlide.imageUrl}
                  alt={currentSlide.title}
                  className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-700"
                />
              ) : null}
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />

              {/* Floating Top Badge */}
              <div className="absolute top-3 left-3 bg-[#0B2545]/90 backdrop-blur-md border border-white/20 text-white px-3 py-1 rounded-xl text-xs font-bold shadow-lg flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>{currentSlide.statBadgeTop}</span>
              </div>

              {/* Floating Bottom Badge */}
              <div className="absolute bottom-3 left-3 right-3 bg-white/95 backdrop-blur-md text-[#0B2545] p-2.5 rounded-xl shadow-lg border border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500 text-white flex items-center justify-center font-bold text-xs shrink-0">
                    <TrendingUp className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500 font-semibold uppercase leading-tight">Key Highlight</div>
                    <div className="text-xs font-bold text-slate-900 leading-tight">{currentSlide.statBadgeBottom}</div>
                  </div>
                </div>
                <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                  Verified
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Carousel Navigation Arrows (Desktop) */}
        <button
          type="button"
          onClick={handlePrev}
          aria-label="Previous Slide"
          className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/40 hover:bg-black/70 text-white items-center justify-center backdrop-blur-md border border-white/20 transition-all cursor-pointer z-20"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={handleNext}
          aria-label="Next Slide"
          className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/40 hover:bg-black/70 text-white items-center justify-center backdrop-blur-md border border-white/20 transition-all cursor-pointer z-20"
        >
          <ChevronRight className="w-5 h-5" />
        </button>

        {/* Pagination Dots & Progress Indicators */}
        <div className="absolute bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 z-20 bg-black/30 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10">
          {CAROUSEL_SLIDES.map((slide, idx) => (
            <button
              key={slide.id}
              type="button"
              onClick={() => setCurrentSlideIndex(idx)}
              aria-label={`Go to slide ${idx + 1}`}
              className={`transition-all duration-300 rounded-full cursor-pointer ${
                currentSlideIndex === idx
                  ? 'w-6 h-2 bg-emerald-400'
                  : 'w-2 h-2 bg-white/40 hover:bg-white/70'
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
};
