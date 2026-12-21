import React, { useState, useEffect, useRef } from 'react';
import { Sparkles } from 'lucide-react';
import { useUniKhoj, NavigationTab } from '../context/UniKhojContext.tsx';

interface MobileBottomNavProps {
  onOpenAuth?: () => void;
  isHidden?: boolean;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({ isHidden = false }) => {
  const { 
    activeTab, 
    handleNavTabClick,
    userApplications,
    selectedUniForModal,
    admissionInquiryState
  } = useUniKhoj();

  const [isScrolledDown, setIsScrolledDown] = useState(false);
  const [childModalCount, setChildModalCount] = useState(0);
  const lastScrollY = useRef(0);

  // Dynamic Hide-on-Scroll across all page views (Home, University, Match, Account, Track):
  // Translates bottom navigation downwards out of view (translateY(100%)) on scroll down,
  // and slides it immediately back into view on scroll up.
  useEffect(() => {
    lastScrollY.current = typeof window !== 'undefined' ? window.scrollY : 0;

    const handleScroll = () => {
      const currentScrollY = window.scrollY || document.documentElement.scrollTop || 0;
      const deltaY = currentScrollY - lastScrollY.current;

      if (currentScrollY <= 24) {
        setIsScrolledDown(false);
      } else if (deltaY > 6 && currentScrollY > 40) {
        setIsScrolledDown(true);
      } else if (deltaY < -3) {
        setIsScrolledDown(false);
      }

      lastScrollY.current = currentScrollY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Reset scroll hide when switching tabs
  useEffect(() => {
    setIsScrolledDown(false);
    if (typeof window !== 'undefined') {
      lastScrollY.current = window.scrollY || 0;
    }
  }, [activeTab]);

  // Listen to child modals (e.g. CWS Connect Modal, SearchOverlay, Compare Quick Apply)
  useEffect(() => {
    const handleModalEvent = (e: Event) => {
      const custom = e as CustomEvent<{ isOpen: boolean }>;
      if (custom.detail?.isOpen) {
        setChildModalCount(c => c + 1);
      } else {
        setChildModalCount(c => Math.max(0, c - 1));
      }
    };
    window.addEventListener('unikhoj:modal-visibility', handleModalEvent);
    return () => window.removeEventListener('unikhoj:modal-visibility', handleModalEvent);
  }, []);

  const isOverlayHidden =
    isHidden ||
    activeTab === 'compare' ||
    Boolean(selectedUniForModal) ||
    Boolean(admissionInquiryState?.isOpen) ||
    childModalCount > 0;

  const shouldHide = isOverlayHidden || isScrolledDown;

  const activeTrackCount = Array.isArray(userApplications) ? userApplications.length : 0;

  const renderIcon = (id: NavigationTab, isActive: boolean) => {
    const activeColor = '#0D9488'; // primary emerald/teal
    const baseClass = `w-[21px] h-[21px] transition-all duration-300 ${
      isActive ? 'text-[#0D9488] scale-105' : 'text-slate-600 stroke-[1.8]'
    }`;

    switch (id) {
      case 'home':
        return isActive ? (
          <svg viewBox="0 0 24 24" fill="none" className={`${baseClass} drop-shadow-[0_0_8px_rgba(13,148,136,0.35)]`} aria-hidden="true">
            <path
              d="M10.707 2.293a1 1 0 0 1 1.414 0l8 8A1 1 0 0 1 20.414 11H20v9a2 2 0 0 1-2 2h-4.5a.5.5 0 0 1-.5-.5V15a1.5 1.5 0 0 0-3 0v6.5a.5.5 0 0 1-.5.5H5a2 2 0 0 1-2-2v-9h-.414a1 1 0 0 1-.707-1.707l8-8Z"
              fill={activeColor}
            />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={baseClass} aria-hidden="true">
            <path d="M3 10.5 12 3l9 7.5V20a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 20v-9.5Z" />
            <path d="M9.5 21.5V14h5v7.5" />
          </svg>
        );

      case 'universities':
        return isActive ? (
          <svg viewBox="0 0 24 24" fill="none" className={`${baseClass} drop-shadow-[0_0_8px_rgba(13,148,136,0.35)]`} aria-hidden="true">
            <path
              d="M12 3L1.5 8.5L12 14L22.5 8.5L12 3Z"
              fill={activeColor}
            />
            <path
              d="M5.5 11.8V16.8C5.5 18.8 8.4 20.5 12 20.5C15.6 20.5 18.5 18.8 18.5 16.8V11.8L12 15.2L5.5 11.8Z"
              fill={activeColor}
            />
            <path
              d="M21 9.5V16.5"
              stroke={activeColor}
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={baseClass} aria-hidden="true">
            <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
            <path d="M6 12v5c3 3 9 3 12 0v-5" />
          </svg>
        );

      case 'unimatch':
        return (
          <Sparkles
            className={`${baseClass} ${
              isActive
                ? 'text-[#0D9488] fill-[#0D9488]/20 stroke-[2.1] drop-shadow-[0_0_8px_rgba(13,148,136,0.38)]'
                : 'text-slate-600 stroke-[1.9]'
            }`}
            aria-hidden="true"
          />
        );

      case 'dashboard':
        return isActive ? (
          <svg viewBox="0 0 24 24" fill="none" className={`${baseClass} drop-shadow-[0_0_8px_rgba(13,148,136,0.35)]`} aria-hidden="true">
            <circle cx="12" cy="7.5" r="4" fill={activeColor} />
            <path d="M5 18.5C5 15.462 7.91 13 11.5 13h1c3.59 0 6.5 2.462 6.5 5.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18.5Z" fill={activeColor} />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={baseClass} aria-hidden="true">
            <circle cx="12" cy="7.5" r="3.75" />
            <path d="M5.5 19.5v-1a5.5 5.5 0 0 1 5.5-5.5h2a5.5 5.5 0 0 1 5.5 5.5v1h-13Z" />
          </svg>
        );

      case 'admission':
      default:
        return isActive ? (
          <svg viewBox="0 0 24 24" fill="none" className={`${baseClass} drop-shadow-[0_0_8px_rgba(13,148,136,0.35)]`} aria-hidden="true">
            <path d="M9 2.75A1.75 1.75 0 0 1 10.75 1h2.5A1.75 1.75 0 0 1 15 2.75V4h2.25A2.75 2.75 0 0 1 20 6.75v12.5A2.75 2.75 0 0 1 17.25 22H6.75A2.75 2.75 0 0 1 4 19.25V6.75A2.75 2.75 0 0 1 6.75 4H9V2.75Z" fill={activeColor} />
            <rect x="9.5" y="2.5" width="5" height="2.5" rx="1" fill="#ffffff" />
            <path d="M8 10h8" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
            <path d="m8.75 15 2.1 2.1 4.4-4.4" stroke="#ffffff" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={baseClass} aria-hidden="true">
            <rect x="8.5" y="2.5" width="7" height="3.5" rx="1.2" />
            <path d="M8.5 4.25H6.75A2.25 2.25 0 0 0 4.5 6.5v12.75a2.25 2.25 0 0 0 2.25 2.25h10.5a2.25 2.25 0 0 0 2.25-2.25V6.5a2.25 2.25 0 0 0-2.25-2.25H15.5" />
            <path d="M8.5 10h7" />
            <path d="m9 15 2 2 4-4" />
          </svg>
        );
    }
  };

  const navItems: {
    id: NavigationTab;
    label: string;
    badge?: string;
    badgeStyle?: 'track' | 'match';
  }[] = [
    { 
      id: 'home', 
      label: 'Home'
    },
    { 
      id: 'universities', 
      label: 'University'
    },
    { 
      id: 'unimatch', 
      label: 'Match'
    },
    { 
      id: 'dashboard', 
      label: 'Account'
    },
    { 
      id: 'admission', 
      label: 'Track',
      badge: `${activeTrackCount}`,
      badgeStyle: 'track'
    }
  ];

  const activeIndex = navItems.findIndex((item) => item.id === activeTab);

  return (
    <nav 
      data-testid="mobile-bottom-nav"
      data-hidden={shouldHide ? 'true' : 'false'}
      data-scrolled-down={isScrolledDown ? 'true' : 'false'}
      aria-hidden={shouldHide}
      style={{
        transform: shouldHide ? 'translateY(100%)' : 'translateY(0)'
      }}
      className={`fixed bottom-0 left-3 right-3 z-40 rounded-full mx-auto max-w-md mb-4 bg-white/15 backdrop-blur-xl border border-white/40 shadow-[0_8px_32px_0_rgba(15,23,42,0.16)] ring-1 ring-inset ring-white/60 p-1.5 items-center sm:hidden transition-all duration-300 ease-in-out before:absolute before:inset-0 before:rounded-full before:bg-gradient-to-b before:from-white/80 before:via-white/60 before:to-white/45 before:pointer-events-none ${
        activeTab === 'compare'
          ? 'hidden translate-y-full opacity-0 pointer-events-none'
          : shouldHide
          ? 'grid grid-cols-5 translate-y-full opacity-0 pointer-events-none'
          : 'grid grid-cols-5 translate-y-0 opacity-100 pointer-events-auto'
      }`}
      aria-label="Mobile Bottom Navigation"
    >
      {/* Apple-Style Liquid Morphing Sliding Pill Indicator */}
      {activeIndex >= 0 && (
        <div
          aria-hidden="true"
          data-testid="liquid-glass-sliding-pill"
          className="pointer-events-none absolute top-1.5 bottom-1.5 left-1.5 w-[calc((100%-0.75rem)/5)] bg-emerald-500/12 backdrop-blur-md rounded-full transition-all duration-300 ease-out shadow-[inset_0_1px_2px_rgba(255,255,255,0.95),0_4px_14px_rgba(13,148,136,0.2)] ring-1 ring-emerald-500/30"
          style={{
            transform: `translateX(${activeIndex * 100}%)`
          }}
        />
      )}

      {navItems.map((item) => {
        const isActive = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            data-testid={`bottom-nav-${item.id}`}
            data-active={isActive ? 'true' : 'false'}
            onClick={() => {
              setIsScrolledDown(false);
              lastScrollY.current = 0;
              handleNavTabClick(item.id);
            }}
            className={`relative z-10 flex flex-col items-center justify-center cursor-pointer select-none active:scale-95 rounded-full transition-all duration-300 ease-out ${
              isActive 
                ? 'bg-emerald-50/75 text-[#0D9488] backdrop-blur-md rounded-full px-3 py-1.5 shadow-[inset_0_1px_2px_rgba(255,255,255,0.95),0_0_12px_rgba(13,148,136,0.22)]' 
                : 'bg-transparent text-slate-700 hover:text-slate-950 rounded-full px-2 py-1.5'
            }`}
          >
            <div className={`relative flex items-center justify-center transition-all duration-300 ease-out ${isActive ? 'scale-105' : 'scale-100'}`}>
              {renderIcon(item.id, isActive)}
              {item.badge && (
                <span 
                  data-testid={`bottom-nav-badge-${item.id}`}
                  className={`absolute -top-1.5 -right-2.5 text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full border-2 border-white leading-tight flex items-center justify-center min-w-[20px] shadow-2xs transition-colors duration-200 ${
                    item.badgeStyle === 'track'
                      ? 'bg-[#ff424e]'
                      : isActive
                      ? 'bg-[#0D9488]'
                      : 'bg-[#00A896]'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </div>

            <span 
              className={`mt-0.5 text-[11px] leading-tight tracking-tight transition-all duration-300 ease-out ${
                isActive 
                  ? 'text-[#0D9488] font-semibold scale-105 drop-shadow-[0_1px_4px_rgba(13,148,136,0.22)]'
                  : 'text-slate-700 font-medium scale-100'
              }`}
            >
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
};

