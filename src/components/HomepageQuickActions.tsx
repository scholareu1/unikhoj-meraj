import React from 'react';
import { 
  Sparkles, 
  Compass, 
  Layers, 
  Award, 
  FileCheck2, 
  Users, 
  BookOpenCheck, 
  UserCircle2, 
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  ExternalLink
} from 'lucide-react';
import { useUniKhoj, NavigationTab } from '../context/UniKhojContext.tsx';

interface HomepageQuickActionsProps {
  onOpenAdmissionGuide?: () => void;
  onOpenCareerChat?: () => void;
  className?: string;
}

export const HomepageQuickActions: React.FC<HomepageQuickActionsProps> = ({ 
  onOpenAdmissionGuide,
  onOpenCareerChat,
  className = ''
}) => {
  const { setActiveTab, compareList, currentUser } = useUniKhoj();

  // The 4 Core Bento Grid Feature Cards
  const coreBentoCards: {
    title: string;
    headline: string;
    description: string;
    tab: NavigationTab;
    icon: React.ReactNode;
    iconBg: string;
    iconColor: string;
    badgeText: string;
    badgeStyle: string;
    accentHover: string;
  }[] = [
    {
      title: 'UniMatch AI',
      headline: 'Match by NEB %, Stream & Budget',
      description: 'AI recommendation engine tailored to Nepali students. Input your +2 percentage, target stream, and budget to get instant matched universities with scholarship cutoffs.',
      tab: 'unimatch',
      icon: <Sparkles className="w-5 h-5 sm:w-6 sm:h-6" />,
      iconBg: 'bg-orange-50',
      iconColor: 'text-[#F97316]',
      badgeText: 'AI Match',
      badgeStyle: 'bg-orange-50 text-orange-700 border border-orange-200/80',
      accentHover: 'group-hover:border-orange-400 group-hover:shadow-orange-500/10'
    },
    {
      title: 'Explore Universities',
      headline: '80+ UGC & AICTE Campuses',
      description: 'Browse 80+ UGC & AICTE-recognized Indian campuses with CDC/TU equivalence, detailed fee breakdowns, hostel facilities, and Nepali student associations.',
      tab: 'universities',
      icon: <Compass className="w-5 h-5 sm:w-6 sm:h-6" />,
      iconBg: 'bg-blue-50',
      iconColor: 'text-blue-600',
      badgeText: '80+ Campuses',
      badgeStyle: 'bg-blue-50 text-blue-700 border border-blue-200/80',
      accentHover: 'group-hover:border-blue-400 group-hover:shadow-blue-500/10'
    },
    {
      title: 'Compare Universities',
      headline: 'Side-by-Side Verification',
      description: 'Place shortlisted universities side by side to evaluate annual tuition, living expenses, placement packages, NAAC rankings, and admission criteria.',
      tab: 'compare',
      icon: <Layers className="w-5 h-5 sm:w-6 sm:h-6" />,
      iconBg: 'bg-indigo-50',
      iconColor: 'text-indigo-600',
      badgeText: compareList.length > 0 ? `${compareList.length} Selected` : 'Side-by-Side',
      badgeStyle: 'bg-indigo-50 text-indigo-700 border border-indigo-200/80',
      accentHover: 'group-hover:border-indigo-400 group-hover:shadow-indigo-500/10'
    },
    {
      title: 'Scholarships & Grants',
      headline: 'COMPEX, ICCR & SAARC Waivers',
      description: 'Access 50+ verified scholarship opportunities including Embassy of India COMPEX, ICCR Golden Jubilee, and institutional fee waivers up to 100%.',
      tab: 'scholarships',
      icon: <Award className="w-5 h-5 sm:w-6 sm:h-6" />,
      iconBg: 'bg-amber-50',
      iconColor: 'text-amber-600',
      badgeText: '50+ Verified',
      badgeStyle: 'bg-amber-50 text-amber-800 border border-amber-200/80',
      accentHover: 'group-hover:border-amber-400 group-hover:shadow-amber-500/10'
    }
  ];

  // Secondary Fast Navigation Tools
  const secondaryActions = [
    {
      label: 'Direct Admission Track',
      hint: 'Verified submissions',
      tab: 'admission' as NavigationTab,
      icon: <FileCheck2 className="w-4 h-4 text-emerald-600" />
    },
    {
      label: 'Talk to Senior Mentor',
      hint: 'Nepali students in India',
      tab: 'connect' as NavigationTab,
      icon: <Users className="w-4 h-4 text-rose-600" />
    },
    {
      label: 'Admission Roadmap',
      hint: 'Visa, TU & Documents',
      tab: 'admission' as NavigationTab,
      icon: <BookOpenCheck className="w-4 h-4 text-purple-600" />,
      onClick: onOpenAdmissionGuide
    },
    {
      label: 'Student Portal & Saved',
      hint: currentUser ? currentUser.name.split(' ')[0] : 'Log In / Register',
      tab: 'dashboard' as NavigationTab,
      icon: <UserCircle2 className="w-4 h-4 text-blue-600" />
    }
  ];

  const handleCardClick = (tab: NavigationTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <section className={`py-3 sm:py-6 bg-slate-50 ${className}`}>
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 space-y-3 sm:space-y-4">
        
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] sm:text-xs font-bold bg-orange-50 text-orange-700 border border-orange-200/80 mb-1">
              <Sparkles className="w-3 h-3 text-orange-500" />
              <span>Core Student Services</span>
            </div>
            <h2 className="text-base sm:text-2xl font-black text-[#0B2545] tracking-tight font-display">
              Main Feature Dashboard
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Instant access to verified universities, UniMatch AI matching, scholarship guidelines, and senior student mentors.
            </p>
          </div>

          <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 bg-white px-3 py-1.5 rounded-xl border border-slate-200/80 shadow-2xs">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-medium">100% Free Academic Guidance for Nepali Students</span>
          </div>
        </div>

        {/* 2x2 Bento Grid for Core 4 Features */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4.5">
          {coreBentoCards.map((card) => (
            <button
              key={card.title}
              type="button"
              onClick={() => handleCardClick(card.tab)}
              className={`rounded-2xl bg-white border border-slate-200/80 p-4 sm:p-5.5 text-left flex flex-col justify-between shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 group cursor-pointer focus:outline-hidden relative ${card.accentHover}`}
            >
              <div className="space-y-3">
                {/* Top Row: Icon + Status Pill Badge */}
                <div className="flex items-center justify-between">
                  <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl ${card.iconBg} ${card.iconColor} flex items-center justify-center shadow-xs transition-transform duration-200 group-hover:scale-105 shrink-0`}>
                    {card.icon}
                  </div>

                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] sm:text-xs font-bold ${card.badgeStyle} shadow-2xs`}>
                      {card.badgeText}
                    </span>
                    <div className="w-7 h-7 rounded-full bg-slate-50 group-hover:bg-slate-100 flex items-center justify-center transition-colors">
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-700 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </div>
                </div>

                {/* Content: Title, Kicker & Description with line-clamp-3 and no awkward truncation */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base sm:text-lg font-black text-slate-900 group-hover:text-blue-600 transition-colors">
                      {card.title}
                    </h3>
                  </div>
                  <div className="text-xs font-semibold text-slate-700">
                    {card.headline}
                  </div>
                  <p className="text-xs sm:text-[13px] text-slate-500 leading-relaxed line-clamp-3">
                    {card.description}
                  </p>
                </div>
              </div>

              {/* Bottom Action Hint */}
              <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-slate-600 group-hover:text-orange-600 transition-colors">
                <span>Explore {card.title}</span>
                <span className="text-[11px] text-slate-400 group-hover:text-orange-500">Free Access &gt;</span>
              </div>
            </button>
          ))}
        </div>

        {/* Secondary Services Strip (Preserves Direct Track, Mentors, Roadmap, Dashboard) */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-2.5 pt-1">
          {secondaryActions.map((sec) => (
            <button
              key={sec.label}
              type="button"
              onClick={() => {
                if (sec.onClick) {
                  sec.onClick();
                } else {
                  handleCardClick(sec.tab);
                }
              }}
              className="p-2.5 sm:p-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-200/80 shadow-2xs hover:shadow-xs transition-all text-left flex items-center gap-2.5 cursor-pointer group"
            >
              <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                {sec.icon}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-slate-800 truncate group-hover:text-blue-600 transition-colors">
                  {sec.label}
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  {sec.hint}
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* Free Career Advice Pill Banner */}
        <div className="p-3 sm:p-4 rounded-2xl bg-gradient-to-r from-[#0B2545] to-[#1E3A8A] text-white flex flex-col sm:flex-row items-center justify-between gap-3 shadow-xs">
          <div className="space-y-0.5 text-center sm:text-left">
            <h4 className="font-bold text-xs sm:text-sm text-white">
              Need personalized advice for your NEB percentage?
            </h4>
            <p className="text-[11px] sm:text-xs text-slate-300">
              Chat directly with our Kathmandu & Delhi desks about tuition fees, quotas, and hostels.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenCareerChat}
            className="px-4 py-2 rounded-full bg-[#F97316] hover:bg-[#EA580C] text-white font-bold text-xs shrink-0 shadow-md shadow-orange-500/25 transition-all cursor-pointer active:scale-95 flex items-center gap-1.5"
          >
            <span>Free Expert Career Advice &gt;</span>
          </button>
        </div>

      </div>
    </section>
  );
};
