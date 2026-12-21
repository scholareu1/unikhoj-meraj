import React, { useState, useRef, useEffect, ReactNode } from 'react';
import { RefreshCw, ArrowDown } from 'lucide-react';

interface PullToRefreshProps {
  onRefresh: () => Promise<void> | void;
  children: ReactNode;
}

export const PullToRefresh: React.FC<PullToRefreshProps> = ({ onRefresh, children }) => {
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const startYRef = useRef(0);
  const isPullingRef = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const PULL_THRESHOLD = 75;
  const MAX_PULL = 110;

  useEffect(() => {
    const handleTouchStart = (e: TouchEvent) => {
      if (window.scrollY <= 2 && !isRefreshing) {
        startYRef.current = e.touches[0].clientY;
        isPullingRef.current = true;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!isPullingRef.current || isRefreshing) return;
      const currentY = e.touches[0].clientY;
      const diff = currentY - startYRef.current;

      if (diff > 0 && window.scrollY <= 2) {
        // Apply rubber-band damping
        const damped = Math.min(MAX_PULL, diff * 0.45);
        setPullDistance(damped);
        if (e.cancelable && diff > 10) {
          e.preventDefault();
        }
      } else {
        setPullDistance(0);
      }
    };

    const handleTouchEnd = async () => {
      if (!isPullingRef.current) return;
      isPullingRef.current = false;

      if (pullDistance >= PULL_THRESHOLD && !isRefreshing) {
        setIsRefreshing(true);
        setPullDistance(50); // settle at 50px while refreshing
        try {
          await onRefresh();
        } catch (err) {
          console.error('Refresh error:', err);
        } finally {
          setTimeout(() => {
            setIsRefreshing(false);
            setPullDistance(0);
          }, 600);
        }
      } else {
        setPullDistance(0);
      }
    };

    const target = containerRef.current || window;
    target.addEventListener('touchstart', handleTouchStart as any, { passive: true });
    target.addEventListener('touchmove', handleTouchMove as any, { passive: false });
    target.addEventListener('touchend', handleTouchEnd as any);

    return () => {
      target.removeEventListener('touchstart', handleTouchStart as any);
      target.removeEventListener('touchmove', handleTouchMove as any);
      target.removeEventListener('touchend', handleTouchEnd as any);
    };
  }, [pullDistance, isRefreshing, onRefresh]);

  return (
    <div ref={containerRef} className="relative w-full">
      {/* Pull down indicator */}
      <div 
        className="w-full flex items-center justify-center overflow-hidden transition-all duration-200 pointer-events-none"
        style={{ 
          height: `${pullDistance}px`,
          opacity: pullDistance > 10 ? Math.min(1, pullDistance / 40) : 0
        }}
      >
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white shadow-md border border-slate-200 text-xs font-bold text-slate-700">
          <RefreshCw 
            className={`w-4 h-4 text-[#00D09C] ${isRefreshing ? 'animate-spin' : ''}`} 
            style={{ 
              transform: isRefreshing ? undefined : `rotate(${pullDistance * 4}deg)` 
            }} 
          />
          <span className="text-[11px]">
            {isRefreshing 
              ? 'Refreshing UniKhoj data...' 
              : pullDistance >= PULL_THRESHOLD 
                ? 'Release to refresh' 
                : 'Pull down to refresh'}
          </span>
        </div>
      </div>

      {children}
    </div>
  );
};
