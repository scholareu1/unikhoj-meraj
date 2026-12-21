import React from 'react';
import { CountryFlag, type CountryIsoCode } from './CountryFlag.tsx';
import type { GlobalStudyDestination } from '../utils/universityDirectoryFilters.ts';
import { formatCountryCountLabel, type SupportedCountryCode } from '../utils/countryCatalog.ts';

interface UpcomingDestinationsGridProps {
  destinations: GlobalStudyDestination[];
  totalCount: number;
  searchTerm: string;
  onClearSearch: () => void;
  countryCounts?: Partial<Record<SupportedCountryCode, number>>;
  selectedCountryCode?: string;
  onSelectCountry?: (code: CountryIsoCode) => void;
}

export const UpcomingDestinationsGrid: React.FC<UpcomingDestinationsGridProps> = ({
  destinations,
  totalCount,
  searchTerm,
  onClearSearch,
  countryCounts,
  selectedCountryCode,
  onSelectCountry,
}) => {
  return (
    <section
      data-testid="upcoming-countries-section"
      aria-label="Global Study Destinations"
      className="w-full min-w-0 max-w-full"
    >
      {destinations.length === 0 ? (
        <div
          data-testid="upcoming-countries-empty"
          className="glass-directory-plate rounded-xl px-3.5 py-3 flex items-center justify-between gap-2 text-xs relative"
        >
          <div className="glass-directory-sheen" aria-hidden="true" />
          <span className="relative z-10 text-slate-600">
            No study destinations match &ldquo;{searchTerm.trim()}&rdquo;.
          </span>
          <button
            type="button"
            onClick={onClearSearch}
            className="relative z-10 px-2.5 py-1 rounded-full bg-[#0B2545] hover:bg-[#163861] text-white text-[11px] font-semibold transition-colors cursor-pointer shrink-0"
          >
            Show all {totalCount}
          </button>
        </div>
      ) : (
        <div
          data-testid="upcoming-countries-grid"
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 w-full min-w-0 max-w-full"
        >
          {destinations.map((country) => {
            const count = countryCounts?.[country.code as SupportedCountryCode] ?? 0;
            const isSelected = selectedCountryCode === country.code;
            const countLabel = formatCountryCountLabel(
              country.code as SupportedCountryCode,
              count
            );

            return (
              <button
                type="button"
                key={country.id}
                data-testid={`upcoming-country-card-${country.id}`}
                data-active-country="true"
                onClick={() => onSelectCountry?.(country.code)}
                className={`glass-uni-card-surface rounded-xl p-2.5 flex items-center justify-between gap-2 min-w-0 text-left transition-all cursor-pointer ${
                  isSelected
                    ? 'ring-2 ring-blue-600 bg-blue-50/70'
                    : 'hover:ring-1 hover:ring-blue-400/60 hover:-translate-y-0.5'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-6 h-6 rounded-md bg-white/90 border border-white flex items-center justify-center shrink-0 shadow-2xs"
                    aria-hidden="true"
                  >
                    <CountryFlag country={country.code} size="xs" />
                  </span>
                  <div className="min-w-0">
                    <span className="text-xs sm:text-sm font-semibold text-[#0B2545] truncate leading-tight block">
                      {country.name}
                    </span>
                    <span className="text-[10px] text-slate-500 font-medium truncate block leading-tight mt-0.5">
                      {countLabel}
                    </span>
                  </div>
                </div>

                <span className="shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/12 text-emerald-700 border border-emerald-400/30 leading-none">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Open
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
};
