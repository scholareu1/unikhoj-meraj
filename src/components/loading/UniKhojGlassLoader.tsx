import React from 'react';
import { GraduationCap } from 'lucide-react';
import type { NavigationTab } from '../../context/UniKhojContext.tsx';
import { getModuleStatusText } from '../../utils/performanceOptimization.ts';

export { getModuleStatusText };

export interface UniKhojGlassLoaderProps {
  /** Whether the glassmorphism loader overlay is active */
  isVisible?: boolean;
  /** Current or target navigation tab to determine dynamic subtitle */
  activeTab?: NavigationTab | string;
  /** Custom subtitle override */
  statusText?: string;
  /** Render full-screen fixed overlay or container-level overlay (default: true) */
  fullScreen?: boolean;
}

export const UniKhojGlassLoader: React.FC<UniKhojGlassLoaderProps> = ({
  isVisible = true,
  activeTab = 'universities',
  statusText,
  fullScreen = true,
}) => {
  if (!isVisible) return null;

  const resolvedSubtitle = getModuleStatusText(activeTab, statusText);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={resolvedSubtitle}
      data-testid="unikhoj-glass-loader"
      data-active-module={activeTab}
      className={`${
        fullScreen
          ? 'fixed inset-0 z-[9999] bg-slate-950/95 backdrop-blur-xl'
          : 'relative w-full min-h-[380px] rounded-3xl z-30 bg-slate-900/80 backdrop-blur-md border border-white/20 shadow-2xl'
      } flex items-center justify-center p-4 transition-opacity duration-300 select-none no-print`}
    >
      {/* Ambient soft emerald & teal radial glow behind frosted pill */}
      <div
        aria-hidden="true"
        className="absolute w-72 h-72 rounded-full bg-emerald-500/15 blur-3xl pointer-events-none"
      />

      {/* Frosted Glass Pill / Card */}
      <div
        data-testid="unikhoj-glass-loader-card"
        className="relative z-10 flex flex-col items-center text-center px-7 py-6 sm:px-9 sm:py-7 rounded-3xl backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/60 dark:border-slate-700/60 shadow-[0_20px_60px_-15px_rgba(10,25,47,0.28)] max-w-sm w-full"
      >
        {/* Official UniKhoj Logo with Blur-to-Sharp Focus Animation */}
        <div
          data-testid="unikhoj-glass-loader-logo"
          className="unikhoj-logo-focus-anim flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#0B2545] via-[#102B4E] to-[#1E3A8A] border border-white/20 shadow-lg mb-4"
        >
          {/* Teal Circular Graduation Cap Badge */}
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#00A896] to-[#0D9488] flex items-center justify-center text-white shadow-md ring-2 ring-teal-300/40 shrink-0">
            <GraduationCap className="w-5 h-5 stroke-[2.4]" />
          </div>

          {/* UniKhoj Typography + Nepal Flag Icon */}
          <div className="flex items-center gap-1.5">
            <span className="font-display text-xl sm:text-2xl font-extrabold tracking-tight leading-none">
              <span className="text-white">Uni</span>
              <span className="text-[#00A896]">K</span>
              <span className="text-white">hoj</span>
            </span>
            <span
              className="text-base sm:text-lg leading-none"
              role="img"
              aria-label="Nepal Flag"
            >
              🇳🇵
            </span>
          </div>
        </div>

        {/* Sleek Animated Shimmer Progress Pill */}
        <div className="w-40 h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-700/80 overflow-hidden mb-3">
          <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-[#0B2545] via-[#00A896] to-[#0D9488] unikhoj-loader-bar-anim" />
        </div>

        {/* Dynamic Module Status Subtitle */}
        <p
          data-testid="unikhoj-glass-loader-subtitle"
          className="text-xs sm:text-sm font-bold text-[#0B2545] dark:text-white tracking-tight"
        >
          {resolvedSubtitle}
        </p>

        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-300 mt-1">
          One Dream • One Journey • One Khoj
        </span>
      </div>
    </div>
  );
};

export default UniKhojGlassLoader;
