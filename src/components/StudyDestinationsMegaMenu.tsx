import React from 'react';
import { CheckCircle2, Globe2, Sparkles, ArrowRight } from 'lucide-react';
import { CountryFlag, type CountryIsoCode } from './CountryFlag.tsx';
import {
  GLOBAL_STUDY_DESTINATIONS,
  type GlobalStudyDestination,
} from '../utils/universityDirectoryFilters.ts';
import type { SupportedCountryCode } from '../utils/countryCatalog.ts';

export { GLOBAL_STUDY_DESTINATIONS, type GlobalStudyDestination };

interface StudyDestinationsMegaMenuProps {
  isOpen: boolean;
  onSelectIndia: () => void;
  onSelectCountry?: (code: CountryIsoCode) => void;
  onSelectUpcoming?: () => void;
  countryCounts?: Partial<Record<SupportedCountryCode, number>>;
  onClose: () => void;
  align?: 'left' | 'center';
  testIdPrefix?: string;
}

export const StudyDestinationsMegaMenu: React.FC<StudyDestinationsMegaMenuProps> = ({
  isOpen,
  onSelectIndia,
  onSelectCountry,
  onSelectUpcoming,
  countryCounts,
  onClose,
  align = 'left',
  testIdPrefix = 'mega-menu'
}) => {
  return (
    <div
      data-testid={`${testIdPrefix}-dropdown`}
      aria-hidden={!isOpen}
      onClick={(e) => e.stopPropagation()}
      className={`absolute top-full mt-1.5 z-50 w-[calc(100vw-1.25rem)] sm:w-[90vw] max-w-[680px] max-h-[70vh] overflow-y-auto bg-white rounded-xl shadow-xl border border-slate-200/90 p-2.5 sm:p-3 transition-all duration-200 ease-out origin-top ${
        align === 'center' ? 'left-1/2 -translate-x-1/2' : 'left-0'
      } ${
        isOpen
          ? 'opacity-100 translate-y-0 pointer-events-auto visible'
          : 'opacity-0 translate-y-1 pointer-events-none invisible'
      }`}
    >
      <div className="flex flex-col gap-2.5">
        {/* Section 1: Ultra-Compact "Available Now" (India • Active) Banner */}
        <div className="rounded-lg bg-gradient-to-r from-emerald-50/70 via-white to-blue-50/50 border border-emerald-200/90 p-2 text-xs shadow-2xs">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-[9px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1">
              <Sparkles className="w-2.5 h-2.5 text-orange-500" />
              <span>Available Now</span>
            </span>
            <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded-full text-[9px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Active
            </span>
          </div>

          <button
            type="button"
            data-testid={`${testIdPrefix}-india-card`}
            onClick={() => {
              onSelectIndia();
              onClose();
            }}
            className="w-full text-left p-2 rounded-lg bg-white hover:bg-slate-50/90 border border-emerald-200/80 hover:border-emerald-400 transition-all duration-150 cursor-pointer group"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-6 h-6 rounded-full bg-emerald-50 border border-emerald-200/80 flex items-center justify-center shrink-0"
                  aria-hidden="true"
                >
                  <CountryFlag country="IN" size="xs" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-extrabold text-slate-900 group-hover:text-[#0B2545]">
                      India
                    </span>
                    <span className="inline-flex items-center gap-0.5 px-1 py-0.2 rounded text-[8px] font-bold bg-emerald-100/90 text-emerald-800">
                      <CheckCircle2 className="w-2 h-2 text-emerald-600" />
                      Active
                    </span>
                    <span className="text-[9px] font-semibold text-emerald-700">
                      • 2027-2028 Intake Open
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-600 truncate mt-0.5">
                    Explore 790+ top Indian universities, fees &amp; SAARC waivers
                  </p>
                </div>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all shrink-0" />
            </div>

            <div className="mt-1.5 pt-1 border-t border-slate-100 flex items-center justify-between gap-1.5 text-[9px] font-semibold text-slate-600 whitespace-nowrap overflow-x-auto no-scrollbar">
              <span className="font-extrabold text-[#0B2545] group-hover:text-blue-700">790+ Campuses</span>
              <span className="text-slate-300">•</span>
              <span>Direct Nepali Student Desk</span>
              <span className="text-slate-300">•</span>
              <span className="font-bold text-emerald-700">Zero Consultancy Fee</span>
            </div>
          </button>
        </div>

        {/* Section 2: Global Study Destinations (Dynamic Ultra-Compact Grid) */}
        <div className="flex flex-col">
          <div className="flex items-center justify-between gap-1.5 mb-1.5 px-0.5">
            <div className="flex items-center gap-1">
              <Globe2 className="w-3 h-3 text-blue-600 shrink-0" />
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600">
                Global Study Destinations
              </span>
            </div>
            {onSelectUpcoming ? (
              <button
                type="button"
                data-testid={`${testIdPrefix}-upcoming-trigger`}
                onClick={() => {
                  onSelectUpcoming();
                  onClose();
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-300 hover:bg-emerald-100 cursor-pointer transition-colors"
              >
                <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600 shrink-0" />
                <span>{GLOBAL_STUDY_DESTINATIONS.length} Countries Active</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-300">
                <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600 shrink-0" />
                <span>{GLOBAL_STUDY_DESTINATIONS.length} Countries Active</span>
              </span>
            )}
          </div>

          <div
            data-testid={`${testIdPrefix}-global-grid`}
            className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5"
          >
            {GLOBAL_STUDY_DESTINATIONS.map((country) => {
              const count = countryCounts?.[country.code as SupportedCountryCode];
              return (
                <button
                  type="button"
                  key={country.id}
                  data-testid={`${testIdPrefix}-country-${country.id}`}
                  onClick={() => {
                    if (onSelectCountry) {
                      onSelectCountry(country.code);
                    } else if (onSelectUpcoming) {
                      onSelectUpcoming();
                    }
                    onClose();
                  }}
                  className="p-1.5 text-left rounded-lg border border-slate-200/80 bg-white hover:bg-blue-50/40 hover:border-blue-300 transition-all duration-150 flex flex-col justify-between gap-1 select-none cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-1 min-w-0 w-full">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-5 h-5 rounded bg-white border border-slate-200/80 flex items-center justify-center shrink-0"
                        aria-hidden="true"
                      >
                        <CountryFlag country={country.code} size="xs" />
                      </span>
                      <span className="text-[11px] font-bold text-slate-800 truncate leading-tight">
                        {country.name}
                      </span>
                    </div>
                    <span className="shrink-0 px-1 py-0.2 rounded text-[7px] font-extrabold uppercase tracking-wider bg-emerald-100 text-emerald-700">
                      {count ? `${count}+` : 'LIVE'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-1 pl-0.5 w-full">
                    <span className="text-[9px] text-slate-500 font-medium truncate leading-none">
                      {country.intakeText}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

