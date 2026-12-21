import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../services/supabaseClient.ts';
import {
  isNotificationCurrentlyActive,
  isStoryCurrentlyActive,
  type PlatformNotificationRecord,
  type PlatformStoryRecord
} from '../utils/adminV2.ts';
import { shouldSkipThrottledFetch } from '../utils/resilience.ts';

const NOTIF_UNAVAILABLE_KEY = 'unikhoj_supa_platform_notif_missing_v1';
const STORIES_UNAVAILABLE_KEY = 'unikhoj_supa_platform_stories_missing_v1';
const SHARED_CACHE_TTL_MS = 25_000;
const RATE_LIMIT_COOLDOWN_MS = 45_000;

function readSessionBool(key: string): boolean | null {
  if (typeof window === 'undefined') return null;
  try {
    const val = window.sessionStorage.getItem(key);
    if (val === '1') return false;
    return null;
  } catch {
    return null;
  }
}

function writeSessionMissing(key: string) {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(key, '1');
  } catch {
    // ignore storage errors
  }
}

// Shared module-level caches & single-flight promises so multiple mounts (e.g. desktop + mobile Navbar)
// issue exactly ONE request instead of duplicate simultaneous calls.
let notificationsTableAvailable: boolean | null = readSessionBool(NOTIF_UNAVAILABLE_KEY);
let storiesTableAvailable: boolean | null = readSessionBool(STORIES_UNAVAILABLE_KEY);

let notifInflight: Promise<{ rows: PlatformNotificationRecord[]; realtime: boolean }> | null = null;
let notifLastFetchedAt = 0;
let notifBackoffUntil = 0;
let notifCache: { key: string; rows: PlatformNotificationRecord[]; realtime: boolean } | null = null;
const notifSubscribers = new Set<(rows: PlatformNotificationRecord[], realtime: boolean) => void>();

let storiesInflight: Promise<{ rows: PlatformStoryRecord[]; realtime: boolean }> | null = null;
let storiesLastFetchedAt = 0;
let storiesBackoffUntil = 0;
let storiesCache: { rows: PlatformStoryRecord[]; realtime: boolean } | null = null;
const storiesSubscribers = new Set<(rows: PlatformStoryRecord[], realtime: boolean) => void>();

