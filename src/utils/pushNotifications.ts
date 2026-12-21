export type PushPreferenceStatus = 'default' | 'granted' | 'denied' | 'dismissed';

export interface StoredPushPreference {
  status: PushPreferenceStatus;
  enabled: boolean;
  updatedAt: string;
}

export type UniKhojAlertCategory = 'welcome' | 'admission' | 'deadline' | 'scholarship' | 'general';

export interface UniKhojNotificationOptions {
  title: string;
  body: string;
  category?: UniKhojAlertCategory;
  url?: string;
  tag?: string;
}

export const PUSH_PREF_STORAGE_KEY = 'unikhoj_push_notification_pref_v1';
export const PUSH_PREF_CHANGED_EVENT = 'unikhoj:push-pref-changed';

/**
 * Pure helper: determines whether the top frosted-glass Notification Permission Bar
 * should be displayed to the user.
 */
export function resolvePushBannerVisibility(
  browserPermission: NotificationPermission | 'unsupported',
  storedPref: StoredPushPreference | null
): boolean {
  if (browserPermission === 'granted' || browserPermission === 'denied') {
    return false;
  }
  if (storedPref) {
    if (
      storedPref.status === 'granted' ||
      storedPref.status === 'denied' ||
      storedPref.status === 'dismissed'
    ) {
      return false;
    }
  }
  return true;
}

/**
 * Pure helper: computes the next persisted push notification preference state
 * for explicit user actions.
 */
export function computeNextPushPreference(
  action: 'allow_granted' | 'allow_denied' | 'dismiss' | 'toggle_off' | 'toggle_on_granted',
  nowIso: string = new Date().toISOString()
): StoredPushPreference {
  switch (action) {
    case 'allow_granted':
    case 'toggle_on_granted':
      return { status: 'granted', enabled: true, updatedAt: nowIso };
    case 'allow_denied':
      return { status: 'denied', enabled: false, updatedAt: nowIso };
    case 'dismiss':
      return { status: 'dismissed', enabled: false, updatedAt: nowIso };
    case 'toggle_off':
      return { status: 'dismissed', enabled: false, updatedAt: nowIso };
  }
}

/**
 * Pure helper: builds standardized UniKhoj push notification payloads for
 * welcome confirmation, admission status updates, deadlines, and scholarships.
 */
export function buildUniKhojNotificationPayload(
  category: UniKhojAlertCategory,
  overrides?: Partial<UniKhojNotificationOptions>
): Required<UniKhojNotificationOptions> {
  const defaults: Record<UniKhojAlertCategory, Required<UniKhojNotificationOptions>> = {
    welcome: {
      title: 'UniKhoj Alerts Enabled',
      body: "You'll now receive admission & scholarship updates",
      category: 'welcome',
      url: '/account',
      tag: 'unikhoj-welcome'
    },
    admission: {
      title: 'Admission Status Updated',
      body: 'Your Indian university application has a new real-time update. Tap to track progress.',
      category: 'admission',
      url: '/admission',
      tag: 'unikhoj-admission'
    },
    deadline: {
      title: 'Upcoming Intake Deadline',
      body: 'Early SAARC merit seat closing soon. Review your shortlisted universities on UniKhoj.',
      category: 'deadline',
      url: '/universities',
      tag: 'unikhoj-deadline'
    },
    scholarship: {
      title: 'New 2027 Scholarship Alert',
      body: 'COMPEX, ICCR & SAARC tuition waiver updates are live for Nepali students.',
      category: 'scholarship',
      url: '/scholarships',
      tag: 'unikhoj-scholarship'
    },
    general: {
      title: 'UniKhoj Update',
      body: 'Check your UniKhoj student portal for the latest updates.',
      category: 'general',
      url: '/',
      tag: 'unikhoj-general'
    }
  };

  const base = defaults[category] || defaults.general;
  return {
    title: overrides?.title?.trim() || base.title,
    body: overrides?.body?.trim() || base.body,
    category,
    url: overrides?.url || base.url,
    tag: overrides?.tag || base.tag
  };
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export function readStoredPushPreference(): StoredPushPreference | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(PUSH_PREF_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredPushPreference>;
    if (
      parsed &&
      (parsed.status === 'default' ||
        parsed.status === 'granted' ||
        parsed.status === 'denied' ||
        parsed.status === 'dismissed')
    ) {
      return {
        status: parsed.status,
        enabled: Boolean(parsed.enabled),
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString()
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveStoredPushPreference(pref: StoredPushPreference): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PUSH_PREF_STORAGE_KEY, JSON.stringify(pref));
    window.dispatchEvent(new CustomEvent(PUSH_PREF_CHANGED_EVENT, { detail: pref }));
  } catch {
    // ignore storage errors
  }
}

export function isPushNotificationsActive(): boolean {
  const browserPerm = getBrowserNotificationPermission();
  const stored = readStoredPushPreference();
  if (browserPerm === 'denied') return false;
  if (stored) {
    if (!stored.enabled) return false;
    return browserPerm === 'granted' || stored.status === 'granted';
  }
  return browserPerm === 'granted';
}

export async function registerPushServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const existing = await navigator.serviceWorker.getRegistration('/sw.js');
    if (existing) return existing;
    return await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  } catch {
    return null;
  }
}

