import React, { useState, useEffect } from 'react';
import { Bell, X, CheckCircle2 } from 'lucide-react';
import {
  getBrowserNotificationPermission,
  readStoredPushPreference,
  resolvePushBannerVisibility,
  requestUniKhojPushPermission,
  dismissPushPermissionPrompt,
  PUSH_PREF_CHANGED_EVENT
} from '../utils/pushNotifications.ts';

export const NotificationPermissionBar: React.FC = () => {
  const [isVisible, setIsVisible] = useState<boolean>(() => {
    const perm = getBrowserNotificationPermission();
    const stored = readStoredPushPreference();
    return resolvePushBannerVisibility(perm, stored);
  });
  const [isRequesting, setIsRequesting] = useState(false);
  const [justEnabledToast, setJustEnabledToast] = useState(false);

  useEffect(() => {
    const syncVisibility = () => {
      const perm = getBrowserNotificationPermission();
      const stored = readStoredPushPreference();
      setIsVisible(resolvePushBannerVisibility(perm, stored));
    };

    window.addEventListener(PUSH_PREF_CHANGED_EVENT, syncVisibility);
    window.addEventListener('storage', syncVisibility);
    return () => {
      window.removeEventListener(PUSH_PREF_CHANGED_EVENT, syncVisibility);
      window.removeEventListener('storage', syncVisibility);
    };
  }, []);

  const handleAllow = async () => {
    if (isRequesting) return;
    setIsRequesting(true);
    try {
      const res = await requestUniKhojPushPermission();
      setIsVisible(false);
      if (res.status === 'granted') {
        setJustEnabledToast(true);
        setTimeout(() => setJustEnabledToast(false), 4000);
      }
    } finally {
      setIsRequesting(false);
    }
  };

  const handleDismiss = () => {
    dismissPushPermissionPrompt();
    setIsVisible(false);
  };

  if (justEnabledToast) {
    return (
      <div
        role="status"
        data-testid="push-enabled-toast"
        className="w-full max-w-5xl mx-auto px-3 sm:px-6 pt-2"
      >
        <div className="glass-account-card rounded-xl px-3 py-2 flex items-center justify-between gap-2 border border-emerald-300/60">
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <p className="text-[11.5px] sm:text-xs font-semibold text-slate-900 truncate">
              UniKhoj Alerts Enabled — You&apos;ll now receive admission &amp; scholarship updates.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setJustEnabledToast(false)}
            aria-label="Close confirmation"
            className="p-1 text-slate-500 hover:text-slate-800 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  if (!isVisible) return null;

  return (
    <aside
      data-testid="notification-permission-bar"
      aria-label="Enable UniKhoj push notifications"
      className="w-full max-w-5xl mx-auto px-3 sm:px-6 pt-2"
    >
      <div className="glass-account-card rounded-xl px-3 py-2 sm:px-3.5 sm:py-2.5 flex items-center justify-between gap-2.5 relative overflow-hidden">
        <div className="glass-account-sheen" aria-hidden="true" />
        <div className="relative z-10 flex items-center gap-2.5 min-w-0 flex-1">
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#0B2545] text-white flex items-center justify-center shrink-0 shadow-xs">
            <Bell className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#00D4BF]" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-[13px] font-bold text-slate-900 leading-tight truncate">
              Turn on notifications
            </p>
            <p className="text-[10.5px] sm:text-[11px] text-slate-600 leading-tight truncate mt-0.5">
              Admission, deadline &amp; scholarship alerts
            </p>
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="push-bar-later-btn"
            onClick={handleDismiss}
            className="h-7 px-2.5 rounded-lg text-[11px] font-semibold text-slate-600 hover:text-slate-900 hover:bg-white/60 transition-colors cursor-pointer"
          >
            Later
          </button>
          <button
            type="button"
            data-testid="push-bar-allow-btn"
            onClick={handleAllow}
            disabled={isRequesting}
            className="h-7 px-3 rounded-lg bg-[#0B2545] hover:bg-[#0B2545]/90 text-white text-[11px] font-bold shadow-xs transition-all cursor-pointer active:scale-95 disabled:opacity-60 whitespace-nowrap"
          >
            {isRequesting ? 'Enabling...' : 'Allow'}
          </button>
        </div>
      </div>
    </aside>
  );
};
