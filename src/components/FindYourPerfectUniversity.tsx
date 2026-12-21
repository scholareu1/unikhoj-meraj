import React from 'react';
import { 
  Compass, 
  Gift, 
  Scale, 
  Sparkles,
  Users,
  FileCheck2,
  ArrowUpRight, 
  Target, 
  BookOpen, 
  Headphones, 
  ShieldCheck
} from 'lucide-react';
import { useUniKhoj, NavigationTab } from '../context/UniKhojContext.tsx';

interface FindYourPerfectUniversityProps {
  onOpenChat: () => void;
}

export const FindYourPerfectUniversity: React.FC<FindYourPerfectUniversityProps> = ({ onOpenChat }) => {
  const { setActiveTab, openOnlineAdmissionTracker } = useUniKhoj();

  // Primary Focus: 6 Clickable Hero Feature Cards
  const actionCards: {
    id: NavigationTab;
    testId: string;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
    staggerClass: string;
    customAction?: () => void;
  }[] = [
    {
      id: 'universities',
      testId: 'gateway-explore-universities',
      title: 'Explore Universities',
      subtitle: 'Courses, fees & rankings',
      icon: <Compass className="w-5 h-5 stroke-[1.9]" />,
      staggerClass: 'hero-stagger-1'
    },
    {
      id: 'scholarships',
      testId: 'gateway-explore-scholarships',
      title: 'Explore Scholarships',
      subtitle: 'Grants & fee waivers',
      icon: <Gift className="w-5 h-5 stroke-[1.9]" />,
      staggerClass: 'hero-stagger-2'
    },
    {
      id: 'compare',
      testId: 'gateway-compare-universities',
      title: 'Compare Universities',
      subtitle: 'Side-by-side comparison',
      icon: <Scale className="w-5 h-5 stroke-[1.9]" />,
      staggerClass: 'hero-stagger-3'
    },
    {
      id: 'unimatch',
      testId: 'gateway-try-unimatch',
      title: 'Try with Match',
      subtitle: '60-sec AI university match',
      icon: <Sparkles className="w-5 h-5 stroke-[1.9]" />,
      staggerClass: 'hero-stagger-4'
    },
    {
      id: 'connect',
      testId: 'gateway-connect-students-cws',
      title: 'Connect with Students (CWS)',
      subtitle: 'Chat with senior mentors',
      icon: <Users className="w-5 h-5 stroke-[1.9]" />,
      staggerClass: 'hero-stagger-5'
    },
    {
      id: 'admission',
      testId: 'gateway-online-admission-tracker',
      title: 'Online Admission Tracking',
      subtitle: 'Live application status',
      icon: <FileCheck2 className="w-5 h-5 stroke-[1.9]" />,
      staggerClass: 'hero-stagger-6',
      customAction: () => openOnlineAdmissionTracker()
    }
  ];

  // Minimized 4 Non-Clickable Info Blocks (Soft, low-focus ambient trust strip)
  const staticHighlightBadges = [
    {
      testId: 'static-badge-tailored-nepal',
      title: 'Tailored for Nepal',
      desc: 'NEB +2, SAARC & TU recognized',
      icon: <Target className="w-3.5 h-3.5 text-slate-500/70 stroke-[1.6]" />
    },
    {
      testId: 'static-badge-verified-campuses',
      title: 'Verified Campuses & Global Grants',
      desc: 'NAAC A++ & worldwide scholarships',
      icon: <BookOpen className="w-3.5 h-3.5 text-slate-500/70 stroke-[1.6]" />
    },
    {
      testId: 'static-badge-cws-mentors',
      title: 'Senior Student Mentors (CWS)',
      desc: 'Direct guidance from Nepali seniors',
      icon: <Headphones className="w-3.5 h-3.5 text-slate-500/70 stroke-[1.6]" />
    },
    {
      testId: 'static-badge-admission-tracking',
      title: 'Real-Time Admission Tracking',
      desc: 'Live profile, docs & offer letters',
      icon: <ShieldCheck className="w-3.5 h-3.5 text-slate-500/70 stroke-[1.6]" />
    }
  ];

  return (
    <section
      data-testid="home-glass-hero-section"
      className="relative z-10 overflow-hidden pt-3 pb-5 sm:py-6 bg-transparent border-b border-white/70"
    >
      {/* 1. Ambient Background Light Orbs behind the glass containers so blur(20px) saturate(180%) and 135deg white specular shine visibly pop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden bg-[radial-gradient(circle_at_18%_24%,rgba(56,189,248,0.18)_0%,transparent_48%),radial-gradient(circle_at_82%_26%,rgba(99,102,241,0.15)_0%,transparent_50%),radial-gradient(circle_at_50%_78%,rgba(148,163,184,0.22)_0%,transparent_54%)]"
      >
        <div className="absolute -top-10 left-[8%] w-72 h-72 rounded-full bg-sky-300/22 blur-3xl" />
        <div className="absolute top-6 right-[10%] w-72 h-72 rounded-full bg-indigo-300/18 blur-3xl" />
        <div className="absolute top-[38%] left-[36%] w-80 h-64 rounded-full bg-slate-300/28 blur-3xl" />
        <div className="absolute -bottom-12 left-[18%] w-72 h-64 rounded-full bg-sky-200/22 blur-3xl" />
        <div className="absolute -bottom-10 right-[18%] w-72 h-64 rounded-full bg-indigo-200/18 blur-3xl" />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 space-y-4 sm:space-y-5">
        {/* Compact Top Hero / Navigation Welcome Panel with Half-Surface Specular Reflection & Beveled Glass Edges */}
        <div
          data-testid="frosted-hero-card"
          className="glass-hero-panel overflow-hidden rounded-2xl px-3.5 py-2.5 sm:px-5 sm:py-3.5 flex items-center justify-between gap-2.5"
        >
          {/* Half-Surface Diagonal Specular Reflection Overlay */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-2xl bg-[linear-gradient(135deg,rgba(255,255,255,0.75)_0%,rgba(255,255,255,0.28)_42%,rgba(255,255,255,0.04)_55%,rgba(255,255,255,0.0)_100%)]"
          />

          <div className="relative z-10 min-w-0 flex-1">
            <h2 className="text-[14px] sm:text-lg font-bold text-[#0F172A] tracking-tight leading-snug">
              Find Your Perfect University
            </h2>
            <p className="text-[11px] sm:text-xs text-[#475569] leading-tight mt-0.5">
              790+ verified campuses, SAARC scholarships &amp; live tracking
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenChat}
            data-testid="free-expert-career-advice-btn"
            className="relative z-10 inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-full bg-white/80 hover:bg-white text-[#0F172A] border-t border-l border-white border-b border-r border-white/50 shadow-[inset_0_1px_2px_rgba(255,255,255,0.95),0_4px_14px_rgba(15,23,42,0.06)] font-semibold text-[11px] sm:text-xs tracking-tight transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 active:scale-[0.97] cursor-pointer shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#0D9488] shrink-0" />
            <span className="whitespace-nowrap">Free Advice</span>
          </button>
        </div>

        {/* 2. Elevated 6 Hero Feature Cards (Half-Surface 135deg Specular Reflection, Beveled Edges, blur(20px) saturate(180%) & Hover Glint) */}
        <div
          data-testid="home-feature-card-grid"
          className="grid grid-cols-2 md:grid-cols-3 gap-4 sm:gap-5"
        >
          {actionCards.map((card) => (
            <button
              key={card.title}
              type="button"
              data-testid={card.testId}
              onClick={() => {
                if (card.customAction) {
                  card.customAction();
                } else {
                  setActiveTab(card.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
              className={`hero-glass-card-enter ${card.staggerClass} glass-card-interactive group relative rounded-2xl p-3 sm:p-4 min-h-[108px] sm:min-h-[132px] text-left flex flex-col justify-between cursor-pointer`}
            >
              {/* Top Row: Crisp Glossy Icon Badge + Diagonal Arrow */}
              <div className="relative z-10 flex items-center justify-between w-full">
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white/80 text-[#0D9488] border-t border-l border-white border-b border-r border-white/50 shadow-[inset_0_1px_2px_rgba(255,255,255,0.95),0_4px_12px_rgba(15,23,42,0.06)] flex items-center justify-center shrink-0 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105 group-hover:-translate-y-0.5 group-hover:bg-white">
                  {card.icon}
                </div>
                <div className="w-6 h-6 rounded-full bg-white/70 border-t border-l border-white border-b border-r border-white/40 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9)] flex items-center justify-center shrink-0 transition-all duration-300 group-hover:bg-white group-hover:shadow-2xs">
                  <ArrowUpRight className="w-3.5 h-3.5 text-slate-600 group-hover:text-[#0D9488] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 shrink-0" />
                </div>
              </div>

              {/* Bottom Section: Strong Typographic Hierarchy & Single-Line Scannable Subtext */}
              <div className="relative z-10 pt-2.5 sm:pt-3 min-w-0 w-full">
                <div className="text-[13px] sm:text-[15px] font-bold leading-snug tracking-tight text-[#0F172A] group-hover:text-[#0B2545] transition-colors whitespace-normal">
                  {card.title}
                </div>
                <p
                  data-testid={`${card.testId}-subtitle`}
                  className="text-[10.5px] sm:text-[12px] leading-snug text-[#475569] mt-1 whitespace-nowrap truncate"
                >
                  {card.subtitle}
                </p>
              </div>
            </button>
          ))}
        </div>

        {/* 3. Minimized 4 Non-Clickable Info Blocks (Soft, Blurred Low-Focus Ambient Strip) */}
        <div
          data-testid="static-trust-strip"
          className="grid grid-cols-2 lg:grid-cols-4 gap-1.5 sm:gap-2 pt-0.5 pointer-events-none select-none opacity-50"
        >
          {staticHighlightBadges.map((item) => (
            <div
              key={item.title}
              data-testid={item.testId}
              className="rounded-lg px-2 py-1.5 sm:px-2.5 sm:py-1.5 bg-white/10 backdrop-blur-md border border-white/15 flex items-center gap-1.5"
            >
              <div className="relative z-10 w-4 h-4 flex items-center justify-center shrink-0">
                {item.icon}
              </div>
              <div className="relative z-10 min-w-0 flex-1">
                <div className="text-[11px] sm:text-[11.5px] font-medium text-slate-600/85 leading-tight whitespace-normal">
                  {item.title}
                </div>
                <div className="text-[9.5px] sm:text-[10px] text-slate-500/75 leading-tight whitespace-normal hidden sm:block">
                  {item.desc}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

