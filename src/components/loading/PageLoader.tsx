import React from 'react';
import { Sparkles } from 'lucide-react';

interface PageLoaderProps {
  message?: string;
  isBarOnly?: boolean;
}

export const PageLoader: React.FC<PageLoaderProps> = ({
  message = 'Loading...',
  isBarOnly = false
}) => {
  if (isBarOnly) {
    return (
      <div 
        role="progressbar"
        aria-label="Loading page content" 
        className="fixed top-0 left-0 right-0 z-50 h-1 bg-slate-100 overflow-hidden"
      >
        <div className="h-full bg-gradient-to-r from-sky-500 via-blue-600 to-orange-500 animate-[unikhoj-shimmer_1.2s_infinite]" />
      </div>
    );
  }

  return (
    <div 
      role="status" 
      aria-live="polite" 
      className="py-12 sm:py-16 flex flex-col items-center justify-center space-y-4"
    >
      <div className="relative w-10 h-10">
        <div className="w-full h-full rounded-full border-2 border-slate-200" />
        <div 
          className="absolute inset-0 rounded-full border-2 border-transparent border-t-sky-500 border-r-blue-600 animate-spin"
          style={{ animationDuration: '0.8s' }}
        />
        <div className="absolute inset-1.5 rounded-full bg-sky-500/10 flex items-center justify-center">
          <Sparkles className="w-3.5 h-3.5 text-orange-500 animate-pulse" />
        </div>
      </div>
      <p className="text-xs font-semibold text-slate-600 tracking-wide uppercase">
        {message}
      </p>
    </div>
  );
};
