import React from 'react';

export const UniversityCardSkeleton: React.FC = () => {
  return (
    <div 
      aria-hidden="true" 
      data-testid="facebook-shimmer-card-skeleton"
      className="animate-pulse bg-slate-200 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col overflow-hidden relative transition-all duration-200 ease-out"
    >
      {/* Top Banner Skeleton */}
      <div className="relative h-44 w-full shimmer-placeholder bg-slate-200/80">
        {/* Mock Top Badges */}
        <div className="absolute top-2.5 left-2.5 flex gap-1.5 items-center">
          <div className="w-16 h-4 bg-white/70 rounded-md" />
          <div className="w-14 h-4 bg-white/70 rounded-md" />
        </div>

        {/* Mock Save Circle */}
        <div className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/20" />

        {/* Mock Bottom Location Bar */}
        <div className="absolute bottom-3 left-3 right-3 flex justify-between items-center">
          <div className="w-32 h-3.5 bg-white/70 rounded-sm" />
          <div className="w-14 h-3.5 bg-white/70 rounded-sm" />
        </div>
      </div>

      {/* Card Content Body */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-4">
        <div>
          {/* Header with Logo */}
          <div className="flex items-start gap-3">
            <div className="w-14 h-14 rounded-2xl shimmer-placeholder shrink-0 bg-slate-200" />
            <div className="flex-1 space-y-2">
              <div className="w-20 h-3 shimmer-placeholder rounded-sm" />
              <div className="w-4/5 h-5 shimmer-placeholder rounded-md" />
              <div className="w-1/2 h-3 shimmer-placeholder rounded-sm" />
            </div>
          </div>

          {/* Nepali Student Bar Skeleton */}
          <div className="mt-3 h-8 shimmer-placeholder rounded-xl w-full" />

          {/* Highest Package Dual Box Skeleton */}
          <div className="mt-3 grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-100">
            <div className="space-y-1">
              <div className="w-20 h-2.5 shimmer-placeholder rounded-sm" />
              <div className="w-14 h-4 shimmer-placeholder rounded-md" />
            </div>
            <div className="space-y-1 pl-2 border-l border-slate-200">
              <div className="w-20 h-2.5 shimmer-placeholder rounded-sm" />
              <div className="w-16 h-4 shimmer-placeholder rounded-md" />
            </div>
          </div>

          {/* Programs Skeleton */}
          <div className="mt-3 space-y-1.5">
            <div className="w-28 h-2.5 shimmer-placeholder rounded-sm" />
            <div className="flex gap-1.5">
              <div className="w-16 h-5 shimmer-placeholder rounded-md" />
              <div className="w-14 h-5 shimmer-placeholder rounded-md" />
              <div className="w-12 h-5 shimmer-placeholder rounded-md" />
            </div>
          </div>
        </div>

        {/* Pricing & Compare Toggle */}
        <div className="pt-3 border-t border-slate-100 space-y-3">
          <div className="flex items-baseline justify-between">
            <div className="space-y-1">
              <div className="w-20 h-2.5 shimmer-placeholder rounded-sm" />
              <div className="w-24 h-5 shimmer-placeholder rounded-md" />
            </div>
            <div className="w-20 h-7 shimmer-placeholder rounded-lg" />
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div className="h-8 shimmer-placeholder rounded-xl" />
            <div className="h-8 shimmer-placeholder rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
};
