import React, { useState } from 'react';
import { 
  Building, 
  MapPin, 
  CheckCircle2, 
  ArrowRight, 
  Users,
  Pencil,
  Trash2,
  Loader2,
  Award
} from 'lucide-react';
import type { University } from '../types/index.ts';
import { useUniKhoj } from '../context/UniKhojContext.tsx';
import { UniversityLogo } from './UniversityLogo.tsx';
import { getExpectedNepaliFeeSummary, formatNirfBadgeText } from '../utils/matching.ts';
import {
  formatRankingBadge,
  formatYearlyFeeDisplayUSD,
  getCountryByCode,
  isIndiaCountry,
  parseNumericRankValue,
  resolveUniversityCountryCode
} from '../utils/countryCatalog.ts';
import { CountryFlag } from './CountryFlag.tsx';
import { trackStudentActivity } from '../utils/activityTracker.ts';
import { formatVerificationStamp } from '../utils/liveCrmAnalytics.ts';

interface UniversityNumberRowProps {
  index: number;
  university: University;
  onViewProfile: (uni: University) => void;
  onApply: (uni: University) => void;
  onEdit?: (uni: University) => void;
  onDelete?: (id: string) => void;
}

const UniversityNumberRowComponent: React.FC<UniversityNumberRowProps> = ({
  index,
  university,
  onViewProfile,
  onApply,
  onEdit,
  onDelete
}) => {
  const { isAdmin, deleteUniversity, toggleUniversityFeatured } = useUniKhoj();
  const [activeAction, setActiveAction] = useState<'profile' | 'apply' | null>(null);

  const isIndia = isIndiaCountry(university);
  const countryMeta = getCountryByCode(resolveUniversityCountryCode(university));
  const feeSummary = getExpectedNepaliFeeSummary(university);
  const nirfBadge = formatNirfBadgeText(university);
  const intlRankBadge = formatRankingBadge(university);
  const intlRankNum = parseNumericRankValue(university.rankingValue ?? university.nirfRanking);
  const intlFeeDisplay = formatYearlyFeeDisplayUSD(university);

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onDelete) {
      onDelete(university.id);
    } else {
      deleteUniversity(university.id);
    }
  };

  const triggerProfile = () => {
    trackStudentActivity({
      eventType: 'university_view',
      targetId: university.id,
      targetName: university.name,
      sourcePage: 'Explore Universities',
      metadata: { universityName: university.name, city: university.city }
    });
    setActiveAction('profile');
    setTimeout(() => setActiveAction(null), 220);
    React.startTransition(() => {
      onViewProfile(university);
    });
  };

  const triggerApply = () => {
    trackStudentActivity({
      eventType: 'cta_click',
      targetId: university.id,
      targetName: `Apply: ${university.name}`,
      sourcePage: 'Explore Universities',
      metadata: { universityName: university.name }
    });
    setActiveAction('apply');
    setTimeout(() => setActiveAction(null), 220);
    React.startTransition(() => {
      onApply(university);
    });
  };

  return (
    <div
      data-testid={`university-row-${university.id}`}
      onClick={triggerProfile}
      className={`glass-uni-card-surface w-full min-w-0 max-w-full overflow-hidden flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 p-3 sm:p-4 box-border rounded-xl ${
        university.isFeatured
          ? '!border-amber-400/85 ring-1 ring-amber-400/35 !bg-[rgba(255,252,240,0.82)]'
          : ''
      } group relative cursor-pointer active:scale-[0.985] transition-all duration-300 opacity-100 translate-y-0`}
    >
      {/* Left: Number + Logo + University Name & Details */}
      <div className="flex items-start sm:items-center gap-2.5 sm:gap-3 min-w-0 flex-1 overflow-hidden">
        {/* Number Badge */}
        <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-white/70 group-hover:bg-teal-50/90 text-slate-800 group-hover:text-[#0d9488] flex items-center justify-center font-mono font-bold text-xs shrink-0 border border-white/85 mt-0.5 sm:mt-0">
          #{index}
        </div>

        {/* 3-Tier University Logo */}
        <div className="mt-0.5 sm:mt-0 shrink-0">
          <UniversityLogo university={university} size="sm" />
        </div>

        {/* University Name & State (Full Name, No Character Squeezing) */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap mb-1">
            {university.isFeatured && (
              <span
                data-testid={`uni-row-featured-badge-${university.id}`}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-700 border border-amber-400/40 shadow-sm shrink-0"
              >
                ⭐ Featured University
              </span>
            )}
            {(university.verifiedStatus || university.verifiedAt) && (
              <span
                data-testid={`uni-row-verified-badge-${university.id}`}
                title={
                  university.verifiedAt || university.verifiedDate
                    ? `Verified ${formatVerificationStamp(university.verifiedAt || university.verifiedDate)}`
                    : 'Verified Institute'
                }
                className="inline-flex items-center text-[9px] sm:text-[10px] text-emerald-700 font-bold bg-emerald-50 border border-emerald-200/80 px-1.5 py-0.5 rounded shrink-0"
              >
                <CheckCircle2 className="w-3 h-3 mr-0.5" />
                Verified{university.verifiedAt ? ` · ${formatVerificationStamp(university.verifiedAt)}` : ''}
              </span>
            )}
            {university.officialLinkVerified && (
              <span
                data-testid={`uni-row-link-verified-${university.id}`}
                className="inline-flex items-center text-[9px] sm:text-[10px] text-blue-700 font-semibold bg-blue-50 border border-blue-200/80 px-1.5 py-0.5 rounded shrink-0"
              >
                Official Link ✓
              </span>
            )}
            <span
              data-testid={`uni-row-intake-badge-${university.id}`}
              className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] text-emerald-700 font-bold bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded shrink-0"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              {isIndia ? '2027-2028 Intake Open' : (university.intakeMonths || countryMeta.intakeText)}
            </span>
          </div>

          <h4 
            onClick={(e) => {
              e.stopPropagation();
              triggerProfile();
            }}
            className="w-full whitespace-normal break-words leading-snug text-sm sm:text-base font-bold text-slate-900 hover:text-blue-700 cursor-pointer"
          >
            {university.name}
          </h4>

          <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] text-slate-500 mt-0.5 flex-wrap">
            <span className="flex items-center gap-0.5">
              <MapPin className="w-3 h-3 text-slate-400" />
              {isIndia
                ? `${university.city}, ${university.state}`
                : `${university.city}, ${university.state}, ${countryMeta.name}`}
            </span>
            <span>•</span>
            {isIndia ? (
              <span className="text-slate-600 font-medium">NAAC {university.naacGrade || 'A+'}</span>
            ) : (
              <span className="inline-flex items-center gap-1 text-slate-600 font-medium">
                <CountryFlag country={countryMeta.code} size="xs" />
                <span>{countryMeta.name}</span>
              </span>
            )}
            {isIndia ? (
              nirfBadge.isTop200 ? (
                <span
                  data-testid={`uni-row-nirf-badge-${university.id}`}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white shadow-2xs border border-amber-300"
                >
                  <Award className="w-3 h-3 text-yellow-100 shrink-0" />
                  <span>{nirfBadge.label}</span>
                </span>
              ) : (
                <span
                  data-testid={`uni-row-nirf-badge-${university.id}`}
                  className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200"
                >
                  {nirfBadge.label}
                </span>
              )
            ) : intlRankBadge ? (
              intlRankNum <= 100 ? (
                <span
                  data-testid={`uni-row-ranking-badge-${university.id}`}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white shadow-2xs border border-amber-300"
                >
                  <Award className="w-3 h-3 text-yellow-100 shrink-0" />
                  <span>{intlRankBadge}</span>
                </span>
              ) : (
                <span
                  data-testid={`uni-row-ranking-badge-${university.id}`}
                  className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200"
                >
                  {intlRankBadge}
                </span>
              )
            ) : null}
            {isIndia && university.nepalSupport?.nepaliStudentCount ? (
              <>
                <span className="hidden sm:inline">•</span>
                <span className="text-indigo-600 font-medium items-center gap-0.5 hidden sm:flex">
                  <Users className="w-3 h-3" />
                  {university.nepalSupport.nepaliStudentCount}+ Nepali Seniors
                </span>
              </>
            ) : null}
          </div>

          {/* Sleek Single-Line Highlighted Badges */}
          <div className="mt-1">
            {isIndia ? (
              <span
                data-testid={`uni-row-total-pkg-${university.id}`}
                className="inline-flex flex-wrap items-center gap-1 text-[10px] sm:text-[11px] leading-tight"
              >
                <span className="text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded font-semibold">
                  Hostel: {feeSummary.expectedHostelAnnualText}
                </span>
                <span className="text-slate-400 font-semibold">•</span>
                <span className="text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded font-semibold">
                  4-Yr Pkg: {feeSummary.fourYearTotalPackageLakhText}
                </span>
              </span>
            ) : (
              <span
                data-testid={`uni-row-intl-meta-${university.id}`}
                className="inline-flex flex-wrap items-center gap-1 text-[10px] sm:text-[11px] leading-tight"
              >
                <span className="text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded font-semibold">
                  {university.type}
                </span>
                {university.courses?.length > 0 && (
                  <>
                    <span className="hidden sm:inline text-slate-400 font-semibold">•</span>
                    <span className="text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded font-semibold">
                      {university.courses.slice(0, 2).map((c) => c.name).join(', ')}
                    </span>
                  </>
                )}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Right: Expected Annual Fee & Action Buttons */}
      <div
        data-testid={`uni-row-actions-${university.id}`}
        className="shrink-0 flex flex-wrap items-center gap-2 sm:justify-end justify-between pt-1.5 sm:pt-0 border-t sm:border-t-0 border-slate-100"
      >
        {/* Expected Annual Fee (Clean Single Average Value) */}
        <div className="text-left sm:text-right whitespace-nowrap">
          <span className="text-[9px] text-slate-500 uppercase font-bold tracking-wider block leading-none">
            {isIndia ? 'EXPECTED ANNUAL FEE' : 'YEARLY TUITION (USD)'}
          </span>
          <span
            data-testid={`uni-row-fee-${university.id}`}
            className="text-xs sm:text-sm font-extrabold text-[#0B2545] block mt-0.5 whitespace-nowrap"
          >
            {isIndia ? feeSummary.expectedAnnualTuitionText : intlFeeDisplay}
          </span>
        </div>

        {/* Action Buttons: View Profile & Apply + Admin Edit / Delete */}
        <div className="flex items-center gap-1.5 shrink-0">
          {isAdmin && (
            <div className="flex items-center gap-1 mr-1">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleUniversityFeatured(university.id);
                }}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                  university.isFeatured
                    ? 'bg-amber-500/20 text-amber-800 border-amber-400'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-amber-50 hover:text-amber-700'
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
                  className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold transition-all cursor-pointer"
                  title="Edit University"
                >
                  <Pencil className="w-3 h-3" />
                </button>
              )}
              <button
                type="button"
                onClick={handleDelete}
                className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition-all cursor-pointer"
                title="Delete University"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          )}

          <button
            type="button"
            data-testid={`uni-profile-btn-${university.id}`}
            onClick={(e) => {
              e.stopPropagation();
              triggerProfile();
            }}
            className="py-1 px-2.5 sm:px-3 rounded-lg border border-slate-200 hover:border-[#0d9488] hover:bg-teal-50/60 text-slate-700 hover:text-[#0d9488] text-[11px] sm:text-xs font-semibold transition-all cursor-pointer active:scale-95 flex items-center gap-1"
          >
            {activeAction === 'profile' && <Loader2 className="w-3 h-3 animate-spin text-[#0d9488]" />}
            <span>Profile</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              triggerApply();
            }}
            className="py-1 px-2.5 sm:px-3 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-white text-[11px] sm:text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-95 flex items-center gap-1"
          >
            {activeAction === 'apply' ? (
              <Loader2 className="w-3 h-3 animate-spin text-white" />
            ) : null}
            <span>Apply</span>
            {activeAction !== 'apply' && <ArrowRight className="w-3 h-3" />}
          </button>
        </div>
      </div>
    </div>
  );
};

export const UniversityNumberRow = React.memo(UniversityNumberRowComponent);
