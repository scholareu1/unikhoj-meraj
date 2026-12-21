import React from 'react';

export const UniversityNumberRowSkeleton: React.FC = () => {
  return (
    <div 
      aria-hidden="true" 
      data-testid="facebook-shimmer-row-skeleton"
      className="animate-pulse bg-slate-200 rounded-2xl border border-slate-200/90 p-3 sm:p-3.5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all duration-200 ease-out"
    >
      {/* Left side */}
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <div className="w-8 h-8 rounded-lg shimmer-placeholder bg-slate-200/80 shrink-0" />
        <div className="w-10 h-10 rounded-lg shimmer-placeholder bg-slate-200/80 shrink-0" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-center gap-2">
            <div className="w-48 sm:w-64 h-4 shimmer-placeholder bg-slate-200/80 rounded-md" />
            <div className="w-14 h-3.5 shimmer-placeholder bg-slate-200/80 rounded-full" />
          </div>
          <div className="flex items-center gap-2">
            <div className="w-28 h-3 shimmer-placeholder bg-slate-200/80 rounded-sm" />
            <div className="w-20 h-3 shimmer-placeholder bg-slate-200/80 rounded-sm" />
            <div className="w-24 h-3 shimmer-placeholder bg-slate-200/80 rounded-sm hidden sm:block" />
          </div>
        </div>
      </div>

      {/* Right side: Fee + Buttons */}
      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
        <div className="space-y-1 text-right">
          <div className="w-20 h-4 shimmer-placeholder bg-slate-200/80 rounded-md ml-auto" />
          <div className="w-12 h-2.5 shimmer-placeholder bg-slate-200/80 rounded-sm ml-auto" />
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-16 h-7 shimmer-placeholder bg-slate-200/80 rounded-lg" />
          <div className="w-16 h-7 shimmer-placeholder bg-slate-200/80 rounded-lg" />
        </div>
      </div>
    </div>
  );
};
