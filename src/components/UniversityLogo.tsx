import React, { useState } from 'react';
import type { University } from '../types/index.ts';
import { resolveUniversityLogoMeta } from '../utils/matching.ts';
import { optimizeImageUrl } from '../utils/performanceOptimization.ts';

interface UniversityLogoProps {
  university: Partial<Pick<University, 'id' | 'name' | 'shortName' | 'logoUrl' | 'logo_url' | 'officialWebsite'>>;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

/**
 * Unified University Logo Component:
 * - Strict 48x48px (`w-12 h-12 rounded-xl bg-white border border-slate-200 shadow-xs p-1.5 flex items-center justify-center shrink-0`) container across all directory cards and views.
 * - Uses official high-resolution university logos (with automatic rejection of tiny 16x16 / 32x32 favicons).
 * - Uniform Shield/Crest SVG Fallback: Renders a clean, modern academic shield/crest SVG emblem with the university's official brand color and its 2–4 letter acronym centered inside (zero `ESTD` text).
 */
const UniversityLogoComponent: React.FC<UniversityLogoProps> = ({
  university,
  className = ''
}) => {
  const [tier1Failed, setTier1Failed] = useState(false);

  const meta = resolveUniversityLogoMeta(university);

  const showTier1 = Boolean(meta.tier1Url && !tier1Failed);

  const containerClasses = `w-12 h-12 rounded-xl bg-white border border-slate-200 shadow-xs p-1.5 flex items-center justify-center shrink-0 overflow-hidden select-none ${className}`.trim();

  if (showTier1 && meta.tier1Url) {
    return (
      <div
        data-testid="university-logo-tier1"
        className={containerClasses}
        title={university.name}
      >
        <img
          src={optimizeImageUrl(meta.tier1Url, { width: 128, quality: 85, format: 'webp' })}
          alt={university.shortName || university.name || 'University logo'}
          className="w-full h-full object-contain"
          loading="lazy"
          decoding="async"
          onLoad={(e) => {
            if (e.currentTarget.naturalWidth > 0 && e.currentTarget.naturalWidth < 48) {
              setTier1Failed(true);
            }
          }}
          onError={() => setTier1Failed(true)}
        />
      </div>
    );
  }

  const brandHex = (meta.palette as { brandHex?: string }).brandHex || '#1e3a8a';
  const accentHex = (meta.palette as { accentHex?: string }).accentHex || '#f59e0b';
  const fontSize = meta.initials.length >= 4 ? '10.5' : meta.initials.length === 3 ? '12.5' : '14.5';

  // Uniform Academic Shield/Crest SVG Emblem with 2–4 Letter Acronym (Zero ESTD text)
  return (
    <div
      data-testid="university-logo-tier3"
      className={containerClasses}
      title={university.name}
    >
      <svg
        viewBox="0 0 48 48"
        className="w-full h-full"
        role="img"
        aria-label={`${meta.initials} Academic Crest`}
      >
        <path
          d="M24 3L7 9.5V22.5C7 33.4 14.3 42.6 24 45.5C33.7 42.6 41 33.4 41 22.5V9.5L24 3Z"
          fill={brandHex}
          stroke={accentHex}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M24 6.5L10.5 11.7V22.2C10.5 31.1 16.3 38.7 24 41.3C31.7 38.7 37.5 31.1 37.5 22.2V11.7L24 6.5Z"
          fill="none"
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="1"
        />
        <text
          x="24"
          y="25.5"
          textAnchor="middle"
          dominantBaseline="middle"
          fill="#ffffff"
          fontSize={fontSize}
          fontWeight="800"
          fontFamily="system-ui, -apple-system, sans-serif"
          letterSpacing="0.4"
        >
          {meta.initials}
        </text>
      </svg>
    </div>
  );
};

export const UniversityLogo = React.memo(UniversityLogoComponent);
