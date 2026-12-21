import React from 'react';
import { 
  ArrowRight, 
  Sparkles 
} from 'lucide-react';
import { useUniKhoj } from '../context/UniKhojContext.tsx';

interface HeroSectionProps {
  onSearchSubmit?: (query: string, filterParams?: { stream?: string; location?: string; degree?: string; budget?: number }) => void;
  onExploreScholarships?: () => void;
  className?: string;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ 
  onExploreScholarships,
  className = ''
}) => {
  const { setActiveTab } = useUniKhoj();

  return (
    <section className={`relative overflow-hidden py-5 sm:py-8 bg-gradient-to-b from-[#0B2545]/5 via-white to-slate-50 border-y border-slate-100 ${className}`}>
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 space-y-4 sm:space-y-5">
        
        {/* Main Hero Header: Clean, High Impact & Zero Bulky Search Form */}
        <div className="text-center max-w-3xl mx-auto space-y-2 sm:space-y-2.5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-blue-50 border border-blue-200/80 shadow-2xs text-blue-950">
            <span className="w-1.5 h-1.5 rounded-full bg-[#F97316] animate-pulse" />
            <span className="font-extrabold text-[#0B2545]">One Dream | One Journey | One Khoj</span>
            <span className="text-blue-300">|</span>
            <span className="text-orange-600 font-bold">Dedicated for Nepali Students</span>
          </div>

          <h1 className="text-xl sm:text-3xl lg:text-4xl font-black text-[#0B2545] tracking-tight leading-tight font-display">
            Your Journey to India&apos;s Best Universities Starts Here.
          </h1>

          <p className="text-[11px] sm:text-sm text-slate-600 max-w-2xl mx-auto leading-relaxed">
            Discover verified NAAC A++ universities, compare INR tuition fees, unlock Embassy (COMPEX/ICCR) scholarships, and connect with senior Nepali mentors.
          </p>

          {/* Primary Action Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                setActiveTab('universities');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="px-4 sm:px-6 py-2 sm:py-2.5 rounded-xl bg-[#0B2545] hover:bg-[#1E3A8A] text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 shadow-md shadow-blue-950/15 transition-all cursor-pointer active:scale-95"
            >
              <span>Explore Verified Universities</span>
              <ArrowRight className="w-3.5 h-3.5 text-orange-400" />
            </button>

            <button
              type="button"
              onClick={() => {
                if (onExploreScholarships) {
                  onExploreScholarships();
                } else {
                  setActiveTab('scholarships');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
              className="px-4 sm:px-6 py-2 sm:py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs sm:text-sm border border-slate-300 flex items-center gap-1.5 shadow-2xs transition-all cursor-pointer active:scale-95"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>Explore Scholarships</span>
            </button>
          </div>
        </div>

        {/* Verified Trust Indicators (Compact Single-Row Grid) */}
        <div className="max-w-4xl mx-auto grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 text-center pt-1">
          <div className="p-2 sm:p-2.5 bg-white rounded-xl border border-slate-100 shadow-2xs">
            <div className="text-lg sm:text-xl font-black text-[#0B2545] font-display">2,500+</div>
            <div className="text-[10px] sm:text-[11px] text-slate-500 font-semibold">Nepali Students Guided</div>
          </div>
          <div className="p-2 sm:p-2.5 bg-white rounded-xl border border-slate-100 shadow-2xs">
            <div className="text-lg sm:text-xl font-black text-[#0B2545] font-display">80+</div>
            <div className="text-[10px] sm:text-[11px] text-slate-500 font-semibold">Accredited Campuses</div>
          </div>
          <div className="p-2 sm:p-2.5 bg-white rounded-xl border border-slate-100 shadow-2xs">
            <div className="text-lg sm:text-xl font-black text-[#F97316] font-display">100% Free</div>
            <div className="text-[10px] sm:text-[11px] text-slate-500 font-semibold">Direct University Counseling</div>
          </div>
          <div className="p-2 sm:p-2.5 bg-white rounded-xl border border-slate-100 shadow-2xs">
            <div className="text-lg sm:text-xl font-black text-emerald-700 font-display">TU / AIU</div>
            <div className="text-[10px] sm:text-[11px] text-slate-500 font-semibold">Equivalence Guaranteed</div>
          </div>
        </div>

      </div>
    </section>
  );
};
