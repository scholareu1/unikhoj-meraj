import React, { useState, useEffect, lazy, Suspense } from 'react';
import { 
  Compass, 
  Layers, 
  Award, 
  Sparkles, 
  Users, 
  User as UserIcon,
  HelpCircle,
  ChevronDown,
  Search
} from 'lucide-react';
import { UniKhojLogo } from './UniKhojLogo.tsx';
import { useUniKhoj, NavigationTab } from '../context/UniKhojContext.tsx';
import { NotificationCenter } from './NotificationCenter.tsx';
import { GLOBAL_TAB_RESET_EVENT } from '../utils/navigationReset.ts';

import { SearchOverlayModal } from './SearchOverlayModal.tsx';

const HamburgerMorphIcon: React.FC<{ isOpen: boolean }> = ({ isOpen }) => (
  <span
    data-testid="hamburger-morph-icon"
    data-state={isOpen ? 'open' : 'closed'}
    aria-hidden="true"
    className="relative flex items-center justify-center w-5 h-5 pointer-events-none"
  >
    <span
      data-testid="hamburger-bar-top"
      className="hamburger-morph-bar"
      style={{
        transform: isOpen
          ? 'translate3d(0, 0, 0) rotate(45deg)'
          : 'translate3d(0, -5.5px, 0) rotate(0deg)'
      }}
    />
    <span
      data-testid="hamburger-bar-middle"
      className="hamburger-morph-bar"
      style={{
        opacity: isOpen ? 0 : 1,
        transform: isOpen
          ? 'translate3d(0, 0, 0) scaleX(0.2)'
          : 'translate3d(0, 0, 0) scaleX(1)'
      }}
    />
    <span
      data-testid="hamburger-bar-bottom"
      className="hamburger-morph-bar"
      style={{
        transform: isOpen
          ? 'translate3d(0, 0, 0) rotate(-45deg)'
          : 'translate3d(0, 5.5px, 0) rotate(0deg)'
      }}
    />
  </span>
);

type ActiveNavMenu = 'drawer' | 'notifications' | 'search' | null;

