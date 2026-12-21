import React, { useState } from 'react';
import { 
  MapPin, 
  Award, 
  GraduationCap, 
  Check, 
  Plus, 
  ArrowRight, 
  ExternalLink,
  Users,
  ShieldCheck,
  Building,
  Pencil,
  Trash2,
  Loader2
} from 'lucide-react';
import type { University } from '../types/index.ts';
import { useUniKhoj } from '../context/UniKhojContext.tsx';
import { formatCurrency, matchMentorsForUniversity, getExpectedNepaliFeeSummary, formatNirfBadgeText } from '../utils/matching.ts';
import {
  formatRankingBadge,
  formatYearlyFeeDisplayUSD,
  getCountryByCode,
  isIndiaCountry,
  parseNumericRankValue,
  resolveUniversityCountryCode
} from '../utils/countryCatalog.ts';
import { CountryFlag } from './CountryFlag.tsx';
import { UniMatchScoreBadge } from './UniMatchScoreBadge.tsx';
import { UniversityLogo } from './UniversityLogo.tsx';
import { optimizeImageUrl } from '../utils/performanceOptimization.ts';

interface UniversityCardProps {
  university: University;
  onViewDetails: (uni: University) => void;
  onApplyNow: (uni: University) => void;
  onEdit?: (uni: University) => void;
  onDelete?: (id: string) => void;
  matchScore?: number;
}

