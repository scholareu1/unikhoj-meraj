import React from 'react';

export const DashboardSkeleton: React.FC = () => {
  return (
    <div aria-hidden="true" className="space-y-8 animate-fadeIn">
      {/* Student Profile Card Header Skeleton */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl shimmer-placeholder shrink-0" />
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="w-48 h-6 shimmer-placeholder rounded-md" />
              <div className="w-16 h-5 shimmer-placeholder rounded-full" />
            </div>
            <div className="w-32 h-3.5 shimmer-placeholder rounded-sm" />
            <div className="w-44 h-3.5 shimmer-placeholder rounded-sm" />
          </div>
        </div>

        {/* Stats Pills Skeleton */}
        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
          <div className="w-24 h-16 rounded-2xl shimmer-placeholder" />
          <div className="w-24 h-16 rounded-2xl shimmer-placeholder" />
          <div className="w-24 h-16 rounded-2xl shimmer-placeholder" />
        </div>
      </div>

      {/* Tabs Row Skeleton */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
        <div className="w-28 h-8 shimmer-placeholder rounded-xl" />
        <div className="w-32 h-8 shimmer-placeholder rounded-xl" />
        <div className="w-32 h-8 shimmer-placeholder rounded-xl" />
        <div className="w-28 h-8 shimmer-placeholder rounded-xl" />
      </div>

      {/* Content Cards Skeleton Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="h-32 shimmer-placeholder rounded-xl" />
          <div className="w-3/4 h-5 shimmer-placeholder rounded-md" />
          <div className="w-1/2 h-3 shimmer-placeholder rounded-sm" />
          <div className="h-8 shimmer-placeholder rounded-xl" />
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="h-32 shimmer-placeholder rounded-xl" />
          <div className="w-3/4 h-5 shimmer-placeholder rounded-md" />
          <div className="w-1/2 h-3 shimmer-placeholder rounded-sm" />
          <div className="h-8 shimmer-placeholder rounded-xl" />
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 hidden lg:block">
          <div className="h-32 shimmer-placeholder rounded-xl" />
          <div className="w-3/4 h-5 shimmer-placeholder rounded-md" />
          <div className="w-1/2 h-3 shimmer-placeholder rounded-sm" />
          <div className="h-8 shimmer-placeholder rounded-xl" />
        </div>
      </div>
    </div>
  );
};
