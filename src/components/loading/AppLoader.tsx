import React, { useEffect, useState } from 'react';
import { RefreshCw, AlertCircle, Sparkles } from 'lucide-react';

interface AppLoaderProps {
  isLoading: boolean;
  onFinish?: () => void;
  onRetry?: () => void;
  brandTagline?: string;
  statusText?: string;
  timeoutMs?: number;
}

export const AppLoader: React.FC<AppLoaderProps> = ({
  isLoading,
  onFinish,
  onRetry,
  brandTagline = 'One Dream | One Journey | One Khoj',
  statusText = 'Finding your next opportunity...',
  timeoutMs = 6000
}) => {
  const [progress, setProgress] = useState(15);
  const [isTimedOut, setIsTimedOut] = useState(false);
  const [shouldRender, setShouldRender] = useState(isLoading);
  const [isFadingOut, setIsFadingOut] = useState(false);

  // Progressive progress bar simulation
  useEffect(() => {
    if (!isLoading) {
      setProgress(100);
      const fadeTimer = setTimeout(() => {
        setIsFadingOut(true);
      }, 150);
      const removeTimer = setTimeout(() => {
        setShouldRender(false);
        onFinish?.();
      }, 500);
      return () => {
        clearTimeout(fadeTimer);
        clearTimeout(removeTimer);
      };
    }

    setShouldRender(true);
    setIsFadingOut(false);
    setIsTimedOut(false);
    setProgress(20);

    const step1 = setTimeout(() => setProgress(55), 350);
    const step2 = setTimeout(() => setProgress(80), 800);
    const step3 = setTimeout(() => setProgress(92), 1600);

    // Timeout safeguard: never hang indefinitely
    const timeoutTimer = setTimeout(() => {
      setIsTimedOut(true);
    }, timeoutMs);

    return () => {
      clearTimeout(step1);
      clearTimeout(step2);
      clearTimeout(step3);
      clearTimeout(timeoutTimer);
    };
  }, [isLoading, timeoutMs, onFinish]);

  if (!shouldRender) return null;

  const handleManualRetry = () => {
    setIsTimedOut(false);
    setProgress(30);
    if (onRetry) {
      onRetry();
    } else {
      window.location.reload();
    }
  };

  const handleDismiss = () => {
    setIsFadingOut(true);
    setTimeout(() => {
      setShouldRender(false);
      onFinish?.();
    }, 300);
  };

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="UniKhoj Application Loading"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0B2545] text-white transition-opacity duration-300 ease-out select-none ${
        isFadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Subtle Sky-Blue & Navy Ambient Background Radial Glows */}
      <div 
        aria-hidden="true" 
        className="absolute top-1/4 -left-20 w-96 h-96 bg-sky-500/10 rounded-full blur-3xl pointer-events-none animate-pulse" 
      />
      <div 
        aria-hidden="true" 
        className="absolute bottom-1/4 -right-20 w-96 h-96 bg-blue-600/15 rounded-full blur-3xl pointer-events-none" 
      />
      <div 
        aria-hidden="true" 
        className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(14,165,233,0.06)_0%,transparent_70%)] pointer-events-none" 
      />

      {/* Main Container */}
      <div className="relative z-10 flex flex-col items-center px-6 max-w-sm sm:max-w-md text-center">
        {/* Animated Brand Logo Mark */}
        <div className="relative mb-6 group">
          {/* Subtle Rotating Sky-Blue Halo */}
          <div 
            aria-hidden="true"
            className="absolute -inset-2 rounded-3xl bg-gradient-to-r from-sky-400/20 via-blue-500/20 to-orange-500/20 blur-md animate-spin" 
            style={{ animationDuration: '6s' }}
          />

          {/* Logo Badge */}
          <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-gradient-to-br from-[#0F2744] to-[#1E3A8A] p-3.5 shadow-2xl shadow-blue-950/60 ring-1 ring-white/20 flex items-center justify-center">
            {/* Live Orange Ping on Crest */}
            <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-[#F97316] ring-2 ring-[#0B2545]"></span>
            </span>

            {/* UniKhoj Compass & Mountain SVG */}
            <svg 
              viewBox="0 0 48 48" 
              fill="none" 
              xmlns="http://www.w3.org/2000/svg" 
              className="w-full h-full drop-shadow-md transition-transform duration-500"
            >
              {/* Compass / Peak Base */}
              <path d="M24 6L6 17L24 28L42 17L24 6Z" fill="#F97316" />
              <path d="M12 21V33C12 37.4 17.4 41 24 41C30.6 41 36 37.4 36 33V21L24 28.5L12 21Z" fill="#FFFFFF" fillOpacity="0.95" />
              {/* UniKhoj Tassel & Connecting Arc */}
              <path d="M42 17V31C42 32.7 40.7 34 39 34C37.3 34 36 32.7 36 31V21" stroke="#00A896" strokeWidth="2.5" strokeLinecap="round" />
              {/* Central Compass Star */}
              <circle cx="24" cy="28.5" r="3.5" fill="#0B2545" />
            </svg>
          </div>
        </div>

        {/* Brand Wordmark */}
        <div className="flex items-baseline justify-center font-display text-3xl sm:text-4xl font-extrabold tracking-tight mb-2">
          <span className="text-white">Uni</span>
          <span className="text-[#00A896]">K</span>
          <span className="text-white">hoj</span>
          <span className="inline-block w-2 h-2 rounded-full bg-[#00A896] ml-1 animate-pulse" />
        </div>

        {/* Brand Tagline */}
        <p className="text-xs sm:text-sm font-semibold tracking-wider uppercase text-slate-300 mb-6 max-w-xs">
          {brandTagline}
        </p>

        {/* Elegant Animated Circular Spinner & Sky-blue Progress Indicator */}
        <div className="w-full max-w-xs space-y-3 mb-2">
          {/* Circular Spinner */}
          <div className="flex justify-center items-center py-1">
            <div className="relative w-9 h-9">
              {/* Background ring */}
              <div className="w-full h-full rounded-full border-2 border-slate-700/60" />
              {/* Spinning Sky-Blue Arc */}
              <div 
                className="absolute inset-0 rounded-full border-2 border-transparent border-t-sky-400 border-r-sky-300 animate-spin" 
                style={{ animationDuration: '0.85s' }}
              />
              {/* Inner Pulsing Core */}
              <div className="absolute inset-2 rounded-full bg-sky-500/20 animate-ping opacity-60" />
            </div>
          </div>

          {/* Smooth Linear Progress Bar */}
          <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden border border-slate-700/50 p-0.5">
            <div 
              className="h-full bg-gradient-to-r from-sky-400 via-sky-300 to-orange-400 rounded-full transition-all duration-300 ease-out"
              style={{ width: `${Math.min(100, Math.max(10, progress))}%` }}
            />
          </div>
        </div>

        {/* Dynamic Status Text */}
        <p className="text-xs text-sky-200/90 font-medium flex items-center justify-center gap-1.5 mt-2">
          <Sparkles className="w-3.5 h-3.5 text-sky-400 animate-pulse" />
          <span>{statusText}</span>
        </p>

        {/* Helpful Timeout Safeguard with Retry Action */}
        {isTimedOut && (
          <div className="mt-6 p-4 rounded-2xl bg-slate-900/90 border border-slate-700 text-slate-300 text-xs space-y-3 shadow-xl backdrop-blur-md animate-fadeIn">
            <div className="flex items-center gap-2 text-amber-400 font-semibold justify-center">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>Taking longer than expected?</span>
            </div>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              We are connecting to verified universities and scholarship updates. If your internet is slow, you can retry or continue directly.
            </p>
            <div className="flex items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleManualRetry}
                className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-orange-500/30 transition-all cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry Loading</span>
              </button>
              <button
                type="button"
                onClick={handleDismiss}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-600 transition-colors cursor-pointer"
              >
                Continue Anyway
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Accessible Nepal & India Trust Line at Bottom */}
      <div className="absolute bottom-6 text-[11px] text-slate-500 flex items-center gap-1.5 font-medium">
        <span>Nepal 🇳🇵 🤝 🇮🇳 India</span>
        <span>•</span>
        <span>Verified Education Guidance</span>
      </div>
    </div>
  );
};
