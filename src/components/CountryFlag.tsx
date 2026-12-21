import React from 'react';

export type CountryIsoCode =
  | 'IN'
  | 'AU'
  | 'GB'
  | 'US'
  | 'CA'
  | 'DE'
  | 'KR'
  | 'JP'
  | 'FR'
  | 'NZ'
  | 'IE'
  | 'CN'
  | 'AE'
  | 'NL'
  | 'IT'
  | 'SG'
  | 'FI'
  | 'DK'
  | 'SE'
  | 'CH'
  | 'MY'
  | 'PL'
  | 'MT'
  | 'CY'
  | 'ES'
  | 'HU'
  | 'NO'
  | 'NP'
  | 'GLOBAL';

export function resolveCountryIsoCode(countryOrCode?: string): CountryIsoCode {
  const raw = (countryOrCode || '').trim().toLowerCase();
  if (!raw || raw === 'all' || raw === 'global' || raw === '🌍') return 'GLOBAL';
  if (raw === 'in' || raw === 'india' || raw.includes('🇮🇳')) return 'IN';
  if (raw === 'au' || raw === 'australia' || raw.includes('🇦🇺')) return 'AU';
  if (raw === 'gb' || raw === 'uk' || raw === 'united kingdom' || raw.includes('🇬🇧')) return 'GB';
  if (raw === 'us' || raw === 'usa' || raw === 'united states' || raw.includes('🇺🇸')) return 'US';
  if (raw === 'ca' || raw === 'canada' || raw.includes('🇨🇦')) return 'CA';
  if (raw === 'de' || raw === 'germany' || raw.includes('🇩🇪')) return 'DE';
  if (raw === 'kr' || raw === 'south korea' || raw === 'south-korea' || raw === 'korea' || raw.includes('🇰🇷')) return 'KR';
  if (raw === 'jp' || raw === 'japan' || raw.includes('🇯🇵')) return 'JP';
  if (raw === 'fr' || raw === 'france' || raw.includes('🇫🇷')) return 'FR';
  if (raw === 'nz' || raw === 'new zealand' || raw === 'new-zealand' || raw.includes('🇳🇿')) return 'NZ';
  if (raw === 'ie' || raw === 'ireland' || raw.includes('🇮🇪')) return 'IE';
  if (raw === 'cn' || raw === 'china' || raw.includes('🇨🇳')) return 'CN';
  if (raw === 'ae' || raw === 'uae' || raw === 'united arab emirates' || raw.includes('🇦🇪')) return 'AE';
  if (raw === 'nl' || raw === 'netherlands' || raw.includes('🇳🇱')) return 'NL';
  if (raw === 'it' || raw === 'italy' || raw.includes('🇮🇹')) return 'IT';
  if (raw === 'sg' || raw === 'singapore' || raw.includes('🇸🇬')) return 'SG';
  if (raw === 'fi' || raw === 'finland' || raw.includes('🇫🇮')) return 'FI';
  if (raw === 'dk' || raw === 'dnk' || raw === 'denmark' || raw.includes('🇩🇰')) return 'DK';
  if (raw === 'se' || raw === 'swe' || raw === 'sweden' || raw.includes('🇸🇪')) return 'SE';
  if (raw === 'ch' || raw === 'che' || raw === 'switzerland' || raw === 'swiss' || raw.includes('🇨🇭')) return 'CH';
  if (raw === 'my' || raw === 'mys' || raw === 'malaysia' || raw.includes('🇲🇾')) return 'MY';
  if (raw === 'pl' || raw === 'pol' || raw === 'poland' || raw.includes('🇵🇱')) return 'PL';
  if (raw === 'mt' || raw === 'mlt' || raw === 'malta' || raw.includes('🇲🇹')) return 'MT';
  if (raw === 'cy' || raw === 'cyp' || raw === 'cyprus' || raw.includes('🇨🇾')) return 'CY';
  if (raw === 'es' || raw === 'esp' || raw === 'spain' || raw.includes('🇪🇸')) return 'ES';
  if (raw === 'hu' || raw === 'hun' || raw === 'hungary' || raw.includes('🇭🇺')) return 'HU';
  if (raw === 'no' || raw === 'nor' || raw === 'norway' || raw.includes('🇳🇴')) return 'NO';
  if (raw === 'np' || raw === 'nepal' || raw.includes('🇳🇵')) return 'NP';
  return 'GLOBAL';
}

interface CountryFlagProps {
  country: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  rounded?: 'sm' | 'full';
  className?: string;
}