/**
 * Clean public helper for sending real-time UniKhoj admission, deadline, or scholarship
 * notifications via Service Worker (mobile/PWA) with desktop Notification API fallback.
 */
export async function sendUniKhojNotification(
  options: UniKhojNotificationOptions
): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const permission = getBrowserNotificationPermission();
  if (permission !== 'granted') return false;

  const payload = buildUniKhojNotificationPayload(options.category || 'general', options);

  try {
    const swReg = await registerPushServiceWorker();
    if (swReg && 'showNotification' in swReg) {
      await swReg.showNotification(payload.title, {
        body: payload.body,
        icon: '/favicon.svg',
        badge: '/favicon.svg',
        tag: payload.tag,
        data: { url: payload.url }
      });
      return true;
    }
  } catch {
    // fall through to direct Notification API
  }

  try {
    if ('Notification' in window && Notification.permission === 'granted') {
      const notif = new Notification(payload.title, {
        body: payload.body,
        icon: '/favicon.svg',
        tag: payload.tag
      });
      notif.onclick = () => {
        window.focus();
        if (payload.url && window.location.pathname !== payload.url) {
          window.location.href = payload.url;
        }
        notif.close();
      };
      return true;
    }
  } catch {
    return false;
  }

  return false;
}

/**
 * Triggers the browser's native Notification.requestPermission() prompt,
 * registers the Service Worker, persists preference, and fires the welcome alert on grant.
 */
export async function requestUniKhojPushPermission(): Promise<{
  status: PushPreferenceStatus;
  supported: boolean;
  notified: boolean;
}> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    const pref = computeNextPushPreference('dismiss');
    saveStoredPushPreference(pref);
    return { status: 'dismissed', supported: false, notified: false };
  }

  try {
    let result: NotificationPermission = Notification.permission;
    if (result === 'default') {
      result = await Notification.requestPermission();
    }

    if (result === 'granted') {
      await registerPushServiceWorker();
      const pref = computeNextPushPreference('allow_granted');
      saveStoredPushPreference(pref);

      const welcome = buildUniKhojNotificationPayload('welcome');
      const notified = await sendUniKhojNotification(welcome);
      return { status: 'granted', supported: true, notified };
    }

    if (result === 'denied') {
      const pref = computeNextPushPreference('allow_denied');
      saveStoredPushPreference(pref);
      return { status: 'denied', supported: true, notified: false };
    }

    const pref = computeNextPushPreference('dismiss');
    saveStoredPushPreference(pref);
    return { status: 'dismissed', supported: true, notified: false };
  } catch {
    const pref = computeNextPushPreference('dismiss');
    saveStoredPushPreference(pref);
    return { status: 'dismissed', supported: true, notified: false };
  }
}

export function dismissPushPermissionPrompt(): StoredPushPreference {
  const pref = computeNextPushPreference('dismiss');
  saveStoredPushPreference(pref);
  return pref;
}

export function disablePushNotifications(): StoredPushPreference {
  const pref = computeNextPushPreference('toggle_off');
  saveStoredPushPreference(pref);
  return pref;
}

// Expose helper cleanly on window so any real-time admission/scholarship module can trigger alerts
if (typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).sendUniKhojNotification = sendUniKhojNotification;
}
