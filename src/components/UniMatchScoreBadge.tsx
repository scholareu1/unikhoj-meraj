import React from 'react';

interface UniMatchScoreBadgeProps {
  score: number;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Dynamic "UNIMATCH" Score Badge
 * Matches the reference image: Solid royal blue rounded square with vibrant orange percentage
 * on top and bold uppercase "UNIMATCH" text below.
 */
export const UniMatchScoreBadge: React.FC<UniMatchScoreBadgeProps> = ({
  score,
  className = '',
  size = 'md'
}) => {
  // Dimension and typography presets
  const dimensions = {
    sm: 'w-12 h-12 rounded-xl py-1 px-1',
    md: 'w-14 h-14 sm:w-16 sm:h-16 rounded-2xl py-1.5 px-1.5',
    lg: 'w-16 h-16 sm:w-20 sm:h-20 rounded-2xl py-2 px-2'
  }[size];

  const scoreTextSize = {
    sm: 'text-sm font-black',
    md: 'text-base sm:text-lg font-black',
    lg: 'text-xl sm:text-2xl font-black'
  }[size];

  const labelTextSize = {
    sm: 'text-[7.5px] font-extrabold tracking-wider',
    md: 'text-[8.5px] sm:text-[9.5px] font-black tracking-wider',
    lg: 'text-[10px] sm:text-[11px] font-black tracking-wider'
  }[size];

  return (
    <div
      className={`${dimensions} bg-[#102A54] flex flex-col items-center justify-center text-center shadow-md select-none shrink-0 border border-blue-400/25 transition-transform group-hover:scale-105 ${className}`}
      style={{
        backgroundColor: '#102A54',
        boxShadow: '0 4px 14px rgba(16, 42, 84, 0.28)'
      }}
      aria-label={`UniMatch score: ${Math.round(score)}%`}
      title={`UniMatch Compatibility: ${Math.round(score)}%`}
    >
      {/* Top Line: The dynamic match percentage in bold vibrant orange/gold text (#FF8A00) */}
      <span
        className={`${scoreTextSize} text-[#FF8A00] tracking-tight leading-none drop-shadow-xs font-display`}
        style={{ color: '#FF8A00' }}
      >
        {Math.round(score)}%
      </span>

      {/* Bottom Line: The word UNIMATCH in clean, bold, uppercase white text directly below */}
      <span
        className={`${labelTextSize} text-white uppercase mt-1 leading-none font-sans`}
      >
        UNIMATCH
      </span>
    </div>
  );
};