const UniversityCardComponent: React.FC<UniversityCardProps> = ({
  university,
  onViewDetails,
  onApplyNow,
  onEdit,
  onDelete,
  matchScore
}) => {
  const [activeAction, setActiveAction] = useState<'profile' | 'apply' | null>(null);
  const { 
    currency, 
    compareList, 
    addToCompare, 
    removeFromCompare, 
    savedUniversities, 
    toggleSaveUniversity,
    isAdmin,
    deleteUniversity,
    toggleUniversityFeatured,
    mentors
  } = useUniKhoj();

  const isCompared = compareList.includes(university.id);
  const isSaved = savedUniversities.includes(university.id);
  const linkedMentors = matchMentorsForUniversity(university, mentors);

  const isIndia = isIndiaCountry(university);
  const countryMeta = getCountryByCode(resolveUniversityCountryCode(university));
  const feeSummary = getExpectedNepaliFeeSummary(university);
  const nirfBadge = formatNirfBadgeText(university);
  const intlRankBadge = formatRankingBadge(university);
  const intlRankNum = parseNumericRankValue(university.rankingValue ?? university.nirfRanking);
  const intlFeeDisplay = formatYearlyFeeDisplayUSD(university);

  const handleCompareClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isCompared) {
      removeFromCompare(university.id);
    } else {
      addToCompare(university.id);
    }
  };

  const handleSaveClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleSaveUniversity(university.id);
  };

  return (
    <div
      data-testid={`university-card-${university.id}`}
      className={`glass-uni-card-surface w-full min-w-0 max-w-full overflow-hidden box-border group rounded-2xl transition-all duration-300 flex flex-col relative ${
        university.isFeatured
          ? '!border-amber-400/85 ring-1 ring-amber-400/35 !bg-[rgba(255,252,240,0.82)]'
          : ''
      }`}
    >
      {/* Banner & Floating Badges */}
      <div className="relative h-44 w-full overflow-hidden bg-slate-100">
        <img
          src={
            optimizeImageUrl(university.bannerUrl, { width: 640, quality: 75, format: 'webp' }) ||
            'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=640&auto=format&fit=crop&fm=webp&q=75'
          }
          alt={university.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
          decoding="async"
          onError={(e) => {
            (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=640&auto=format&fit=crop&fm=webp&q=75';
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />

        {/* Top Badges - Compact & Highlighted */}
        <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5 items-center max-w-[78%]">
          {isIndia ? (
            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-white/95 text-[#0B2545] shadow-xs flex items-center gap-1 backdrop-blur-xs">
              <ShieldCheck className="w-3 h-3 text-blue-600" />
              <span>NAAC {university.naacGrade}</span>
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-white/95 text-[#0B2545] shadow-xs flex items-center gap-1 backdrop-blur-xs">
              <CountryFlag country={countryMeta.code} size="xs" />
              <span>{countryMeta.name}</span>
            </span>
          )}

          {isIndia ? (
            nirfBadge.isTop200 ? (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white shadow-sm border border-amber-300 flex items-center gap-1">
                <Award className="w-3 h-3 text-yellow-100 shrink-0" />
                <span>{nirfBadge.label}</span>
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#0B2545]/90 text-white shadow-xs backdrop-blur-xs">
                {nirfBadge.label}
              </span>
            )
          ) : intlRankBadge ? (
            intlRankNum <= 100 ? (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white shadow-sm border border-amber-300 flex items-center gap-1">
                <Award className="w-3 h-3 text-yellow-100 shrink-0" />
                <span>{intlRankBadge}</span>
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#0B2545]/90 text-white shadow-xs backdrop-blur-xs">
                {intlRankBadge}
              </span>
            )
          ) : null}
        </div>

        {/* Top Right Action Cluster: Admin Feature/Edit/Delete + Bookmark */}
        <div className="absolute top-2.5 right-2.5 flex items-center gap-1 z-10">
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleUniversityFeatured(university.id);
                }}
                className={`px-2 py-1 rounded-full text-[10px] font-bold shadow-md backdrop-blur-xs transition-colors cursor-pointer ${
                  university.isFeatured
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-white/90 hover:bg-amber-400 text-slate-800'
                }`}
                title={university.isFeatured ? 'Unpin Featured' : '⭐ Mark as Featured'}
              >
                {university.isFeatured ? '⭐ Featured' : '⭐ Feature'}
              </button>
              {onEdit && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onEdit(university);
                  }}
                  className="p-1.5 rounded-full bg-white/90 hover:bg-blue-600 text-slate-800 hover:text-white shadow-md backdrop-blur-xs transition-colors cursor-pointer"
                  title="Edit University"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (onDelete) {
                    onDelete(university.id);
                  } else {
                    deleteUniversity(university.id);
                  }
                }}
                className="p-1.5 rounded-full bg-white/90 hover:bg-rose-600 text-slate-800 hover:text-white shadow-md backdrop-blur-xs transition-colors cursor-pointer"
                title="Delete University"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          {/* Save / Bookmark Button */}
          <button
            type="button"
            onClick={handleSaveClick}
            className={`p-1.5 sm:p-2 rounded-full backdrop-blur-md transition-colors ${
              isSaved 
                ? 'bg-rose-500 text-white shadow-md' 
                : 'bg-black/40 text-white hover:bg-black/60'
            }`}
            title={isSaved ? 'Remove from saved' : 'Save university'}
            aria-label="Save university"
          >
            <svg 
              className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current" 
              viewBox="0 0 24 24" 
              stroke="currentColor" 
              strokeWidth={isSaved ? 0 : 2}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
            </svg>
          </button>
        </div>

        {/* Location & Established Overlay */}
        <div className="absolute bottom-3 left-3 right-3 text-white flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-medium drop-shadow-sm">
            <MapPin className="w-3.5 h-3.5 text-orange-400 shrink-0" />
            <span className="line-clamp-1">
              {isIndia
                ? `${university.city}, ${university.state}`
                : `${university.city}, ${university.state}, ${countryMeta.name}`}
            </span>
          </div>
          <span className="text-[11px] text-slate-300 font-medium bg-black/40 px-2 py-0.5 rounded-md backdrop-blur-xs">
            Est. {university.established}
          </span>
        </div>
      </div>

      {/* Card Content Body */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-4">
        <div>
          {/* Header with Dynamic UniMatch Badge or Prominent Logo */}
          <div className="flex items-start gap-3">
            <div className="relative shrink-0">
              {matchScore !== undefined ? (
                <UniMatchScoreBadge score={matchScore} size="md" />
              ) : (
                <>
                  <UniversityLogo university={university} size="md" />
                  <span className="absolute -bottom-1 -right-1 bg-emerald-500 text-white p-0.5 rounded-full ring-2 ring-white z-20">
                    <Check className="w-2.5 h-2.5" />
                  </span>
                </>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                {university.isFeatured && (
                  <span
                    data-testid={`uni-card-featured-badge-${university.id}`}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-700 border border-amber-400/40 shadow-sm"
                  >
                    ⭐ Featured University
                  </span>
                )}
                <span className="text-[11px] font-bold text-blue-700 uppercase tracking-wider block">
                  {university.type}
                </span>
                <span
                  data-testid={`uni-card-intake-badge-${university.id}`}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  2027-2028 Intake Open
                </span>
              </div>
              <h3 
                onClick={() => onViewDetails(university)}
                className="whitespace-normal break-words leading-snug text-sm sm:text-base font-bold text-slate-900 hover:text-blue-700 cursor-pointer transition-colors"
                title={university.name}
              >
                {university.name}
              </h3>
              <span className="text-xs text-slate-500 block whitespace-normal break-words leading-snug mt-0.5">
                {university.shortName} • {university.city}
              </span>
            </div>
          </div>

          {/* Quick Student Support & Highlights */}
          {isIndia ? (
            <div 
              onClick={() => onViewDetails(university)}
              className="mt-3 py-1.5 px-2.5 rounded-xl bg-orange-50/70 hover:bg-purple-50/80 border border-orange-100 hover:border-purple-200 flex items-center justify-between text-xs text-[#0B2545] cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-1.5 font-semibold truncate">
                <span className="text-sm">🇳🇵</span>
                <span className="truncate">
                  {linkedMentors.length > 0
                    ? `Talk to ${linkedMentors[0].name.split(' ')[0]} (${linkedMentors[0].fromCityNepal.split(',')[0]})`
                    : `${university.nepalSupport.nepaliStudentCount}+ Nepali Seniors`}
                </span>
              </div>
              {university.nepalSupport.equivalenceSupport && (
                <span className="text-[10px] text-emerald-700 font-bold bg-emerald-100/70 px-2 py-0.5 rounded-md shrink-0">
                  TU Equivalence OK
                </span>
              )}
            </div>
          ) : (
            <div 
              onClick={() => onViewDetails(university)}
              className="mt-3 py-1.5 px-2.5 rounded-xl bg-blue-50/70 hover:bg-blue-50 border border-blue-100 flex items-center justify-between text-xs text-[#0B2545] cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-1.5 font-semibold truncate">
                <CountryFlag country={countryMeta.code} size="xs" />
                <span className="truncate">{university.intakeMonths || countryMeta.intakeText}</span>
              </div>
              <span className="text-[10px] text-emerald-700 font-bold bg-emerald-100/70 px-2 py-0.5 rounded-md shrink-0">
                Open to Apply
              </span>
            </div>
          )}

          {/* Highest Package (India) or Key Highlights (International) */}
          {isIndia ? (
            <div className="mt-3 grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-white/50 border border-white/80 text-[11px]">
              <div>
                <span className="text-[10px] text-slate-500 uppercase tracking-tight block font-semibold">
                  🇮🇳 Domestic Highest
                </span>
                <span className="font-extrabold text-[#0B2545] text-xs">
                  ₹{university.placementStats.highestDomesticPackageLPA || university.placementStats.highestPackageLPA} LPA
                </span>
              </div>
              <div className="border-l border-slate-200 pl-2">
                <span className="text-[10px] text-emerald-700 uppercase tracking-tight block font-bold">
                  🌍 International Offer
                </span>
                <span className="font-extrabold text-emerald-600 text-xs">
                  {university.placementStats.highestInternationalPackageText || 
                   (university.placementStats.highestInternationalPackageLPA 
                     ? `₹${university.placementStats.highestInternationalPackageLPA >= 100 
                          ? (university.placementStats.highestInternationalPackageLPA / 100).toFixed(2) + ' Cr' 
                          : university.placementStats.highestInternationalPackageLPA + ' LPA'}`
                     : `₹1.02 Cr`)}
                </span>
              </div>
            </div>
          ) : (
            <div className="mt-3 grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-white/50 border border-white/80 text-[11px]">
              <div>
                <span className="text-[10px] text-slate-500 uppercase tracking-tight block font-semibold">
                  Global Ranking
                </span>
                <span className="font-extrabold text-[#0B2545] text-xs">
                  {intlRankBadge || 'QS Ranked'}
                </span>
              </div>
              <div className="border-l border-slate-200 pl-2">
                <span className="text-[10px] text-emerald-700 uppercase tracking-tight block font-bold">
                  Scholarships
                </span>
                <span className="font-extrabold text-emerald-600 text-xs truncate block">
                  {university.scholarshipsAvailable?.length || 0}+ Options
                </span>
              </div>
            </div>
          )}

          {/* Popular Courses Pills */}
          <div className="mt-3">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 flex items-center gap-1">
              <GraduationCap className="w-3.5 h-3.5 text-slate-400" />
              <span>Available Programs ({university.courses.length})</span>
            </div>
            <div className="flex flex-wrap gap-1">
              {university.courses.slice(0, 3).map(c => (
                <span 
                  key={c.id} 
                  className="px-2 py-0.5 text-xs rounded-md bg-slate-100 text-slate-700 border border-slate-200 font-medium"
                >
                  {isIndia ? c.degree : c.name}
                </span>
              ))}
              {university.courses.length > 3 && (
                <span className="px-1.5 py-0.5 text-xs rounded-md bg-slate-50 text-slate-500 font-medium">
                  +{university.courses.length - 3} more
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Pricing & Compare Toggle */}
        <div className="pt-3 border-t border-slate-100 space-y-2.5">
          {/* Sleek Single-Line Hostel & Average 4-Year Package Highlighted Badges (India only) */}
          {isIndia && (
            <div
              data-testid={`uni-card-total-pkg-${university.id}`}
              className="flex flex-wrap items-center gap-1 text-[10px] sm:text-[11px] leading-tight"
              title={feeSummary.singleLinePackagePillText}
            >
              <span className="text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded font-semibold">
                Hostel: {feeSummary.expectedHostelAnnualText}
              </span>
              <span className="text-slate-400 font-semibold">•</span>
              <span className="text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded font-semibold">
                Avg. 4-Yr Package (with Hostel): {feeSummary.fourYearTotalPackageLakhText}
              </span>
            </div>
          )}

          <div className="shrink-0 flex flex-wrap items-center gap-2 sm:justify-end justify-between">
            <div className="min-w-0 whitespace-nowrap mr-auto">
              <span className="text-[9px] sm:text-[10px] text-slate-500 uppercase tracking-wider block leading-tight font-bold">
                {isIndia ? 'EXPECTED ANNUAL FEE' : 'YEARLY TUITION (USD)'}
              </span>
              <div className="font-extrabold text-[#0B2545] text-sm sm:text-base font-display leading-snug mt-0.5 whitespace-nowrap">
                {isIndia ? feeSummary.expectedAnnualTuitionText : intlFeeDisplay}
              </div>
            </div>

            {/* Compare checkbox / button */}
            <button
              type="button"
              onClick={handleCompareClick}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition-all shrink-0 ${
                isCompared
                  ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
              }`}
              title={isCompared ? 'Remove from comparison' : 'Add to side-by-side comparison'}
            >
              {isCompared ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5 text-blue-600" />}
              <span>{isCompared ? 'Comparing' : 'Compare'}</span>
            </button>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setActiveAction('profile');
                setTimeout(() => setActiveAction(null), 220);
                React.startTransition(() => {
                  onViewDetails(university);
                });
              }}
              className="w-full py-2 px-3 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors flex items-center justify-center gap-1.5 text-center cursor-pointer active:scale-95"
            >
              {activeAction === 'profile' && <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600" />}
              <span>View Profile</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveAction('apply');
                setTimeout(() => setActiveAction(null), 220);
                React.startTransition(() => {
                  onApplyNow(university);
                });
              }}
              className="w-full py-2 px-3 rounded-xl text-xs font-bold text-white bg-[#F97316] hover:bg-[#EA580C] shadow-xs shadow-orange-500/20 transition-all flex items-center justify-center gap-1 text-center cursor-pointer active:scale-95"
            >
              {activeAction === 'apply' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
              ) : null}
              <span>Apply Now</span>
              {activeAction !== 'apply' && <ArrowRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const UniversityCard = React.memo(UniversityCardComponent);