export const Navbar: React.FC<{ 
  onOpenContact: () => void;
  onOpenAbout: () => void;
  onOpenCareerChat: () => void;
  onOpenAuth: () => void;
  onOpenStory?: (index?: number) => void;
  setCurrentStoryIndex?: (index: number) => void;
  setIsStoryModalOpen?: (open: boolean) => void;
}> = ({
  onOpenCareerChat,
  onOpenAuth,
  onOpenStory,
  setCurrentStoryIndex,
  setIsStoryModalOpen
}) => {
  const { 
    activeTab, 
    handleNavTabClick,
    navigateToHome,
    compareList, 
    currentUser,
    stories
  } = useUniKhoj();
  const hasActiveStories = Array.isArray(stories) && stories.length > 0;

  // Single centralized state for all top navigation menus/dropdowns (only one open at a time)
  const [activeNavMenu, setActiveNavMenu] = useState<ActiveNavMenu>(null);
  const mobileMenuOpen = activeNavMenu === 'drawer';
  const isNotificationsOpen = activeNavMenu === 'notifications';
  const isSearchOverlayOpen = activeNavMenu === 'search';

  const toggleNavMenu = (menu: Exclude<ActiveNavMenu, null>) => {
    setActiveNavMenu((prev) => (prev === menu ? null : menu));
  };
  const closeAllNavMenus = () => setActiveNavMenu(null);

  const [touchStartPos, setTouchStartPos] = useState<{ x: number; y: number } | null>(null);
  const [touchDelta, setTouchDelta] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Dismiss any open top-nav menu smoothly when pressing Escape
  useEffect(() => {
    if (!activeNavMenu || activeNavMenu === 'search') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveNavMenu(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeNavMenu]);

  // Dismiss drawer or notification popover when clicking outside interactive nav menu surfaces
  useEffect(() => {
    if (!activeNavMenu || activeNavMenu === 'search') return;
    const handlePointerDownOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target;
      if (target instanceof Element && target.closest('[data-nav-menu-interactive="true"]')) {
        return;
      }
      setActiveNavMenu(null);
    };
    document.addEventListener('mousedown', handlePointerDownOutside);
    document.addEventListener('touchstart', handlePointerDownOutside, { passive: true });
    return () => {
      document.removeEventListener('mousedown', handlePointerDownOutside);
      document.removeEventListener('touchstart', handlePointerDownOutside);
    };
  }, [activeNavMenu]);

  const isAnyNavMenuOpen = activeNavMenu !== null;

  // Lock background page scrolling whenever any top navigation dropdown/menu is open
  useEffect(() => {
    if (!isAnyNavMenuOpen) return;
    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    const prevHtmlOverscroll = html.style.overscrollBehavior;
    const prevBodyOverscroll = body.style.overscrollBehavior;

    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    html.style.overscrollBehavior = 'none';
    body.style.overscrollBehavior = 'none';

    return () => {
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
      html.style.overscrollBehavior = prevHtmlOverscroll;
      body.style.overscrollBehavior = prevBodyOverscroll;
    };
  }, [isAnyNavMenuOpen]);

  // Close all top-nav menus on any universal tab reset-to-root event
  useEffect(() => {
    const handleTabReset = () => {
      setActiveNavMenu(null);
    };
    window.addEventListener(GLOBAL_TAB_RESET_EVENT, handleTabReset);
    return () => window.removeEventListener(GLOBAL_TAB_RESET_EVENT, handleTabReset);
  }, []);

  const handleDrawerTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (!touch) return;
    setTouchStartPos({ x: touch.clientX, y: touch.clientY });
    setTouchDelta({ x: 0, y: 0 });
  };

  const handleDrawerTouchMove = (e: React.TouchEvent) => {
    if (!touchStartPos) return;
    const touch = e.touches[0];
    if (!touch) return;
    setTouchDelta({
      x: touch.clientX - touchStartPos.x,
      y: touch.clientY - touchStartPos.y
    });
  };

  const handleDrawerTouchEnd = () => {
    if (!touchStartPos) return;
    // Swipe up or swipe sideways closes the hamburger menu drawer smoothly
    if (touchDelta.y < -35 || Math.abs(touchDelta.x) > 65) {
      closeAllNavMenus();
    }
    setTouchStartPos(null);
    setTouchDelta({ x: 0, y: 0 });
  };

  const safeCompareCount = Array.isArray(compareList) ? compareList.length : 0;
  const safeUserFirstName = (currentUser?.name || 'Student').trim().split(' ')[0] || 'Student';
  const safeUserInitial = (currentUser?.name || 'S').trim().charAt(0).toUpperCase() || 'S';

  const navItems: { id: NavigationTab; label: string; icon: React.ReactNode; badge?: string }[] = [
    { id: 'home', label: 'Home', icon: <Compass className="w-4 h-4" /> },
    { id: 'universities', label: 'Universities', icon: <Compass className="w-4 h-4" /> },
    { id: 'scholarships', label: 'Scholarships', icon: <Award className="w-4 h-4" /> },
    { id: 'connect', label: 'Student Connect', icon: <Users className="w-4 h-4" /> },
    { 
      id: 'compare', 
      label: 'Compare', 
      icon: <Layers className="w-4 h-4" />,
      badge: safeCompareCount > 0 ? `${safeCompareCount}` : undefined 
    },
    { 
      id: 'unimatch', 
      label: 'UniMatch', 
      icon: <Sparkles className="w-4 h-4 text-[#0D9488]" />,
      badge: 'Smart' 
    }
  ];

  const handleNavClick = (tabId: NavigationTab) => {
    closeAllNavMenus();
    handleNavTabClick(tabId);
  };

  const openStoryModal = () => {
    if (!hasActiveStories) return;
    closeAllNavMenus();
    if (setCurrentStoryIndex) setCurrentStoryIndex(0);
    if (setIsStoryModalOpen) setIsStoryModalOpen(true);
    if (onOpenStory) {
      onOpenStory(0);
    } else if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('unikhoj:open-story', { detail: { storyIndex: 0 } }));
    }
  };

  const getStaggerStyle = (index: number): React.CSSProperties => ({
    transitionDelay: mobileMenuOpen ? `${index * 40}ms` : '0ms'
  });

  const getCascadeClass = () =>
    mobileMenuOpen ? 'glass-menu-cascade-open' : 'glass-menu-cascade-closed';

  return (
    <>
    <header
      className="sticky top-0 z-40 w-full max-w-[100vw]"
    >
      {/* Top Bar Frosted Surface (Isolated from drawer so drawer backdrop-filter samples live page content) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 -z-10 backdrop-blur-md border-b shadow-xs transition-colors duration-300 ease-in-out ${
          activeTab === 'universities'
            ? 'bg-white/85 border-teal-200/70'
            : activeTab === 'compare'
            ? 'bg-white/85 border-indigo-200/70'
            : activeTab === 'admission'
            ? 'bg-white/85 border-amber-200/70'
            : 'bg-white/85 border-slate-200/80'
        }`}
      />

      {/* Main Navbar — Single Sleek Row */}
      <div className="max-w-7xl mx-auto px-3 sm:px-5 lg:px-6">
        <div className="flex items-center justify-between h-14 sm:h-16 gap-1.5">
          {/* Left: UniKhoj Brand Logo (Home Navigation) & Separate LIVE Story Badge */}
          <div
            data-testid="navbar-logo-container"
            className="flex items-center text-left shrink-0 relative z-30"
          >
            <UniKhojLogo 
              size="md" 
              showTagline={false}
              hasLiveStories={hasActiveStories}
              onStoryClick={hasActiveStories ? openStoryModal : undefined} 
              onNavigateHome={navigateToHome}
            />
          </div>

          {/* Center: Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-0.5 xl:gap-1.5 shrink-0">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={item.id === 'universities' ? 'navbar-universities-btn' : undefined}
                  onClick={() => handleNavClick(item.id)}
                  className={`relative px-2.5 py-1.5 rounded-lg text-xs xl:text-sm font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'text-[#0B2545] bg-emerald-50/80 font-bold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50/80'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {item.badge && (
                    <span className={`text-[9px] px-1.5 py-0.2 rounded-full font-bold uppercase tracking-wider ${
                      item.id === 'unimatch'
                        ? 'bg-teal-100 text-[#0B2545]'
                        : 'bg-[#00A896] text-white'
                    }`}>
                      {item.badge}
                    </span>
                  )}
                  {isActive && (
                    <span className="absolute bottom-0 left-2 right-2 h-0.5 bg-[#00A896] rounded-full" />
                  )}
                </button>
              );
            })}

            {/* About Link (Full-Page Tab View) */}
            <button
              type="button"
              data-testid="navbar-about-btn"
              onClick={() => handleNavClick('about')}
              className={`relative px-2.5 py-1.5 rounded-lg text-xs xl:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'about'
                  ? 'text-[#0B2545]'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50/80'
              }`}
            >
              <span>About</span>
              {activeTab === 'about' && (
                <span className="absolute bottom-0 left-2 right-2 h-0.5 bg-[#00A896] rounded-full" />
              )}
            </button>
          </nav>

          {/* Right Action Cluster (Desktop & Tablet) */}
          <div className="hidden sm:flex items-center gap-2 shrink-0">
            {/* Expandable Search Icon */}
            <button
              type="button"
              data-nav-menu-interactive="true"
              onClick={() => toggleNavMenu('search')}
              className="w-9 h-9 rounded-full bg-slate-100/90 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 flex items-center justify-center transition-all cursor-pointer shadow-2xs hover:shadow-xs border border-slate-200/80 active:scale-95 shrink-0"
              title="Search universities, courses & scholarships"
              aria-label="Open Search"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Live Notifications */}
            <NotificationCenter
              isOpen={isNotificationsOpen}
              onToggle={() => toggleNavMenu('notifications')}
              onClose={closeAllNavMenus}
            />

            {/* Student Sign In / Profile Button */}
            <button
              type="button"
              data-testid="navbar-login-btn"
              onClick={() => {
                if (currentUser) {
                  handleNavClick('dashboard');
                } else {
                  closeAllNavMenus();
                  onOpenAuth();
                }
              }}
              className="h-9 px-3 rounded-xl bg-[#0B2545] hover:bg-[#00A896] text-white text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs active:scale-95 shrink-0"
            >
              <UserIcon className="w-3.5 h-3.5 text-[#00A896]" />
              <span>{currentUser ? safeUserFirstName : 'Sign In'}</span>
            </button>

            {/* Top-Right Hamburger Menu Trigger (Desktop & Tablet) */}
            <button
              type="button"
              data-testid="navbar-hamburger-btn-desktop"
              data-nav-menu-interactive="true"
              onClick={() => toggleNavMenu('drawer')}
              className={`relative w-9 h-9 rounded-xl flex items-center justify-center transition-all duration-200 active:scale-95 cursor-pointer border ${
                mobileMenuOpen
                  ? 'bg-emerald-500/12 text-[#0D9488] border-emerald-500/40 shadow-2xs'
                  : 'text-slate-700 hover:text-slate-900 hover:bg-slate-100/90 border-slate-200/70'
              }`}
              aria-label="Toggle Navigation Menu"
              aria-expanded={mobileMenuOpen}
              aria-controls="unikhoj-frosted-nav-menu"
            >
              <HamburgerMorphIcon isOpen={mobileMenuOpen} />
            </button>
          </div>

          {/* Mobile Action Cluster (< sm) — Clean Search + Notification Bell + Hamburger Menu Toggle */}
          <div className="flex sm:hidden items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-nav-menu-interactive="true"
              onClick={() => toggleNavMenu('search')}
              className="w-8 h-8 rounded-full bg-slate-100/90 hover:bg-slate-200 text-slate-700 flex items-center justify-center active:scale-95 border border-slate-200/80 cursor-pointer shrink-0 transition-transform"
              title="Search"
              aria-label="Open Search"
            >
              <Search className="w-4 h-4" />
            </button>

            <NotificationCenter
              isOpen={isNotificationsOpen}
              onToggle={() => toggleNavMenu('notifications')}
              onClose={closeAllNavMenus}
            />

            <button
              type="button"
              data-testid="navbar-hamburger-btn"
              data-nav-menu-interactive="true"
              onClick={() => toggleNavMenu('drawer')}
              className={`relative w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-all duration-200 active:scale-95 cursor-pointer border ${
                mobileMenuOpen
                  ? 'bg-emerald-500/12 text-[#0D9488] border-emerald-500/40 shadow-2xs'
                  : 'text-slate-700 hover:text-slate-900 hover:bg-slate-100/90 border-transparent'
              }`}
              aria-label="Toggle Navigation Menu"
              aria-expanded={mobileMenuOpen}
              aria-controls="unikhoj-frosted-nav-menu"
            >
              <HamburgerMorphIcon isOpen={mobileMenuOpen} />
            </button>
          </div>
        </div>
      </div>

      {/* Blurred Backdrop Dimmer Overlay (rgba(15, 23, 42, 0.18) + backdrop-filter: blur(4px)) */}
      <div
        data-testid="navbar-mobile-backdrop"
        onClick={closeAllNavMenus}
        onTouchEnd={closeAllNavMenus}
        aria-hidden="true"
        className={`fixed inset-0 top-14 sm:top-16 z-30 glass-menu-backdrop touch-none overscroll-none ${
          mobileMenuOpen
            ? 'glass-menu-backdrop-open pointer-events-auto'
            : 'glass-menu-backdrop-closed pointer-events-none'
        }`}
      />

      {/* Frosted-Glass Navigation Menu Panel with Staggered Follow-Through Physics Cascade */}
      <div
        id="unikhoj-frosted-nav-menu"
        data-testid="navbar-mobile-drawer"
        data-nav-menu-interactive="true"
        data-menu-state={mobileMenuOpen ? 'open' : 'closed'}
        aria-hidden={!mobileMenuOpen}
        onTouchStart={handleDrawerTouchStart}
        onTouchMove={handleDrawerTouchMove}
        onTouchEnd={handleDrawerTouchEnd}
        className={`absolute left-3 right-3 sm:left-auto sm:right-5 sm:w-[390px] top-[calc(100%+8px)] z-40 rounded-2xl px-3 pt-2.5 pb-3 space-y-1 max-h-[calc(100dvh-5rem)] overflow-y-auto overscroll-contain glass-menu-panel ${
          mobileMenuOpen
            ? 'glass-menu-panel-open pointer-events-auto'
            : 'glass-menu-panel-closed pointer-events-none'
        }`}
      >
        {navItems.map((item, index) => {
          const isActive = activeTab === item.id;
          return (
            <div
              key={item.id}
              data-testid={`menu-cascade-item-${item.id}`}
              data-stagger-index={index}
              className={getCascadeClass()}
              style={getStaggerStyle(index)}
            >
              <button
                type="button"
                tabIndex={mobileMenuOpen ? 0 : -1}
                onClick={() => handleNavClick(item.id)}
                className={`glass-menu-item-btn w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm cursor-pointer ${
                  isActive
                    ? 'glass-menu-item-active text-[#0B2545] font-bold'
                    : 'text-slate-700 font-medium hover:text-[#0B2545]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`glass-menu-item-icon flex items-center justify-center ${
                      isActive ? 'text-[#0D9488]' : 'text-slate-600'
                    }`}
                  >
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </div>
                <div className="flex items-center gap-2">
                  {item.badge && (
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${
                        item.id === 'unimatch'
                          ? 'bg-emerald-500/15 text-[#0D9488] border border-emerald-500/30'
                          : 'bg-[#0D9488] text-white'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                  {isActive && (
                    <span
                      data-testid={`menu-active-pill-${item.id}`}
                      className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-[#0D9488] border border-emerald-500/35"
                    >
                      Active
                    </span>
                  )}
                </div>
              </button>
            </div>
          );
        })}

        <div className="pt-2 mt-1 border-t border-white/60 space-y-1.5">
          {/* Index 6 (240ms): UniKhoj AI Guidance Assistant */}
          <div
            data-testid="menu-cascade-item-ai-assistant"
            data-stagger-index={navItems.length}
            className={getCascadeClass()}
            style={getStaggerStyle(navItems.length)}
          >
            <button
              type="button"
              tabIndex={mobileMenuOpen ? 0 : -1}
              onClick={() => {
                closeAllNavMenus();
                onOpenCareerChat();
              }}
              className="glass-menu-item-btn w-full flex items-center justify-between px-3 py-2 rounded-xl bg-[#0B2545] hover:bg-[#0B2545]/95 text-white font-bold text-xs shadow-xs cursor-pointer"
            >
              <span>UniKhoj AI Guidance Assistant &gt;</span>
              <span className="glass-menu-item-icon">
                <Sparkles className="w-4 h-4 text-emerald-300" />
              </span>
            </button>
          </div>

          {/* Index 7 (280ms): About UniKhoj & Student Support */}
          <div
            data-testid="menu-cascade-item-about"
            data-stagger-index={navItems.length + 1}
            className={getCascadeClass()}
            style={getStaggerStyle(navItems.length + 1)}
          >
            <button
              type="button"
              tabIndex={mobileMenuOpen ? 0 : -1}
              onClick={() => handleNavClick('about')}
              className={`glass-menu-item-btn w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs cursor-pointer ${
                activeTab === 'about'
                  ? 'glass-menu-item-active text-[#0B2545] font-bold'
                  : 'text-slate-700 font-semibold bg-white/50 border border-white/80'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="glass-menu-item-icon text-[#0D9488]">
                  <HelpCircle className="w-4 h-4" />
                </span>
                <span>About UniKhoj &amp; Student Support</span>
              </div>
              {activeTab === 'about' && (
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-[#0D9488] border border-emerald-500/35">
                  Active
                </span>
              )}
            </button>
          </div>

          {/* Index 8 (320ms): Student Account & Profile */}
          <div
            data-testid="menu-cascade-item-dashboard"
            data-stagger-index={navItems.length + 2}
            className={getCascadeClass()}
            style={getStaggerStyle(navItems.length + 2)}
          >
            <button
              type="button"
              tabIndex={mobileMenuOpen ? 0 : -1}
              onClick={() => handleNavClick('dashboard')}
              className={`glass-menu-item-btn w-full flex items-center justify-between p-2 rounded-xl cursor-pointer ${
                activeTab === 'dashboard'
                  ? 'glass-menu-item-active text-[#0B2545]'
                  : 'text-slate-800 bg-white/55 border border-white/80'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div className="glass-menu-item-icon w-8 h-8 rounded-full bg-[#0B2545] text-white flex items-center justify-center font-bold text-xs shadow-2xs">
                  {currentUser ? safeUserInitial : <UserIcon className="w-4 h-4 text-emerald-300" />}
                </div>
                <div className="text-left">
                  <div className="font-extrabold text-xs text-slate-900 leading-tight">
                    {currentUser ? (currentUser.name || 'Nepali Student') : 'Student Account & Profile'}
                  </div>
                  <div className="text-[10px] font-medium text-slate-600">
                    {currentUser ? `UID: ${currentUser.userIdCode || 'UID-NP-9428'}` : 'Manage applications & saved campuses'}
                  </div>
                </div>
              </div>
              <ChevronDown className="w-4 h-4 text-slate-500 rotate-[-90deg]" />
            </button>
          </div>
        </div>
      </div>
    </header>

      {/* Facebook-style Slide-down Search Overlay (Mounted only when open) */}
      {isSearchOverlayOpen && (
        <Suspense fallback={null}>
          <SearchOverlayModal
            isOpen={isSearchOverlayOpen}
            onClose={closeAllNavMenus}
          />
        </Suspense>
      )}
    </>
  );
};