function makeChannelName(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

async function fetchNotificationsShared(
  isLoggedIn: boolean,
  force = false
): Promise<{ rows: PlatformNotificationRecord[]; realtime: boolean }> {
  const cacheKey = isLoggedIn ? 'auth' : 'guest';
  const now = Date.now();

  if (now < notifBackoffUntil && notifCache) {
    return { rows: notifCache.rows, realtime: notifCache.realtime };
  }

  if (
    !force &&
    notifCache &&
    notifCache.key === cacheKey &&
    shouldSkipThrottledFetch(notifLastFetchedAt, now, SHARED_CACHE_TTL_MS)
  ) {
    return { rows: notifCache.rows, realtime: notifCache.realtime };
  }

  if (notifInflight) {
    return notifInflight;
  }

  notifInflight = (async () => {
    try {
      if (supabase && notificationsTableAvailable !== false) {
        const { data, error } = await supabase
          .from('platform_notifications')
          .select('*')
          .eq('is_active', true)
          .order('created_at', { ascending: false })
          .limit(30);

        if (!error && Array.isArray(data)) {
          notificationsTableAvailable = true;
          const activeRows = (data as PlatformNotificationRecord[]).filter((n) =>
            isNotificationCurrentlyActive(n, isLoggedIn)
          );
          notifCache = { key: cacheKey, rows: activeRows, realtime: true };
          notifLastFetchedAt = Date.now();
          notifSubscribers.forEach((cb) => cb(activeRows, true));
          return { rows: activeRows, realtime: true };
        }

        // Table not yet migrated or RLS blocked; remember for this browser session to stop 404 storms
        notificationsTableAvailable = false;
        writeSessionMissing(NOTIF_UNAVAILABLE_KEY);
      }

      const res = await fetch(`/api/notifications?loggedIn=${isLoggedIn ? '1' : '0'}`, {
        cache: 'no-store'
      });

      if (res.status === 429) {
        notifBackoffUntil = Date.now() + RATE_LIMIT_COOLDOWN_MS;
        return { rows: notifCache?.rows || [], realtime: false };
      }

      const json = await res.json().catch(() => null);
      if (res.ok && Array.isArray(json?.notifications)) {
        const customRows = json.notifications
          .filter((item: any) => item?.source === 'platform_notifications' && item?.message)
          .map((item: any): PlatformNotificationRecord => ({
            id: String(item.id),
            title: String(item.title || ''),
            message: String(item.message || ''),
            action_url: item.actionUrl || null,
            priority: item.priority || 'normal',
            target_audience: item.targetAudience || 'all',
            is_active: true,
            starts_at: String(item.timestamp || new Date().toISOString()),
            expires_at: null
          }));
        notifCache = { key: cacheKey, rows: customRows, realtime: false };
        notifLastFetchedAt = Date.now();
        notifSubscribers.forEach((cb) => cb(customRows, false));
        return { rows: customRows, realtime: false };
      }

      notifCache = { key: cacheKey, rows: [], realtime: false };
      notifLastFetchedAt = Date.now();
      notifSubscribers.forEach((cb) => cb([], false));
      return { rows: [], realtime: false };
    } catch {
      return { rows: notifCache?.rows || [], realtime: notifCache?.realtime || false };
    } finally {
      notifInflight = null;
    }
  })();

  return notifInflight;
}

/**
 * Fetches live active, non-expired platform notifications from Supabase (or /api/notifications fallback)
 * using shared single-flight deduplication across desktop/mobile mounts, and subscribes to Realtime changes.
 */
export function useLivePlatformNotifications(isLoggedIn: boolean) {
  const [notifications, setNotifications] = useState<PlatformNotificationRecord[]>(() => notifCache?.rows || []);
  const [loading, setLoading] = useState(() => !notifCache);
  const [realtimeReady, setRealtimeReady] = useState(() => Boolean(notifCache?.realtime));

  const loadFromSupabaseOrApi = useCallback(
    async (force = false) => {
      const result = await fetchNotificationsShared(isLoggedIn, force);
      setNotifications(result.rows);
      setRealtimeReady(result.realtime);
      setLoading(false);
    },
    [isLoggedIn]
  );

  useEffect(() => {
    const subscriber = (rows: PlatformNotificationRecord[], realtime: boolean) => {
      setNotifications(rows);
      setRealtimeReady(realtime);
      setLoading(false);
    };
    notifSubscribers.add(subscriber);
    void loadFromSupabaseOrApi(false);

    if (typeof window === 'undefined') {
      return () => {
        notifSubscribers.delete(subscriber);
      };
    }

    const onUpdated = () => void loadFromSupabaseOrApi(true);
    const onFocus = () => void loadFromSupabaseOrApi(false);
    window.addEventListener('unikhoj:notifications-updated', onUpdated);
    window.addEventListener('focus', onFocus);
    return () => {
      notifSubscribers.delete(subscriber);
      window.removeEventListener('unikhoj:notifications-updated', onUpdated);
      window.removeEventListener('focus', onFocus);
    };
  }, [loadFromSupabaseOrApi]);

  useEffect(() => {
    if (!supabase || !realtimeReady) return;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    try {
      channel = supabase
        .channel(makeChannelName('public_platform_notifications_rt'))
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'platform_notifications' },
          () => {
            void loadFromSupabaseOrApi(true);
          }
        )
        .subscribe();
    } catch {
      // Never crash the public UI if realtime socket rejects
    }

    return () => {
      if (channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [loadFromSupabaseOrApi, realtimeReady]);

  return { notifications, loading, refresh: () => loadFromSupabaseOrApi(true) };
}

async function fetchStoriesShared(
  force = false
): Promise<{ rows: PlatformStoryRecord[]; realtime: boolean }> {
  const now = Date.now();
  if (now < storiesBackoffUntil && storiesCache) {
    return storiesCache;
  }
  if (!force && storiesCache && shouldSkipThrottledFetch(storiesLastFetchedAt, now, SHARED_CACHE_TTL_MS)) {
    return storiesCache;
  }
  if (storiesInflight) {
    return storiesInflight;
  }

  storiesInflight = (async () => {
    try {
      if (supabase && storiesTableAvailable !== false) {
        const { data, error } = await supabase
          .from('platform_stories')
          .select('*')
          .eq('is_active', true)
          .order('display_order', { ascending: true })
          .limit(30);

        if (!error && Array.isArray(data)) {
          storiesTableAvailable = true;
          const active = (data as PlatformStoryRecord[]).filter((s) => isStoryCurrentlyActive(s));
          storiesCache = { rows: active, realtime: true };
          storiesLastFetchedAt = Date.now();
          storiesSubscribers.forEach((cb) => cb(active, true));
          return storiesCache;
        }
        storiesTableAvailable = false;
        writeSessionMissing(STORIES_UNAVAILABLE_KEY);
      }

      const res = await fetch('/api/stories', { cache: 'no-store' });
      if (res.status === 429) {
        storiesBackoffUntil = Date.now() + RATE_LIMIT_COOLDOWN_MS;
        return storiesCache || { rows: [], realtime: false };
      }

      const json = await res.json().catch(() => null);
      if (res.ok && Array.isArray(json?.stories)) {
        const mapped = json.stories
          .filter((s: any) => s && s.isActive !== false)
          .map((s: any, idx: number): PlatformStoryRecord => ({
            id: String(s.id),
            title: String(s.title || ''),
            caption: s.caption || s.subtitle || null,
            media_url: String(s.imageUrl || ''),
            media_type: s.media_type === 'video' ? 'video' : 'image',
            cta_label: s.ctaText || null,
            cta_url: s.ctaLink || null,
            display_order: typeof s.displayOrder === 'number' ? s.displayOrder : idx,
            is_active: s.isActive !== false,
            expires_at: s.expires_at || null
          }))
          .filter((s: PlatformStoryRecord) => isStoryCurrentlyActive(s));
        storiesCache = { rows: mapped, realtime: false };
        storiesLastFetchedAt = Date.now();
        storiesSubscribers.forEach((cb) => cb(mapped, false));
        return storiesCache;
      }
      return storiesCache || { rows: [], realtime: false };
    } catch {
      return storiesCache || { rows: [], realtime: false };
    } finally {
      storiesInflight = null;
    }
  })();

  return storiesInflight;
}

/**
 * Fetches live active, non-expired platform stories ordered by display_order
 * with shared single-flight deduplication and clean Realtime unsubscribe.
 */
export function useLivePlatformStories() {
  const [stories, setStories] = useState<PlatformStoryRecord[]>(() => storiesCache?.rows || []);
  const [loading, setLoading] = useState(() => !storiesCache);
  const [realtimeReady, setRealtimeReady] = useState(() => Boolean(storiesCache?.realtime));

  const loadStories = useCallback(async (force = false) => {
    const result = await fetchStoriesShared(force);
    setStories(result.rows);
    setRealtimeReady(result.realtime);
    setLoading(false);
  }, []);

  useEffect(() => {
    const subscriber = (rows: PlatformStoryRecord[], realtime: boolean) => {
      setStories(rows);
      setRealtimeReady(realtime);
      setLoading(false);
    };
    storiesSubscribers.add(subscriber);
    void loadStories(false);
    return () => {
      storiesSubscribers.delete(subscriber);
    };
  }, [loadStories]);

  useEffect(() => {
    if (!supabase || !realtimeReady) return;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    try {
      channel = supabase
        .channel(makeChannelName('public_platform_stories_rt'))
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'platform_stories' },
          () => {
            void loadStories(true);
          }
        )
        .subscribe();
    } catch {
      // Never crash the public UI if realtime socket rejects
    }

    return () => {
      if (channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [loadStories, realtimeReady]);

  return { stories, loading, refresh: () => loadStories(true) };
}
