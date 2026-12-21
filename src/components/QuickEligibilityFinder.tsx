import React, { useState } from 'react';
import { 
  Sparkles, 
  ArrowRight, 
  GraduationCap, 
  Award, 
  CheckCircle2, 
  SlidersHorizontal,
  Compass,
  FileCheck
} from 'lucide-react';
import { useUniKhoj } from '../context/UniKhojContext.tsx';

interface QuickEligibilityFinderProps {
  onSearch?: (query: string, filterParams?: any) => void;
  className?: string;
}

export const QuickEligibilityFinder: React.FC<QuickEligibilityFinderProps> = ({ 
  onSearch,
  className = '' 
}) => {
  const { setActiveTab } = useUniKhoj();

  const [selectedStream, setSelectedStream] = useState<'Engineering' | 'Medical' | 'Management' | 'Computer/IT'>('Engineering');
  const [selectedQuota, setSelectedQuota] = useState<'COMPEX' | 'ICCR' | 'SAARC' | 'Self-Finance'>('SAARC');
  const [percentageRange, setPercentageRange] = useState<'75+' | '60-75' | '50-60'>('60-75');

  const streams = [
    { id: 'Engineering', label: 'Engineering (B.Tech)', icon: '⚙️' },
    { id: 'Medical', label: 'Medical & Nursing', icon: '🩺' },
    { id: 'Management', label: 'Management (BBA/MBA)', icon: '📊' },
    { id: 'Computer/IT', label: 'IT & BCA/MCA', icon: '💻' }
  ] as const;

  const quotas = [
    { id: 'SAARC', label: 'SAARC Direct Seats', desc: 'Direct admission based on NEB marks' },
    { id: 'COMPEX', label: 'COMPEX Quota', desc: 'Embassy of India Kathmandu scholarship' },
    { id: 'ICCR', label: 'ICCR Scheme', desc: 'Full tuition + living stipend grant' },
    { id: 'Self-Finance', label: 'Self-Finance / Waivers', desc: 'Institutional merit waivers up to 100%' }
  ] as const;

  // Real-time matched metrics based on selection
  const getMatchStats = () => {
    switch (selectedStream) {
      case 'Engineering':
        return { colleges: 38, scholarships: 12, avgTuition: '₹1.2L - ₹2.5L/yr' };
      case 'Medical':
        return { colleges: 18, scholarships: 6, avgTuition: '₹1.5L - ₹4.0L/yr' };
      case 'Management':
        return { colleges: 26, scholarships: 9, avgTuition: '₹95k - ₹2.2L/yr' };
      case 'Computer/IT':
        return { colleges: 32, scholarships: 11, avgTuition: '₹1.1L - ₹2.4L/yr' };
    }
  };

  const matchStats = getMatchStats();

  const handleApplyFilter = () => {
    if (selectedQuota === 'COMPEX' || selectedQuota === 'ICCR') {
      setActiveTab('scholarships');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      if (onSearch) {
        onSearch(selectedStream, { stream: selectedStream });
      } else {
        setActiveTab('universities');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  return (
    <div className={`rounded-2xl bg-gradient-to-br from-[#0B2545] via-[#102A54] to-[#1E3A8A] text-white p-4 sm:p-6 shadow-md border border-slate-700/60 ${className}`}>
      <div className="space-y-4">
        {/* Header with Live Status */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div className="space-y-0.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-orange-500/20 text-orange-300 border border-orange-400/30">
              <Sparkles className="w-3 h-3 text-orange-400" />
              <span>High-Value Student Conversion Widget</span>
            </div>
            <h3 className="text-base sm:text-lg font-bold text-white tracking-tight flex items-center gap-2">
              <span>Quick Eligibility & Scholarship Finder</span>
            </h3>
            <p className="text-xs text-slate-300">
              Filter top-ranked Indian universities and Embassy fee waivers instantly for your academic stream.
            </p>
          </div>

          <div className="flex items-center gap-2 bg-white/10 backdrop-blur-xs px-3 py-1.5 rounded-xl border border-white/10 shrink-0">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span className="text-[11px] font-semibold text-emerald-300">
              {matchStats.colleges} Campuses & {matchStats.scholarships} Schemes Open
            </span>
          </div>
        </div>

        {/* 1. Academic Stream Selection */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
            <GraduationCap className="w-3.5 h-3.5 text-orange-400" />
            <span>Select Target Academic Stream:</span>
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {streams.map((s) => {
              const isSelected = selectedStream === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedStream(s.id)}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold text-left transition-all flex items-center gap-2 cursor-pointer border ${
                    isSelected
                      ? 'bg-orange-500 text-white border-orange-400 shadow-sm shadow-orange-500/30'
                      : 'bg-white/10 hover:bg-white/15 text-slate-200 border-white/10'
                  }`}
                >
                  <span className="text-sm">{s.icon}</span>
                  <span className="truncate">{s.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Country / Admission Quota Selection */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5 text-amber-400" />
            <span>Select Quota or Funding Category:</span>
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {quotas.map((q) => {
              const isSelected = selectedQuota === q.id;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setSelectedQuota(q.id)}
                  className={`p-2 rounded-xl text-left transition-all cursor-pointer border ${
                    isSelected
                      ? 'bg-white text-[#0B2545] border-white shadow-sm font-bold'
                      : 'bg-white/10 hover:bg-white/15 text-slate-200 border-white/10'
                  }`}
                >
                  <div className="text-xs font-bold truncate">{q.label}</div>
                  <div className={`text-[10px] leading-tight truncate ${isSelected ? 'text-slate-600' : 'text-slate-400'}`}>
                    {q.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Class 12 / NEB Marks Band & Instant Action CTA */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-white/10">
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <span className="text-xs text-slate-300 shrink-0">Class 12 / NEB Band:</span>
            <div className="flex items-center gap-1.5">
              {(['75+', '60-75', '50-60'] as const).map((range) => (
                <button
                  key={range}
                  type="button"
                  onClick={() => setPercentageRange(range)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer border ${
                    percentageRange === range
                      ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-2xs'
                      : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                  }`}
                >
                  {range === '75+' ? '75%+ (A/A+)' : range === '60-75' ? '60% - 75% (B+)' : '50% - 60% (C/C+)'}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={handleApplyFilter}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md shadow-orange-500/30 transition-all cursor-pointer active:scale-95 shrink-0"
          >
            <span>Check {matchStats.colleges} Eligible Options</span>
            <ArrowRight className="w-4 h-4 text-white" />
          </button>
        </div>
      </div>
    </div>
  );
};
