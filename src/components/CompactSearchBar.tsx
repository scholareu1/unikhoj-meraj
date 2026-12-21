import React, { useState } from 'react';
import { Search, ArrowRight, X, Sparkles, Award, Compass } from 'lucide-react';
import { useUniKhoj } from '../context/UniKhojContext.tsx';

interface CompactSearchBarProps {
  onSearch: (query: string, filterParams?: any) => void;
  className?: string;
}

export const CompactSearchBar: React.FC<CompactSearchBarProps> = ({ 
  onSearch,
  className = '' 
}) => {
  const { setActiveTab } = useUniKhoj();
  const [query, setQuery] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;

    // Smart routing: if searching specifically for scholarships, open scholarship directory
    const lower = trimmed.toLowerCase();
    if (lower.includes('scholarship') || lower.includes('compex') || lower.includes('iccr')) {
      setActiveTab('scholarships');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    onSearch(trimmed);
  };

  const handleQuickTagClick = (tag: string, targetTab: 'universities' | 'scholarships' = 'universities') => {
    setQuery(tag);
    if (targetTab === 'scholarships') {
      setActiveTab('scholarships');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      onSearch(tag);
    }
  };

  const popularTags: { label: string; tab: 'universities' | 'scholarships' }[] = [
    { label: 'B.Tech CSE', tab: 'universities' },
    { label: 'COMPEX Scholarship', tab: 'scholarships' },
    { label: 'VIT Vellore', tab: 'universities' },
    { label: 'Chandigarh University', tab: 'universities' },
    { label: 'B.Sc Nursing', tab: 'universities' },
    { label: 'MBA', tab: 'universities' },
    { label: 'ICCR Grant', tab: 'scholarships' }
  ];

  return (
    <section className={`max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-2 pb-2 sm:pb-3 ${className}`}>
      <div className="max-w-4xl mx-auto space-y-2.5">
        <form
          onSubmit={handleSubmit}
          className="relative flex items-center bg-white rounded-2xl border border-slate-200/90 shadow-sm hover:shadow-md focus-within:shadow-md focus-within:border-indigo-600 transition-all p-1.5 sm:p-2"
          role="search"
          aria-label="Universal Search"
        >
          {/* Search Icon */}
          <div className="pl-3 sm:pl-4 pr-2 text-orange-500 shrink-0 flex items-center">
            <Search className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>

          {/* Search Input */}
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search universities, courses, or scholarships (e.g. VIT Vellore, B.Tech CSE, COMPEX)..."
            aria-label="Search universities, courses, or scholarships"
            className="w-full text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 bg-transparent py-2 px-1 focus:outline-hidden"
          />

          {/* Clear Button */}
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-full shrink-0 mr-1 cursor-pointer transition-colors"
              aria-label="Clear search input"
            >
              <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          )}

          {/* Sleek Integrated Search Button */}
          <button
            type="submit"
            className="shrink-0 px-4 sm:px-6 py-2 sm:py-2.5 rounded-xl bg-[#0B2545] hover:bg-[#1E3A8A] text-white text-xs sm:text-sm font-bold flex items-center gap-2 shadow-xs transition-all cursor-pointer active:scale-95"
          >
            <span>Search</span>
            <ArrowRight className="w-3.5 h-3.5 text-orange-400 hidden sm:inline" />
          </button>
        </form>

        {/* Quick Filter Chips: Interactive, Scrollable Pill-shaped Chips */}
        <div className="flex items-center gap-2 text-xs text-slate-500 overflow-x-auto no-scrollbar scrollbar-hide py-1 whitespace-nowrap">
          <span className="font-semibold text-slate-400 shrink-0 text-xs flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-orange-500 inline" />
            <span>Quick:</span>
          </span>
          {popularTags.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => handleQuickTagClick(item.label, item.tab)}
              className="rounded-full bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-200 border border-slate-200 px-3 py-1 text-xs font-medium transition-all cursor-pointer shrink-0 shadow-2xs"
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};
