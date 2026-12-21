import React from 'react';

interface SkeletonCardProps {
  className?: string;
  children?: React.ReactNode;
}

export const SkeletonCard: React.FC<SkeletonCardProps> = ({ 
  className = '', 
  children 
}) => {
  return (
    <div 
      aria-hidden="true" 
      className={`bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-4 overflow-hidden relative ${className}`}
    >
      {children || (
        <>
          <div className="h-40 shimmer-placeholder rounded-xl w-full" />
          <div className="space-y-2.5">
            <div className="h-4 shimmer-placeholder rounded-md w-3/4" />
            <div className="h-3 shimmer-placeholder rounded-md w-1/2" />
          </div>
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
            <div className="h-6 shimmer-placeholder rounded-md w-1/3" />
            <div className="h-8 shimmer-placeholder rounded-xl w-24" />
          </div>
        </>
      )}
    </div>
  );
};
