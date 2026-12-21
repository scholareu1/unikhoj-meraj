import React, { useState, useEffect, useMemo } from 'react';
import {
  Bell,
  X,
  CheckCheck,
  Award,
  GraduationCap,
  Clock,
  ExternalLink,
  ArrowRight
} from 'lucide-react';
import { useUniKhoj, NavigationTab } from '../context/UniKhojContext.tsx';
import { useLivePlatformNotifications } from '../hooks/useLivePlatformContent.ts';
import { formatRelativeTime, sanitizeAdminRedirectUrl } from '../utils/adminV2.ts';

export interface AppNotification {
  id: string;
  title: string;
  category: 'announcement' | 'scholarship' | 'deadline';
  message: string;
  timestamp: string;
  isRead: boolean;
  actionUrl?: string | null;
}

interface NotificationCenterProps {
  isOpen?: boolean;
  onToggle?: () => void;
  onClose?: () => void;
}

const READ_STORAGE_KEY = 'unikhoj_read_notif_ids';

const KNOWN_TABS = new Set<NavigationTab>([
  'home',
  'universities',
  'scholarships',
  'compare',
  'unimatch',
  'connect',
  'admission',
  'dashboard',
  'about'
]);

function loadReadIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(READ_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function saveReadIds(ids: Set<string>) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(Array.from(ids).slice(-100)));
  } catch {
    // ignore storage quota errors
  }
}

function isExternalUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({
  isOpen: controlledIsOpen,
  onToggle,
  onClose
}) => {
  const { setActiveTab, currentUser } = useUniKhoj();
  const { notifications: livePlatformNotifs } = useLivePlatformNotifications(Boolean(currentUser));
  const [internalIsOpen, setInternalIsOpen] = useState(false);
  const [readIds, setReadIds] = useState<Set<string>>(() => loadReadIds());

  const isControlled = typeof controlledIsOpen === 'boolean';
  const isOpen = isControlled ? controlledIsOpen : internalIsOpen;

  const handleToggle = () => {
    if (onToggle) {
      onToggle();
    } else if (!isControlled) {
      setInternalIsOpen((prev) => !prev);
    }
  };

  const handleClose = () => {
    if (onClose) {
      onClose();
    } else if (!isControlled) {
      setInternalIsOpen(false);
    }
  };

  // Strict Zero-Default Rule: display ONLY admin-managed active live notifications
  const activeNotifications = useMemo<AppNotification[]>(() => {
    return livePlatformNotifs
      .filter((ln) => ln && ln.is_active && ln.message && ln.message.trim().length > 0)
      .map((ln) => {
        const cleanUrl = ln.action_url ? sanitizeAdminRedirectUrl(ln.action_url) : '';
        return {
          id: ln.id,
          title: ln.title || '',
          category:
            ln.priority === 'urgent'
              ? 'deadline'
              : ln.priority === 'important'
              ? 'scholarship'
              : 'announcement',
          message: ln.message,
          timestamp: ln.starts_at ? formatRelativeTime(ln.starts_at) : 'Live',
          isRead: readIds.has(ln.id),
          actionUrl: cleanUrl || null
        };
      });
  }, [livePlatformNotifs, readIds]);

  // If the last active notification disappears while popover is open, close cleanly
  useEffect(() => {
    if (activeNotifications.length === 0 && isOpen) {
      handleClose();
    }
  }, [activeNotifications.length, isOpen]);

  // Strict Zero-Default UI: render nothing when there are zero active notifications
  if (activeNotifications.length === 0) {
    return null;
  }

  const unreadCount = activeNotifications.filter((n) => !n.isRead).length;

  const markIdRead = (id: string) => {
    setReadIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      saveReadIds(next);
      return next;
    });
  };

  const handleMarkAllAsRead = () => {
    setReadIds((prev) => {
      const next = new Set(prev);
      activeNotifications.forEach((n) => next.add(n.id));
      saveReadIds(next);
      return next;
    });
  };

  const handleInternalNavigate = (url: string, id: string) => {
    markIdRead(id);
    const trimmed = url.replace(/^\/+/, '').split('?')[0].split('#')[0] as NavigationTab;
    if (KNOWN_TABS.has(trimmed)) {
      setActiveTab(trimmed);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (typeof window !== 'undefined') {
      window.history.pushState({}, '', url);
      window.dispatchEvent(new PopStateEvent('popstate'));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    handleClose();
  };

  const getCategoryStyle = (category: AppNotification['category']) => {
    switch (category) {
      case 'scholarship':
        return {
          icon: <Award className="w-4 h-4 text-emerald-600" />,
          badgeBg: 'bg-emerald-50 border-emerald-100 text-emerald-600'
        };
      case 'deadline':
        return {
          icon: <Clock className="w-4 h-4 text-rose-600" />,
          badgeBg: 'bg-rose-50 border-rose-100 text-rose-600'
        };
      default:
        return {
          icon: <GraduationCap className="w-4 h-4 text-blue-600" />,
          badgeBg: 'bg-blue-50 border-blue-100 text-blue-600'
        };
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        data-testid="notification-bell-btn"
        data-nav-menu-interactive="true"
        onClick={handleToggle}
        aria-expanded={isOpen}
        aria-controls="unikhoj-notifications-popover"
        className={`relative w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200 cursor-pointer border ${
          isOpen
            ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
            : 'bg-slate-50/90 hover:bg-slate-100 text-slate-700 hover:text-slate-950 border-slate-200/80'
        }`}
        aria-label="Open live notifications"
        title="Live updates & admissions alerts"
      >
        <Bell className="w-4 h-4 stroke-[2.2]" />
        {unreadCount > 0 && (
          <span
            data-testid="notification-pulse-dot"
            className="absolute top-1.5 right-1.5 flex h-2.5 w-2.5"
          >
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-80"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500 ring-2 ring-white"></span>
          </span>
        )}
      </button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 top-14 sm:top-16 z-40 glass-menu-backdrop animate-fadeIn touch-none overscroll-none"
            onClick={handleClose}
          />
          <div
            id="unikhoj-notifications-popover"
            data-testid="notification-popover-card"
            data-nav-menu-interactive="true"
            className="fixed left-3 right-3 top-[calc(3.5rem+8px)] sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2.5 sm:w-[360px] z-50 glass-menu-panel rounded-2xl p-2.5 sm:p-3 animate-in fade-in slide-in-from-top-2 duration-250 ease-out text-slate-800 overscroll-contain"
          >
            <div className="px-1.5 pb-2 mb-1 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="font-extrabold text-xs sm:text-sm text-slate-900 tracking-tight">
                  Live Updates
                </span>
                {unreadCount > 0 && (
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                    {unreadCount} new
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    data-testid="notification-mark-all-read-btn"
                    onClick={handleMarkAllAsRead}
                    className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 px-2 py-1 rounded-lg hover:bg-blue-50/70 transition-colors cursor-pointer flex items-center gap-1"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>Mark read</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleClose}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                  aria-label="Close notifications"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="max-h-[min(440px,calc(100dvh-9rem))] overflow-y-auto overscroll-contain space-y-1">
              {activeNotifications.map((n, index) => {
                const style = getCategoryStyle(n.category);
                const hasLink = Boolean(n.actionUrl);
                const external = hasLink && isExternalUrl(n.actionUrl!);

                const innerContent = (
                  <>
                    <div
                      className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${style.badgeBg}`}
                    >
                      {style.icon}
                    </div>

                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-1.5">
                        {n.title ? (
                          <span
                            className={`text-xs truncate ${
                              !n.isRead ? 'font-extrabold text-slate-900' : 'font-semibold text-slate-700'
                            }`}
                          >
                            {n.title}
                          </span>
                        ) : (
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                            Update
                          </span>
                        )}
                        <span className="shrink-0 inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">
                          {n.timestamp}
                          {external ? (
                            <ExternalLink className="w-2.5 h-2.5 text-slate-400" />
                          ) : hasLink ? (
                            <ArrowRight className="w-2.5 h-2.5 text-slate-400" />
                          ) : null}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 leading-snug break-words">
                        {n.message}
                      </p>
                    </div>

                    {!n.isRead && (
                      <span className="w-2 h-2 rounded-full bg-orange-500 shrink-0 mt-1.5" />
                    )}
                  </>
                );

                // External link -> reliable <a target="_blank" rel="noopener noreferrer">
                if (hasLink && external) {
                  return (
                    <a
                      key={n.id}
                      href={n.actionUrl!}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid={`notification-item-${n.id}`}
                      style={{ animationDelay: `${index * 45}ms` }}
                      onClick={() => {
                        markIdRead(n.id);
                        handleClose();
                      }}
                      className={`group transition-all duration-200 hover:bg-slate-50 rounded-xl p-2.5 cursor-pointer flex items-start gap-2.5 animate-in fade-in slide-in-from-top-2 ${
                        !n.isRead ? 'bg-slate-50/70' : ''
                      }`}
                    >
                      {innerContent}
                    </a>
                  );
                }

                // Internal route -> smooth SPA navigation
                if (hasLink) {
                  return (
                    <button
                      key={n.id}
                      type="button"
                      data-testid={`notification-item-${n.id}`}
                      style={{ animationDelay: `${index * 45}ms` }}
                      onClick={() => handleInternalNavigate(n.actionUrl!, n.id)}
                      className={`w-full text-left group transition-all duration-200 hover:bg-slate-50 rounded-xl p-2.5 cursor-pointer flex items-start gap-2.5 animate-in fade-in slide-in-from-top-2 ${
                        !n.isRead ? 'bg-slate-50/70' : ''
                      }`}
                    >
                      {innerContent}
                    </button>
                  );
                }

                // Empty link -> static, non-clickable text (no cursor-pointer, no href="#", no click action)
                return (
                  <div
                    key={n.id}
                    data-testid={`notification-item-${n.id}`}
                    style={{ animationDelay: `${index * 45}ms` }}
                    className={`rounded-xl p-2.5 flex items-start gap-2.5 animate-in fade-in slide-in-from-top-2 ${
                      !n.isRead ? 'bg-slate-50/70' : ''
                    }`}
                  >
                    {innerContent}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
