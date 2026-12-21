import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Search,
  X,
  Compass,
  Award,
  ArrowRight,
  MapPin,
  Sparkles,
  TrendingUp,
  Building
} from 'lucide-react';
import { useUniKhoj } from '../context/UniKhojContext.tsx';
import { University, Scholarship } from '../types/index.ts';
import { UniversityLogo } from './UniversityLogo.tsx';

interface SearchOverlayModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectUniversity?: (uni: University) => void;
  onSelectScholarship?: (sch: Scholarship) => void;
}

export const SearchOverlayModal: React.FC<SearchOverlayModalProps> = ({
  isOpen,
  onClose,
  onSelectUniversity,
  onSelectScholarship
}) => {
  const {
    universities,
    scholarships,
    setActiveTab,
    setSelectedUniForModal,
    setSelectedScholarshipForModal
  } = useUniKhoj();

  const [query, setQuery] = useState('');
  const [selectedPill, setSelectedPill] = useState<string>('All');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 60);
      return () => clearTimeout(timer);
    } else {
      setQuery('');
      setSelectedPill('All');
    }
  }, [isOpen]);

  // Keep Escape keyboard shortcut working silently in the background + notify overlay visibility
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('unikhoj:modal-visibility', { detail: { isOpen: true } })
      );
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('unikhoj:modal-visibility', { detail: { isOpen: false } })
        );
      }
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Quick Filter Pills
  const filterPills = [
    'All',
    'B.Tech CSE',
    'COMPEX',
    'Scholarships',
    'VIT',
    'ICCR Scheme',
    'Universities',
    'MBA',
    'Pharmacy',
    'Punjab'
  ];

  const handlePillClick = (pill: string) => {
    setSelectedPill(pill);
    if (pill === 'All') {
      setQuery('');
    } else if (pill === 'Universities') {
      setQuery('');
      setActiveTab('universities');
      onClose();
    } else if (pill === 'Scholarships') {
      setQuery('');
      setActiveTab('scholarships');
      onClose();
    } else {
      setQuery(pill);
    }
  };

  const q = query.trim().toLowerCase();

  // Matched Universities
  const matchedUnis = universities
    .filter((u) => {
      if (!q) return false;
      const matchName =
        (u.name || '').toLowerCase().includes(q) ||
        (u.shortName || '').toLowerCase().includes(q);
      const matchCity =
        (u.city || '').toLowerCase().includes(q) ||
        (u.state || '').toLowerCase().includes(q);
      const matchCourse = u.courses?.some(
        (c) =>
          (c.name || '').toLowerCase().includes(q) ||
          (c.stream || '').toLowerCase().includes(q)
      );
      return matchName || matchCity || matchCourse;
    })
    .slice(0, 4);

  // Matched Scholarships
  const matchedSchols = scholarships
    .filter((s) => {
      if (!q) return false;
      const matchTitle =
        (s.title || '').toLowerCase().includes(q) ||
        (s.provider || '').toLowerCase().includes(q);
      const matchDesc =
        (s.description || '').toLowerCase().includes(q) ||
        (s.fundingAmount || '').toLowerCase().includes(q);
      const matchCourse = s.eligibleCourses?.some((c) =>
        (c || '').toLowerCase().includes(q)
      );
      return matchTitle || matchDesc || matchCourse;
    })
    .slice(0, 3);

  const handleOpenUni = (uni: University) => {
    onClose();
    if (onSelectUniversity) {
      onSelectUniversity(uni);
    } else {
      setSelectedUniForModal(uni);
      setActiveTab('universities');
    }
  };

  const handleOpenSchol = (sch: Scholarship) => {
    onClose();
    if (onSelectScholarship) {
      onSelectScholarship(sch);
    } else {
      setSelectedScholarshipForModal(sch);
      setActiveTab('scholarships');
    }
  };

  const handleViewAllInDirectory = () => {
    onClose();
    setActiveTab('universities');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const modalContent = (
    <div
      data-testid="global-search-overlay-scrim"
      className="fixed inset-0 z-[9999] glass-search-scrim flex flex-col justify-start items-center p-2.5 sm:p-4 animate-fadeIn"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Global Search"
        data-testid="global-search-modal-panel"
        className="w-full max-w-2xl glass-search-modal rounded-2xl sm:rounded-3xl overflow-hidden mt-2 sm:mt-12"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Diagonal Glossy Specular Glass Sheen */}
        <div
          aria-hidden="true"
          data-testid="global-search-glossy-sheen"
          className="glass-search-sheen absolute inset-0 rounded-inherit z-0"
        />

        {/* 1. Top Search Input Header with Crisp Frosted Close (×) Button */}
        <div className="relative z-10 p-3 sm:p-4 border-b glass-search-divider flex items-center gap-2.5">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/65 border border-white/85 text-blue-600 flex items-center justify-center shrink-0 shadow-2xs">
            <Search className="w-4 h-4" />
          </div>

          <input
            ref={inputRef}
            type="text"
            data-testid="global-search-modal-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search universities, courses, or scholarships (e.g. COMPEX, B.Tech, Sharda)..."
            className="flex-1 bg-transparent border-none text-xs sm:text-sm font-semibold text-slate-900 focus:outline-hidden placeholder:text-slate-500"
          />

          {query && (
            <button
              type="button"
              data-testid="global-search-clear-query-btn"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label="Clear search query"
              className="px-2 py-1 rounded-full text-[10px] font-bold text-slate-600 hover:text-slate-900 bg-white/45 hover:bg-white/75 border border-white/75 transition-colors cursor-pointer shrink-0"
            >
              Clear
            </button>
          )}

          {/* Crisp Frosted-Glass Close (×) Icon Button (Replaces "Esc" badge) */}
          <button
            type="button"
            data-testid="global-search-close-btn"
            onClick={onClose}
            aria-label="Close search"
            title="Close search (Esc)"
            className="glass-search-close-btn w-8 h-8 sm:w-8.5 sm:h-8.5 rounded-full text-slate-700 hover:text-slate-950 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4 stroke-[2.25]" />
          </button>
        </div>

        {/* 2. Quick Trending Filter Pills Row */}
        <div
          data-testid="global-search-trending-pills"
          className="relative z-10 px-3 py-2.5 sm:px-4 border-b glass-search-divider flex items-center gap-1.5 overflow-x-auto no-scrollbar"
        >
          <span className="text-[10px] font-extrabold text-slate-600 uppercase tracking-wider shrink-0 mr-1 flex items-center gap-1">
            <TrendingUp className="w-3 h-3 text-orange-500" />
            <span>Trending:</span>
          </span>
          {filterPills.map((pill) => {
            const isSelected = selectedPill === pill;
            return (
              <button
                key={pill}
                type="button"
                data-testid={`global-search-pill-${pill.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                onClick={() => handlePillClick(pill)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                  isSelected
                    ? 'bg-[#0B2545] text-white border border-[#0B2545] shadow-xs'
                    : 'glass-search-pill text-slate-800 hover:text-[#0B2545]'
                }`}
              >
                {pill}
              </button>
            );
          })}
        </div>

        {/* 3. Search Results & Popular Searches Area */}
        <div className="relative z-10 max-h-[60vh] overflow-y-auto p-3 sm:p-4 space-y-4">
          {q === '' ? (
            /* Default Suggestions (Layered Frosted-Glass 2x2 Mini-Cards) */
            <div className="space-y-3 py-1">
              <span className="text-[11px] font-extrabold text-slate-600 uppercase tracking-wider block">
                Popular Searches for Nepali Students
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  data-testid="global-search-popular-btech"
                  onClick={() => setQuery('B.Tech CSE')}
                  className="glass-search-mini-card p-3 rounded-xl text-left flex items-center gap-3 cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-lg bg-white/70 border border-white/90 flex items-center justify-center shrink-0 shadow-2xs">
                    <Compass className="w-4 h-4 text-blue-600" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-[#0B2545] truncate">
                      B.Tech Computer Science
                    </div>
                    <div className="text-[10px] font-medium text-slate-600 truncate">
                      Top engineering seats &amp; placements
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  data-testid="global-search-popular-compex"
                  onClick={() => setQuery('COMPEX')}
                  className="glass-search-mini-card p-3 rounded-xl text-left flex items-center gap-3 cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-lg bg-white/70 border border-white/90 flex items-center justify-center shrink-0 shadow-2xs">
                    <Award className="w-4 h-4 text-orange-600" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-[#0B2545] truncate">
                      COMPEX Scholarship Scheme
                    </div>
                    <div className="text-[10px] font-medium text-slate-600 truncate">
                      Embassy of India 100% waiver
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  data-testid="global-search-popular-iccr"
                  onClick={() => setQuery('ICCR')}
                  className="glass-search-mini-card p-3 rounded-xl text-left flex items-center gap-3 cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-lg bg-white/70 border border-white/90 flex items-center justify-center shrink-0 shadow-2xs">
                    <Award className="w-4 h-4 text-indigo-600" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-[#0B2545] truncate">
                      ICCR Golden Jubilee
                    </div>
                    <div className="text-[10px] font-medium text-slate-600 truncate">
                      Living allowance + tuition cover
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  data-testid="global-search-popular-campuses"
                  onClick={() => setQuery('Chandigarh')}
                  className="glass-search-mini-card p-3 rounded-xl text-left flex items-center gap-3 cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-lg bg-white/70 border border-white/90 flex items-center justify-center shrink-0 shadow-2xs">
                    <Building className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-[#0B2545] truncate">
                      Top Ranked Campuses
                    </div>
                    <div className="text-[10px] font-medium text-slate-600 truncate">
                      Chandigarh, VIT, Sharda &amp; LPU
                    </div>
                  </div>
                </button>
              </div>
            </div>
          ) : (
            /* Live Query Results (Layered Frosted-Glass Mini-Cards) */
            <div className="space-y-4">
              {/* Universities Match */}
              {matchedUnis.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-600 uppercase tracking-wider">
                    <span>Universities ({matchedUnis.length})</span>
                    <button
                      type="button"
                      onClick={handleViewAllInDirectory}
                      className="text-blue-700 hover:underline cursor-pointer lowercase font-bold"
                    >
                      view all →
                    </button>
                  </div>
                  <div className="space-y-2">
                    {matchedUnis.map((uni) => (
                      <button
                        key={uni.id}
                        type="button"
                        data-testid={`global-search-result-uni-${uni.id}`}
                        onClick={() => handleOpenUni(uni)}
                        className="glass-search-mini-card w-full p-2.5 sm:p-3 rounded-xl flex items-center justify-between text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <UniversityLogo
                            university={uni}
                            size="sm"
                            className="!w-8 !h-8"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-[#0B2545] truncate">
                              {uni.name}
                            </div>
                            <div className="text-[10px] text-slate-600 flex items-center gap-1.5 truncate mt-0.5">
                              <MapPin className="w-3 h-3 text-slate-500 shrink-0" />
                              <span>
                                {uni.city}, {uni.state}
                              </span>
                              <span>•</span>
                              <span className="font-bold text-blue-700">
                                NAAC {uni.naacGrade}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 ml-2">
                          <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-white/70 border border-white/90 text-[#0B2545] shadow-2xs">
                            View Profile
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Scholarships Match */}
              {matchedSchols.length > 0 && (
                <div className="space-y-2">
                  <span className="text-[11px] font-extrabold text-slate-600 uppercase tracking-wider block">
                    Scholarships &amp; Grants ({matchedSchols.length})
                  </span>
                  <div className="space-y-2">
                    {matchedSchols.map((sch) => (
                      <button
                        key={sch.id}
                        type="button"
                        data-testid={`global-search-result-sch-${sch.id}`}
                        onClick={() => handleOpenSchol(sch)}
                        className="glass-search-mini-card w-full p-2.5 sm:p-3 rounded-xl flex items-center justify-between text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-white/75 border border-white/90 text-orange-600 flex items-center justify-center shrink-0 font-bold text-xs shadow-2xs">
                            <Award className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-[#0B2545] truncate">
                              {sch.title}
                            </div>
                            <div className="text-[10px] text-orange-800 font-semibold truncate mt-0.5">
                              {sch.fundingAmount} • {sch.provider}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 ml-2">
                          <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-800">
                            {sch.status}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Zero match */}
              {matchedUnis.length === 0 && matchedSchols.length === 0 && (
                <div className="glass-search-mini-card rounded-xl text-center py-8 px-4 text-slate-600 space-y-2.5">
                  <Search className="w-6 h-6 text-slate-400 mx-auto" />
                  <p className="text-xs font-medium text-slate-700">
                    No exact match for &ldquo;{query}&rdquo;.
                  </p>
                  <button
                    type="button"
                    onClick={handleViewAllInDirectory}
                    className="px-4 py-1.5 rounded-xl bg-[#0B2545] text-white text-xs font-bold hover:bg-[#1E3A8A] shadow-xs cursor-pointer"
                  >
                    Browse All Universities
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 4. Translucent Frosted Footer Bar */}
        <div
          data-testid="global-search-footer"
          className="relative z-10 px-3.5 py-2.5 sm:px-4 sm:py-3 glass-search-footer flex items-center justify-between gap-2 text-[11px] text-slate-700"
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <Sparkles className="w-3.5 h-3.5 text-orange-500 shrink-0" />
            <span className="font-semibold truncate">
              Search 790+ Indian Universities &amp; Verified SAARC Grants
            </span>
          </div>

          <button
            type="button"
            data-testid="global-search-explore-directory-btn"
            onClick={handleViewAllInDirectory}
            className="font-extrabold text-[#0B2545] hover:text-blue-700 hover:underline shrink-0 cursor-pointer"
          >
            Explore Directory →
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(modalContent, document.body)
    : modalContent;
};