export const CountryFlag: React.FC<CountryFlagProps> = ({
  country,
  size = 'sm',
  rounded = 'sm',
  className = ''
}) => {
  const code = resolveCountryIsoCode(country);

  const sizeClasses =
    size === 'xs'
      ? 'w-3.5 h-2.5'
      : size === 'sm'
      ? 'w-4 h-3'
      : size === 'md'
      ? 'w-5 h-3.5'
      : 'w-6 h-4';

  const roundClasses = rounded === 'full' ? 'rounded-full' : 'rounded-[3px]';

  const renderSvg = () => {
    switch (code) {
      case 'IN':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="24" height="5.33" y="0" fill="#FF9933" />
            <rect width="24" height="5.34" y="5.33" fill="#FFFFFF" />
            <rect width="24" height="5.33" y="10.67" fill="#138808" />
            <circle cx="12" cy="8" r="2.1" fill="none" stroke="#000080" strokeWidth="0.65" />
            <circle cx="12" cy="8" r="0.55" fill="#000080" />
          </svg>
        );
      case 'US':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="24" height="16" fill="#B22234" />
            <rect width="24" height="1.23" y="1.23" fill="#FFFFFF" />
            <rect width="24" height="1.23" y="3.69" fill="#FFFFFF" />
            <rect width="24" height="1.23" y="6.15" fill="#FFFFFF" />
            <rect width="24" height="1.23" y="8.61" fill="#FFFFFF" />
            <rect width="24" height="1.23" y="11.07" fill="#FFFFFF" />
            <rect width="24" height="1.23" y="13.53" fill="#FFFFFF" />
            <rect width="10.5" height="8.61" fill="#3C3B6E" />
            <circle cx="2.2" cy="2" r="0.55" fill="#FFFFFF" />
            <circle cx="5.2" cy="2" r="0.55" fill="#FFFFFF" />
            <circle cx="8.2" cy="2" r="0.55" fill="#FFFFFF" />
            <circle cx="3.7" cy="4.2" r="0.55" fill="#FFFFFF" />
            <circle cx="6.7" cy="4.2" r="0.55" fill="#FFFFFF" />
            <circle cx="2.2" cy="6.4" r="0.55" fill="#FFFFFF" />
            <circle cx="5.2" cy="6.4" r="0.55" fill="#FFFFFF" />
            <circle cx="8.2" cy="6.4" r="0.55" fill="#FFFFFF" />
          </svg>
        );
      case 'GB':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="24" height="16" fill="#012169" />
            <path d="M0,0 L24,16 M24,0 L0,16" stroke="#FFFFFF" strokeWidth="3.2" />
            <path d="M0,0 L24,16 M24,0 L0,16" stroke="#C8102E" strokeWidth="1.4" />
            <path d="M12,0 V16 M0,8 H24" stroke="#FFFFFF" strokeWidth="4.8" />
            <path d="M12,0 V16 M0,8 H24" stroke="#C8102E" strokeWidth="2.6" />
          </svg>
        );
      case 'AU':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="24" height="16" fill="#00008B" />
            <path d="M0,0 L11,7.5 M11,0 L0,7.5" stroke="#FFFFFF" strokeWidth="1.8" />
            <path d="M5.5,0 V7.5 M0,3.75 H11" stroke="#FFFFFF" strokeWidth="2.6" />
            <path d="M5.5,0 V7.5 M0,3.75 H11" stroke="#CC0000" strokeWidth="1.4" />
            <circle cx="5.5" cy="12" r="1.4" fill="#FFFFFF" />
            <circle cx="18" cy="4" r="0.8" fill="#FFFFFF" />
            <circle cx="15.5" cy="7.5" r="0.8" fill="#FFFFFF" />
            <circle cx="20" cy="8" r="0.8" fill="#FFFFFF" />
            <circle cx="18" cy="12.5" r="0.9" fill="#FFFFFF" />
          </svg>
        );
      case 'CA':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="6" height="16" x="0" fill="#FF0000" />
            <rect width="12" height="16" x="6" fill="#FFFFFF" />
            <rect width="6" height="16" x="18" fill="#FF0000" />
            <path d="M12,3.2 L13.2,6.2 L15.8,5.8 L14.2,8.5 L15.5,10 L12.5,10 L12.5,13 L11.5,13 L11.5,10 L8.5,10 L9.8,8.5 L8.2,5.8 L10.8,6.2 Z" fill="#FF0000" />
          </svg>
        );
      case 'DE':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="24" height="5.33" y="0" fill="#000000" />
            <rect width="24" height="5.34" y="5.33" fill="#DD0000" />
            <rect width="24" height="5.33" y="10.67" fill="#FFCE00" />
          </svg>
        );
      case 'KR':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="24" height="16" fill="#FFFFFF" />
            <circle cx="12" cy="8" r="3.6" fill="#CD2E3A" />
            <path d="M8.4,8 A3.6,3.6 0 0,0 15.6,8 A1.8,1.8 0 0,0 12,8 A1.8,1.8 0 0,1 8.4,8 Z" fill="#0047A0" />
            <rect x="4.5" y="3" width="2.5" height="0.9" transform="rotate(-35 4.5 3)" fill="#000000" />
            <rect x="17" y="3" width="2.5" height="0.9" transform="rotate(35 17 3)" fill="#000000" />
            <rect x="4.5" y="12" width="2.5" height="0.9" transform="rotate(35 4.5 12)" fill="#000000" />
            <rect x="17" y="12" width="2.5" height="0.9" transform="rotate(-35 17 12)" fill="#000000" />
          </svg>
        );
      case 'JP':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="24" height="16" fill="#FFFFFF" />
            <circle cx="12" cy="8" r="4.2" fill="#BC002D" />
          </svg>
        );
      case 'FR':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="8" height="16" x="0" fill="#002395" />
            <rect width="8" height="16" x="8" fill="#FFFFFF" />
            <rect width="8" height="16" x="16" fill="#ED2939" />
          </svg>
        );
      case 'NZ':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="24" height="16" fill="#00247D" />
            <path d="M0,0 L11,7.5 M11,0 L0,7.5" stroke="#FFFFFF" strokeWidth="1.8" />
            <path d="M5.5,0 V7.5 M0,3.75 H11" stroke="#FFFFFF" strokeWidth="2.6" />
            <path d="M5.5,0 V7.5 M0,3.75 H11" stroke="#CC142B" strokeWidth="1.4" />
            <circle cx="18" cy="4" r="0.9" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.35" />
            <circle cx="15.5" cy="8" r="0.9" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.35" />
            <circle cx="20.2" cy="8" r="0.9" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.35" />
            <circle cx="18" cy="12.5" r="0.9" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.35" />
          </svg>
        );
      case 'IE':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="8" height="16" x="0" fill="#169B62" />
            <rect width="8" height="16" x="8" fill="#FFFFFF" />
            <rect width="8" height="16" x="16" fill="#FF883E" />
          </svg>
        );
      case 'CN':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="24" height="16" fill="#EE1C25" />
            <circle cx="5" cy="5" r="2.1" fill="#FFFF00" />
            <circle cx="9.2" cy="2.5" r="0.65" fill="#FFFF00" />
            <circle cx="10.5" cy="4.2" r="0.65" fill="#FFFF00" />
            <circle cx="10.5" cy="6.4" r="0.65" fill="#FFFF00" />
            <circle cx="9.2" cy="8.1" r="0.65" fill="#FFFF00" />
          </svg>
        );
      case 'AE':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="24" height="5.33" y="0" fill="#00732F" />
            <rect width="24" height="5.34" y="5.33" fill="#FFFFFF" />
            <rect width="24" height="5.33" y="10.67" fill="#000000" />
            <rect width="6.5" height="16" x="0" fill="#FF0000" />
          </svg>
        );
      case 'NL':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="24" height="5.33" y="0" fill="#AE1C28" />
            <rect width="24" height="5.34" y="5.33" fill="#FFFFFF" />
            <rect width="24" height="5.33" y="10.67" fill="#21468B" />
          </svg>
        );
      case 'IT':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="8" height="16" x="0" fill="#009246" />
            <rect width="8" height="16" x="8" fill="#FFFFFF" />
            <rect width="8" height="16" x="16" fill="#CE2B37" />
          </svg>
        );
      case 'SG':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="24" height="8" y="0" fill="#EF3340" />
            <rect width="24" height="8" y="8" fill="#FFFFFF" />
            <circle cx="5.8" cy="4" r="2.3" fill="#FFFFFF" />
            <circle cx="6.6" cy="4" r="1.9" fill="#EF3340" />
            <circle cx="7.8" cy="4" r="0.6" fill="#FFFFFF" />
          </svg>
        );
      case 'FI':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="24" height="16" fill="#FFFFFF" />
            <rect width="24" height="4" y="6" fill="#003580" />
            <rect width="4" height="16" x="6.5" fill="#003580" />
          </svg>
        );
      case 'DK':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="24" height="16" fill="#C60C30" />
            <rect width="24" height="3" y="6.5" fill="#FFFFFF" />
            <rect width="3" height="16" x="7" fill="#FFFFFF" />
          </svg>
        );
      case 'SE':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="24" height="16" fill="#006AA7" />
            <rect width="24" height="3.2" y="6.4" fill="#FECC00" />
            <rect width="3.2" height="16" x="6.8" fill="#FECC00" />
          </svg>
        );
      case 'CH':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="24" height="16" fill="#D52B1E" />
            <rect x="10.2" y="3" width="3.6" height="10" fill="#FFFFFF" />
            <rect x="7" y="6.2" width="10" height="3.6" fill="#FFFFFF" />
          </svg>
        );
      case 'MY':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="24" height="16" fill="#FFFFFF" />
            <rect width="24" height="1.15" y="0" fill="#CC0001" />
            <rect width="24" height="1.15" y="2.3" fill="#CC0001" />
            <rect width="24" height="1.15" y="4.6" fill="#CC0001" />
            <rect width="24" height="1.15" y="6.9" fill="#CC0001" />
            <rect width="24" height="1.15" y="9.2" fill="#CC0001" />
            <rect width="24" height="1.15" y="11.5" fill="#CC0001" />
            <rect width="24" height="1.15" y="13.8" fill="#CC0001" />
            <rect width="11.5" height="8.05" fill="#010066" />
            <circle cx="4.8" cy="4.05" r="2.4" fill="#FFCC00" />
            <circle cx="5.55" cy="4.05" r="1.95" fill="#010066" />
            <circle cx="8.2" cy="4.05" r="1.25" fill="#FFCC00" />
          </svg>
        );
      case 'PL':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="24" height="8" y="0" fill="#FFFFFF" />
            <rect width="24" height="8" y="8" fill="#DC143C" />
          </svg>
        );
      case 'MT':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="12" height="16" x="0" fill="#FFFFFF" />
            <rect width="12" height="16" x="12" fill="#CF142B" />
            <path d="M3.6,2.2 H4.8 V3.4 H6 V4.6 H4.8 V5.8 H3.6 V4.6 H2.4 V3.4 H3.6 Z" fill="#CBD5E1" stroke="#CF142B" strokeWidth="0.35" />
          </svg>
        );
      case 'CY':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="24" height="16" fill="#FFFFFF" />
            <path d="M6.5,9.8 L8.5,8.2 L11.5,7.4 L14.5,6.6 L17.6,5 L16.2,7.2 L14.8,8.7 L12.2,9.8 L9.2,10.2 Z" fill="#D57800" />
            <path d="M8.4,12 C10,12.8 11.4,12.8 12,11.6 M15.6,12 C14,12.8 12.6,12.8 12,11.6" fill="none" stroke="#4E5B31" strokeWidth="0.95" strokeLinecap="round" />
          </svg>
        );
      case 'ES':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="24" height="4" y="0" fill="#AA151B" />
            <rect width="24" height="8" y="4" fill="#F1BF00" />
            <rect width="24" height="4" y="12" fill="#AA151B" />
            <rect x="5.6" y="6.1" width="2.8" height="3.8" rx="0.8" fill="#AA151B" stroke="#854D0E" strokeWidth="0.4" />
            <circle cx="7" cy="7.5" r="0.65" fill="#F1BF00" />
          </svg>
        );
      case 'HU':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="24" height="5.33" y="0" fill="#CE2939" />
            <rect width="24" height="5.34" y="5.33" fill="#FFFFFF" />
            <rect width="24" height="5.33" y="10.67" fill="#477050" />
          </svg>
        );
      case 'NO':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="24" height="16" fill="#BA0C2F" />
            <rect width="24" height="4.4" y="5.8" fill="#FFFFFF" />
            <rect width="4.4" height="16" x="6" fill="#FFFFFF" />
            <rect width="24" height="2.2" y="6.9" fill="#00205B" />
            <rect width="2.2" height="16" x="7.1" fill="#00205B" />
          </svg>
        );
      case 'NP':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="24" height="16" fill="#F8FAFC" />
            <polygon points="5,1 18,7.5 9,7.5 19,15 5,15" fill="#DC143C" stroke="#003893" strokeWidth="1.2" />
            <circle cx="8.5" cy="5.2" r="1.1" fill="#FFFFFF" />
            <circle cx="8.5" cy="11.8" r="1.3" fill="#FFFFFF" />
          </svg>
        );
      default:
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="24" height="16" fill="#1E3A8A" />
            <circle cx="12" cy="8" r="5" fill="none" stroke="#93C5FD" strokeWidth="1.2" />
            <ellipse cx="12" cy="8" rx="2.4" ry="5" fill="none" stroke="#93C5FD" strokeWidth="1" />
            <line x1="7" y1="8" x2="17" y2="8" stroke="#93C5FD" strokeWidth="1" />
          </svg>
        );
    }
  };

  return (
    <span
      data-testid={`country-flag-${code.toLowerCase()}`}
      title={country}
      className={`inline-flex items-center justify-center overflow-hidden border border-slate-200/80 shadow-2xs shrink-0 align-middle ${sizeClasses} ${roundClasses} ${className}`}
    >
      {renderSvg()}
    </span>
  );
};
