import React from 'react';

export const ScholarshipCardSkeleton: React.FC = () => {
  return (
    <div 
      aria-hidden="true" 
      className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 flex flex-col justify-between space-y-5 relative"
    >
      <div className="space-y-3.5">
        {/* Header with Type & Status */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-2 flex-1">
            <div className="w-28 h-5 shimmer-placeholder rounded-full" />
            <div className="w-4/5 h-6 shimmer-placeholder rounded-md" />
            <div className="w-1/2 h-3.5 shimmer-placeholder rounded-sm" />
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="w-16 h-6 shimmer-placeholder rounded-full" />
            <div className="w-7 h-7 shimmer-placeholder rounded-lg" />
          </div>
        </div>

        {/* Coverage Box Skeleton */}
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-2">
          <div className="w-24 h-3 shimmer-placeholder rounded-sm" />
          <div className="w-40 h-4 shimmer-placeholder rounded-md" />
          <div className="w-32 h-3 shimmer-placeholder rounded-sm" />
        </div>

        {/* Description lines */}
        <div className="space-y-1.5">
          <div className="w-full h-3 shimmer-placeholder rounded-sm" />
          <div className="w-5/6 h-3 shimmer-placeholder rounded-sm" />
        </div>

        {/* Eligible Courses & Dates */}
        <div className="space-y-2">
          <div className="flex gap-1.5">
            <div className="w-14 h-4 shimmer-placeholder rounded-md" />
            <div className="w-16 h-4 shimmer-placeholder rounded-md" />
            <div className="w-20 h-4 shimmer-placeholder rounded-md" />
          </div>
          <div className="w-36 h-3 shimmer-placeholder rounded-sm" />
        </div>
      </div>

      {/* Action Buttons */}
      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
        <div className="w-24 h-4 shimmer-placeholder rounded-sm" />
        <div className="flex items-center gap-2">
          <div className="w-24 h-8 shimmer-placeholder rounded-xl" />
          <div className="w-28 h-8 shimmer-placeholder rounded-xl" />
        </div>
      </div>
    </div>
  );
};
