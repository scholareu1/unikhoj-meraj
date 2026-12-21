import React from 'react';
import { useUniKhoj } from '../context/UniKhojContext.tsx';

export interface UniKhojLogoProps {
  className?: string;
  showText?: boolean;
  showTagline?: boolean;
  size?: 'sm' | 'md' | 'lg';
  theme?: 'dark' | 'light';
  hasLiveStories?: boolean;
  onStoryClick?: () => void;
  onNavigateHome?: () => void;
  href?: string;
}

export function UniKhojLogo({
  className = 'h-9 w-auto',
  showText = true,
  showTagline = false,
  size,
  theme = 'light',
  hasLiveStories,
  onStoryClick,
  onNavigateHome,
  href = '/'
}: UniKhojLogoProps) {
  const showStoryRing = hasLiveStories ?? Boolean(onStoryClick);
  let contextNavigateHome: (() => void) | undefined;
  try {
    const context = useUniKhoj();
    contextNavigateHome = context.navigateToHome;
  } catch {
    // Graceful fallback if rendered outside provider
  }

  const sizeClass =
    size === 'sm'
      ? 'h-7 w-auto'
      : size === 'lg'
        ? 'h-11 w-auto'
        : 'h-9 w-auto';

  const resolvedClassName = className || sizeClass;
  const isDark = theme === 'dark';

  const handleHomeClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (onNavigateHome) {
      onNavigateHome();
    } else if (contextNavigateHome) {
      contextNavigateHome();
    } else if (typeof window !== 'undefined') {
      window.history.pushState(null, '', href || '/');
    }
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleStoryClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (onStoryClick) {
      onStoryClick();
    } else if (showStoryRing && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('unikhoj:open-story', { detail: { storyIndex: 0 } }));
    }
  };

  const svgIcon = (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      className="h-full w-auto shrink-0"
      aria-label="UniKhoj Icon"
    >
      {/* Graduation Cap Top */}
      <path
        d="M32 8L6 20L32 32L58 20L32 8Z"
        stroke="#0B2545"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      {/* Teal Accent Right Facet */}
      <path
        d="M32 8L58 20L32 32V8Z"
        fill="#00A896"
      />
      {/* Cap Tassel */}
      <path
        d="M12 23V37"
        stroke="#0B2545"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="12" cy="39" r="2.5" fill="#0B2545" />
      <path d="M10 41L14 41L15 47H9L10 41Z" fill="#0B2545" />

      {/* Magnifying Glass Circle */}
      <circle
        cx="32"
        cy="37"
        r="15"
        fill="#FFFFFF"
        stroke="#0B2545"
        strokeWidth="3.8"
      />
      {/* Inner Open Book */}
      <path
        d="M23 33.5L32 37.5L41 33.5V41.5L32 45.5L23 41.5V33.5Z"
        stroke="#0B2545"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path
        d="M32 37.5V45.5"
        stroke="#0B2545"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      {/* Magnifying Glass Handle */}
      <path
        d="M43 48L53 58"
        stroke="#0B2545"
        strokeWidth="5.5"
        strokeLinecap="round"
      />
    </svg>
  );

  const textSizeClass =
    size === 'sm'
      ? 'text-base sm:text-lg'
      : size === 'lg'
        ? 'text-xl sm:text-2xl'
        : 'text-lg sm:text-xl';

  // If no interactive handlers or story ring are requested, render the exact clean UniKhojLogo markup
  if (!showStoryRing && !onNavigateHome && !showTagline && theme !== 'dark') {
    return (
      <div className={`inline-flex items-center gap-1.5 select-none ${resolvedClassName}`}>
        {svgIcon}
        {showText && (
          <span className={`${textSizeClass} font-bold tracking-tight text-[#0B2545] leading-none`}>
            Uni<span className="text-[#00A896]">K</span>hoj
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-1.5 select-none relative z-30 ${resolvedClassName}`}>
      <button
        type="button"
        data-testid={showStoryRing ? 'unikhoj-live-logo-story-btn' : 'unikhoj-footer-logo-btn'}
        onClick={showStoryRing ? handleStoryClick : handleHomeClick}
        aria-label={showStoryRing ? 'View UniKhoj Live Campus Stories & Updates' : 'UniKhoj Home'}
        title={showStoryRing ? 'Tap to watch live 2026 admissions, border transit & scholarship stories' : 'UniKhoj Home'}
        className="relative z-30 h-full pointer-events-auto cursor-pointer transition-opacity duration-200 hover:opacity-90 active:opacity-80 focus:outline-hidden shrink-0 flex items-center"
      >
        <div
          className={
            showStoryRing
              ? 'h-full p-[2px] rounded-full bg-gradient-to-tr from-[#0B2545] via-[#00A896] to-teal-400 shadow-sm ring-2 ring-[#00A896]/30 transition-shadow duration-200 hover:ring-[#00A896]/60 flex items-center justify-center'
              : 'h-full flex items-center justify-center'
          }
        >
          <div
            className={
              showStoryRing || isDark
                ? 'h-full aspect-square rounded-full bg-white flex items-center justify-center p-0.5 shadow-2xs'
                : 'h-full flex items-center justify-center'
            }
          >
            {svgIcon}
          </div>
        </div>

        {showStoryRing && (
          <span
            data-testid="unikhoj-live-badge"
            className="pointer-events-none absolute -bottom-1 left-1/2 -translate-x-1/2 flex items-center gap-0.5 px-1 py-0.2 rounded-full bg-[#00A896] text-[7px] font-black tracking-wider text-white border border-white shadow-2xs"
          >
            <span className="w-1 h-1 rounded-full bg-white animate-ping" />
            <span>LIVE</span>
          </span>
        )}
      </button>

      {showText && (
        <button
          type="button"
          data-testid={showStoryRing ? 'unikhoj-brand-home-btn' : 'unikhoj-footer-brand-home-btn'}
          onClick={handleHomeClick}
          aria-label="Go to UniKhoj Home page"
          title="Go to UniKhoj Home page"
          className="text-left cursor-pointer transition-colors duration-200 relative z-20 group focus:outline-hidden shrink-0"
        >
          <span
            className={`${textSizeClass} font-bold tracking-tight leading-none ${
              isDark ? 'text-white' : 'text-[#0B2545]'
            }`}
          >
            Uni<span className="text-[#00A896]">K</span>hoj
          </span>

          {showTagline && (
            <div
              className={`text-[9px] font-semibold tracking-wider uppercase leading-tight mt-0.5 hidden xs:block ${
                isDark ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              One Dream | One Journey | One Khoj
            </div>
          )}
        </button>
      )}
    </div>
  );
}
